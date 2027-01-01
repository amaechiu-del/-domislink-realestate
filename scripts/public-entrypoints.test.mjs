import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("root routes to API-backed marketplace", () => {
  const root = source("src/app/page.tsx");
  assert.match(root, /redirect\("\/onelink"\)/);
  assert.doesNotMatch(root, /LISTINGS|images\.unsplash/);
  assert.match(source("src/app/onelink/page.tsx"), /\/api\/onelink\/public-listings/);
});
test("legacy posting opens the existing draft flow instead of inline demo checkout", () => {
  const entry = source("src/app/listings/create/page.tsx");
  assert.match(entry, /redirect\("\/onelink\/post-ad"\)/);
  assert.doesNotMatch(entry, /PaystackPop|pk_test_|pk_live_|js\.paystack/);
  assert.match(source("src/app/onelink/post-ad/page.tsx"), /\/api\/onelink\/drafts/);
});

test("public fee estimator uses same-origin endpoint, no direct provider or browser API origin",()=>{
 const pricing=source("src/app/onelink/pricing/page.tsx");
 assert.match(pricing,/fetch\("\/api\/onelink\/pricing"/);
 assert.match(pricing,/checkout_enabled!==false/);
 assert.match(pricing,/provisional estimates/);
 assert.doesNotMatch(pricing,/NEXT_PUBLIC_DOMISLINKER_API_URL|PaystackPop|pay\.domislink\.com/);
});
