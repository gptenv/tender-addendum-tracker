import { createProductWorker } from './product-worker.mjs';
import { compareTenders, example, noticeExample } from './tender.mjs';
import prepareTenderPair from './prepare-tender-pair.mjs';

const release = {
  type: 'object', required: ['ocid', 'id', 'tender'],
  properties: { ocid: { type: 'string' }, id: { type: 'string' },
    date: { type: 'string', format: 'date-time' }, tender: { type: 'object' } },
};

const text = { type: 'string' };
const notice = {
  type: 'object', required: ['ocid', 'id', 'source', 'stage', 'publishedAt', 'title', 'tenderStatus', 'deadline'],
  properties: {
    ocid: text, id: text, source: { const: 'find-a-tender' }, stage: { const: 'tender' },
    publishedAt: { type: 'string', format: 'date-time' }, title: text, tenderStatus: text,
    deadline: { type: ['string', 'null'], format: 'date-time' },
  },
};

const app = createProductWorker({
  operationId: 'compare_tender_notices',
  name: 'Tender Addendum Tracker',
  path: '/v1/compare',
  description: 'Compare complete OCDS tender snapshots or Find a Tender notice rows. See changed deadlines, with submission and document metadata checks for complete snapshots.',
  price: '0.04', example, run: compareTenders,
  schema: { type: 'object', oneOf: [{ required: ['before', 'after'] }, { required: ['before_notice', 'after_notice'] }],
    properties: { before: release, after: release, before_notice: notice, after_notice: notice } },
  guide: [
    { href: '/tools/prepare-tender-pair.mjs', label: 'Download the tender notice pairing helper' },
    {
      href: 'https://github.com/defcron/release-data-qa-mcp/tree/main/examples/tender-deadline#watch-one-find-a-tender-procurement',
      label: 'Watch one Find a Tender procurement',
    },
    {
      href: 'https://github.com/defcron/release-data-qa-mcp/tree/main/actions/tender-notice-check',
      label: 'Check tender notices in GitHub Actions',
    },
  ],
  review: { href: '/team-review', label: 'Book a C$1,000 tender watch setup' },
  verificationReceipt: 'https://lumierepaycheck.org/v1/test-receipts?id=rcpt_1af06f54569e48d1bcf3&url=https%3A%2F%2Ftender-addendum-tracker.defcronyke.workers.dev%2Fv1%2Fcompare',
  privacy: 'Compares supplied structured notices only. It does not poll notices, fetch attachments, or store submitted data.',
});

app.get('/example/notice-rows', c => c.json({ request: noticeExample, result: compareTenders(noticeExample) }));
app.get('/tools/prepare-tender-pair.mjs', c => c.text(prepareTenderPair, 200, {
  'Content-Disposition': 'attachment; filename="prepare-tender-pair.mjs"',
}));

const reviewSubject = encodeURIComponent('Find a Tender watch setup');
const reviewBrief = encodeURIComponent([
  'Public Find a Tender notice links or OCIDs:', 'Where the check will run:', 'Checks you need:',
].join('\r\n'));

app.get('/team-review', c => c.html(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Find a Tender Watch Setup</title>
<style>body { max-width: 46rem; margin: 3rem auto; padding: 0 1.25rem; font: 1rem/1.55 system-ui; }</style>
<main>
  <h1>Find a Tender Watch Setup</h1>
  <p><strong>C$1,000 fixed fee</strong> to set up one repeatable notice check covering up to three public Find a Tender procurements.</p>
  <p>I identify the notice baselines and give your team a command to check for later notices in order. The evidence report covers changes to deadlines, submission fields, and document metadata when the released records include those fields.</p>
  <h2>What you receive</h2>
  <ul>
    <li>Confirmed baseline notice IDs, reusable watch commands, and instructions for advancing the baseline after each review.</li>
    <li>A replay using a published amendment when one is available, or a synthetic control. Includes one retest within five business days.</li>
  </ul>
  <p><a href="https://github.com/defcron/release-data-qa-mcp/tree/main/examples/tender-deadline">See the Leeds deadline replay</a> · <a href="/example">See a free worked example</a></p>
  <h2>Book the setup</h2>
  <p>Email the public notice links or procurement IDs and tell me where you want to run the check. I confirm the scope before invoicing. Delivery is within two business days of receiving payment and the agreed details.</p>
  <p><a href="mailto:jeremy@jeremycarter.ca?subject=${reviewSubject}&amp;body=${reviewBrief}">Email Jeremy to book</a> · <a href="/">Use the automated comparison</a></p>
  <h2>Order with USDC</h2>
  <p>The separate <a href="https://wurk.fun/store/f99c0a55-15ae-48cc-8b9a-3c8960db9be3">WURK listing</a> shows a US$1,000 price including the platform fee. WURK releases payment after buyer approval.</p>
</main>
</html>`));

export default app;
