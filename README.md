# Tender Addendum Tracker

[![x402 Doctor trust](https://x402-doctor.fizzl.eu/badge.svg?url=https%3A%2F%2Ftender-addendum-tracker.defcronyke.workers.dev%2Fv1%2Fcompare)](https://x402-doctor.fizzl.eu/trust?url=https%3A%2F%2Ftender-addendum-tracker.defcronyke.workers.dev%2Fv1%2Fcompare)

This Worker compares tender snapshots and notice rows. Its paid endpoint uses x402 V2 at `/v1/compare` or `/v1/reconcile`, priced at 0.04 USDC on Base. A CAD $0.50 Stripe option creates Checkout sessions at `POST /v1/stripe-checkout`; after redirect, the client submits its original input and session ID to `POST /v1/stripe-result`. The result is released only after Stripe confirms a completed, paid session for the matching input hash and product. `/payments` lists ETH/EVM, Bitcoin, Interac e-Transfer, and PayPal payment arrangements. Manual transfers require an agreed chain, asset, and amount before payment and are not automatically verified or credited to API requests.

Set the `STRIPE_SECRET_KEY` Worker secret from the SaladFinder Stripe account to enable card Checkout. Without it, both Stripe API routes return HTTP 503; the free worked example and x402 route remain available.

## Local development

Run `npm ci`, `npm test`, and `npm run build`. Configure the Worker vars and secrets before deploying with Wrangler. The source was reconstructed from the deployed Worker source map before this maintenance change because no matching local checkout or GitHub repository existed.
