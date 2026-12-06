const FIELDS = [
  ['status', 'status'], ['title', 'text'], ['description', 'text'],
  ['tenderPeriod.startDate', 'date'], ['tenderPeriod.endDate', 'date'],
  ['enquiryPeriod.endDate', 'date'], ['awardPeriod.endDate', 'date'],
  ['contractPeriod.startDate', 'date'], ['contractPeriod.endDate', 'date'],
  ['submissionMethod', 'methods'], ['submissionMethodDetails', 'text'],
  ['eligibilityCriteria', 'text'], ['awardCriteria', 'text'], ['awardCriteriaDetails', 'text'],
];
const DOCUMENT_FIELDS = ['documentType', 'title', 'url', 'description', 'datePublished', 'dateModified'];
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const object = value => value && typeof value === 'object' && !Array.isArray(value);

function normalize(value, kind, label) {
  if (value == null) return null;
  if (kind === 'methods') {
    if (!Array.isArray(value) || value.length > 30 ||
        value.some(method => typeof method !== 'string' || !method.trim() || method.length > 100)) {
      throw new Error(`${label} must be an array of up to 30 submission codes.`);
    }
    return [...new Set(value.map(method => method.trim()))].sort();
  }
  if (typeof value !== 'string' || value.length > 12_000) throw new Error(`${label} must be text.`);
  if (kind !== 'date') return value.trim() || null;
  const date = new Date(value);
  const localDay = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (!DATE.test(value) || !Number.isFinite(+date) || !Number.isFinite(+localDay) ||
      localDay.toISOString().slice(0, 10) !== value.slice(0, 10)) {
    throw new Error(`${label} must be an RFC 3339 date-time with an offset.`);
  }
  return date.toISOString();
}

function readSnapshot(release) {
  if (!object(release) || typeof release.ocid !== 'string' || !release.ocid.trim() ||
      release.ocid.length > 200 || typeof release.id !== 'string' || !release.id.trim() ||
      release.id.length > 200 || !object(release.tender)) {
    throw new Error('Each snapshot must be a complete OCDS release with an ocid, id and tender object.');
  }
  const fields = new Map();
  for (const [path, kind] of FIELDS) {
    const value = path.split('.').reduce((node, key) => node?.[key], release.tender);
    fields.set(path, normalize(value, kind, path));
  }
  const documents = new Map();
  const items = release.tender.documents ?? [];
  if (!Array.isArray(items) || items.length > 100) throw new Error('Each snapshot supports up to 100 documents.');
  for (const item of items) {
    if (!object(item) || typeof item.id !== 'string' || !item.id.trim() || item.id.length > 200 ||
        documents.has(item.id)) throw new Error('Tender documents require unique nonempty IDs.');
    documents.set(item.id, Object.fromEntries(DOCUMENT_FIELDS.map(field => [field,
      normalize(item[field], field.startsWith('date') ? 'date' : 'text', `documents.${field}`)])));
  }
  return { fields, documents };
}

function noticeSnapshot(row) {
  if (!object(row) || row.source !== 'find-a-tender' || row.stage !== 'tender' ||
      typeof row.publishedAt !== 'string' || typeof row.title !== 'string' ||
      typeof row.tenderStatus !== 'string' ||
      (row.deadline !== null && typeof row.deadline !== 'string')) {
    throw new Error('Use Find a Tender rows with stage tender, publishedAt, title, tenderStatus and deadline.');
  }
  return {
    ocid: row.ocid, id: row.id, date: row.publishedAt,
    tender: { title: row.title, status: row.tenderStatus, tenderPeriod: { endDate: row.deadline } },
  };
}

export function compareTenders({ before, after, before_notice, after_notice } = {}) {
  const noticeRows = before_notice !== undefined || after_notice !== undefined;
  if (noticeRows) {
    if (before !== undefined || after !== undefined) throw new Error('Supply OCDS releases or notice rows.');
    before = noticeSnapshot(before_notice);
    after = noticeSnapshot(after_notice);
  }
  const earlier = readSnapshot(before);
  const later = readSnapshot(after);
  if (before.ocid !== after.ocid) throw new Error('Compare releases from the same OCDS contracting process.');
  const previousDate = normalize(before.date, 'date', 'before.date');
  const currentDate = normalize(after.date, 'date', 'after.date');
  if (previousDate && currentDate && previousDate > currentDate) {
    throw new Error('The after snapshot predates the before snapshot.');
  }
  const changes = [];
  for (const [field, prior] of earlier.fields) {
    const next = later.fields.get(field);
    if (JSON.stringify(prior) !== JSON.stringify(next)) changes.push({ field, before: prior, after: next });
  }
  const documents = [];
  for (const id of [...new Set([...earlier.documents.keys(), ...later.documents.keys()])].sort()) {
    const prior = earlier.documents.get(id) ?? null;
    const next = later.documents.get(id) ?? null;
    if (JSON.stringify(prior) !== JSON.stringify(next)) {
      documents.push({ id, change: !prior ? 'added' : !next ? 'removed' : 'updated', before: prior, after: next });
    }
  }
  return { ocid: before.ocid, before_release: before.id, after_release: after.id,
    material_changes: changes.length + documents.length > 0, changes, documents,
    ...(noticeRows ? { compared_fields: ['status', 'title', 'tenderPeriod.endDate'] } : {}),
  };
}

const baseline = {
  ocid: 'ocds-demo-2027-01', id: 'baseline', date: '2026-11-24T15:00:00Z',
  tender: { title: 'Synthetic migration tender', status: 'active',
    tenderPeriod: { endDate: '2026-12-03T17:00:00-05:00' },
    submissionMethod: ['electronicSubmission'],
    submissionMethodDetails: 'Submit pricing and a technical response in the portal.' },
};
export const example = {
  before: baseline,
  after: { ...baseline, id: 'amendment-01', date: '2026-11-30T15:00:00Z',
    tender: { ...baseline.tender, tenderPeriod: { endDate: '2026-12-08T17:00:00-05:00' },
      submissionMethodDetails: 'Submit pricing, a technical response, and signed addendum acknowledgement.',
      documents: [{ id: 'addendum-01', title: 'Addendum 1', documentType: 'tenderNotice',
        url: 'https://example.org/addendum-01.pdf' }] } },
};

const sampleNotice = {
  ocid: 'ocds-demo-demo01', id: 'demo-001',
  source: 'find-a-tender', stage: 'tender', publishedAt: '2026-11-24T10:00:00Z',
  title: 'Synthetic renewal notice', tenderStatus: 'active', deadline: '2026-12-03T12:00:00Z',
};
export const noticeExample = {
  before_notice: sampleNotice,
  after_notice: { ...sampleNotice, id: 'demo-002', publishedAt: '2026-11-30T10:00:00Z',
    deadline: '2026-12-08T12:00:00Z' },
};
