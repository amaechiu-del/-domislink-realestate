# Existing central ecosystem sources

- Services Registry shared SDK: amaechiu-del/domislink-services-registry @ 7f9d567840f1b0c17c6757dfa960e9b0fdd6d27c, sdk/integrations.mjs (vendored unchanged).
- Central identity contract: amaechiu-del/domislink-sso @ 7c6d9d4fa5eff1978de30cab4999713ad6237134, recovered/index.js. Property accepts opaque access tokens only, confirmed against issuer userinfo and client audience. ID tokens are used solely for signed login callback verification.
- AdStudio publisher SDK: amaechiu-del/domislink-adstudio @ 71e7619acb8eaa6f7f48a8cbda2b5c8346692bfb, integrations/cloudflare-worker/adstudio-publisher.ts (vendored unchanged). Approved placement and publisher key must be provided privately before serving.
- Communications consent preflight: amaechiu-del/domislink-communications @ 4e2ce8f7ac125ba2ff249e38dd8b54ed6aa06100; private binding; no provider sends or consent writes.
- Central Pay: reuse existing vendored backend. Private service binding and verified service principal required; no public tile, no browser credentials, no live checkout.
- Branding: amaechiu-del/domislink-branding @ 345ee0c927a1396e60d317d2def3dc56674871f7. Its Headquarters tokens are candidate-only; current Property branding is preserved until an approved central kit exists.

The integration manifest records selected centres as unverified, not live. OneLink intent is enabled independently of enquiries; real registered client ID, exact callback, matching API audience, encrypted session secret and hosted acceptance remain required. No production routes, service registrations, credentials or data changed.
- PWA Central: amaechiu-del/pwa-central @ 0ac72d7d83614820a918b387c6236bc044371f05, src/index.js (57bb9793...), src/storage-health.js (a7eddfc4...), src/install-readiness.js (8aca5eb8...). Vendored unchanged. Property uses the shared install controller and storage reporting and tests its existing manifest against the shared readiness helpers. Its service worker remains origin-local, caches only the public offline document, and waits for explicit safe update handling without forced reload.
