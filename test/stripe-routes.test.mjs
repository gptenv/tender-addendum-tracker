import assert from 'node:assert/strict';
import test from 'node:test';
import { createProductWorker } from '../product-worker.mjs';

const app = createProductWorker({
  operationId: 'compare_tender_notices', name: 'Tender Addendum Tracker', path: '/v1/compare',
  description: 'Compare synthetic tender notices.', price: '0.04', example: { example: true },
  schema: { type: 'object', properties: { example: { type: 'boolean' } } },
  run: () => ({ ocid: 'ocid-1', before_release: 'old', after_release: 'new', material_changes: false, changes: [], documents: [] }),
  privacy: 'No data is stored.',
});

test('OpenAPI describes Stripe checkout and paid result endpoints', async () => {
  const response = await app.request('/openapi.json');
  const spec = await response.json();
  assert.equal(response.status, 200);
  assert.ok(spec.paths['/v1/stripe-checkout']);
  assert.ok(spec.paths['/v1/stripe-result']);
});

test('Stripe endpoint stays disabled until the Stripe secret is configured', async () => {
  const response = await app.request('/v1/stripe-checkout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not configured/);
});
