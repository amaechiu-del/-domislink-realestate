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

## Central ecosystem adoption

The Property application now routes both old login and registration entry points through the existing OneLink gateway. It enables the SSO integration independently from enquiry/commerce flags, uses fixed canonical callbacks, verifies signed ID token and the opaque access token against the central userinfo audience and immutable subject, encrypts the local session and revokes the access token on Property sign-out. Cloudflare adapter internal host rewrites do not determine the OAuth return URL. State-changing session actions require the configured browser Origin; direct Worker and preview ingress must remain restricted.

The Registry manifest uses the central SDK rather than a duplicate registry. Private central Registry record verification, consent preflight and existing Pay backend adapters require authorized service bindings. AdStudio uses its existing publisher integration kit and an approved placement/key, with no-ad fallback and public destination checks. Real service permissions and binding IDs remain unverified. There is no live payment enablement. Private enquiry identity is derived from the verified OneLink email; owner reads remain isolated, with atomic rate limit.

Actual activation requires the existing Property D1/Worker inventory, registered OneLink callback/client and matching API audience, server-only random session key, hosted login acceptance, and independently authorized service binding/placement credentials. Central Branding, language/currency, territory and AI service runtime adoption require authoritative approved shared assets/contracts; current public AI Studio and OneLink links reuse existing destinations.

## Hosted activation evidence (read-only)
Run `node scripts/property-activation-check.mjs` to distinguish the public Property frontend from the healthy shared SSO service. It tests the actual canonical marketplace, PWA manifest, catalogue and community API, anonymous session, and exact central OIDC metadata/JWKS/anonymous userinfo. An Access redirect is reported as protected, not as an application outage or successful public release.

For infrastructure evidence, supply the existing locally authorized `CLOUDFLARE_API_TOKEN`, account/zone IDs, `PROPERTY_FRONTEND_WORKER`, `PROPERTY_API_WORKER`, and `PROPERTY_D1_UUID` after running the inventory. This checker is specific to the two-Worker private-service-binding architecture; different existing hosting layouts require their own review. It checks the canonical Worker domain, conflicting host routes (including wildcards), the frontend's private backend service binding, the API's exact existing D1 binding, public-discovery schema metadata, identity configuration agreement, and current deployment/traffic rollback identifiers. Its only non-GET requests are fixed read-only PRAGMA metadata queries against the confirmed bound D1; no business data is read or written. Missing permissions or mismatches fail the applicable check. It does not print tokens, session keys, or identity client identifiers and must not run in public CI. CI runs only fictional response tests. Active version configuration and registered callback still require review, and authenticated login, Registry, Pay, Communications and AdStudio acceptance are separate. Do not infer authorization to deploy from this report.
