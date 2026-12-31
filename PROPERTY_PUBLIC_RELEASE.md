# Property public marketplace candidate

Canonical public hostname: properties.domislink.com. Existing aliases and Cloudflare Access are unchanged.

This branch contains a single existing Next.js marketplace and its existing API, now adapted for Cloudflare Workers using OpenNext. The two wrangler.*review.jsonc files are **local/dry-run only**; the D1 fixture UUID and service names are not real Cloudflare resources. Do not upload them remotely.

- Public mode is fail-closed: verified-community, published, unexpired records only. No listing mutations, payment processing, agent administration, WhatsApp provider calls, or scheduled sends.
- Private enquiries and login are independently disabled until the actual OneLink callback, OAuth audience, session configuration and verified subject are accepted. Central SSO and Pay are not modified.
- A private service binding is supported by the Next frontend; the existing HTTPS origin configuration is a fallback for a verified upstream. No browser-visible API URL is needed for discovery.
- The runtime acceptance uses only fictional D1 fixtures. No real records are created or imported.

## Read-only deployment preparation

Run the inventory script locally with your existing authorized Cloudflare credential. It lists matching domains, Workers/Pages projects, routes, and D1/R2 binding metadata only. Never paste an API token in chat or publish inventory output in GitHub Actions logs. Incomplete permission results are not evidence that resources are absent.

Before replacing any existing Worker, verify its actual domain and active version, bindings, traffic/webhooks, private routes, and rollback target. Find the existing property database and inspect the schema/readiness without writes. Do not create a second database or rerun migrations. If public-only launch would interfere with any functioning legacy payment or webhook ingress, preserve that ingress and stage only the public frontend.

Once the target mapping is verified, prepare a separate production configuration with the **actual** existing Worker name, D1 UUID, service binding and rollback evidence; promote only the verified candidate. Keep Cloudflare Access protection until public browsing from a tested candidate is accepted, then change only the intended public Property hostname. No other applications, SSO, Central Pay, or user data should be changed.

## Discovery, listing links and shortlist

The second candidate supports server-side text, community, category and whole-NGN price filters; newest/price sorting; stable cursor pagination tied to the active search; verified-community listing detail; canonical property sharing; browser-local shortlist and side-by-side advertised price/category/location comparison. The existing D1 schema is reused. Expired or malformed expiry timestamps, drafts and unverified communities remain unavailable. Shortlist records contain only listing identifiers and always recheck the public API. No listing data is written or published by these features. Current service flags remain unchanged.
