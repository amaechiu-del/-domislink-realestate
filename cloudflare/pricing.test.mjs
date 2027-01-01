import test from "node:test";
import assert from "node:assert/strict";
import {quote} from "./pricing.js";
test("base rental quote",()=>assert.equal(quote({type:"rent"}).total_kobo,500000));
test("featured sale",()=>assert.equal(quote({type:"sale",featured:true}).total_kobo,1200000));
test("duration prorates in integer kobo",()=>assert.equal(quote({type:"service",days:90}).total_kobo,600000));
test("unknown categories rejected",()=>assert.throws(()=>quote({type:"other"})));
test("unsupported durations rejected",()=>assert.throws(()=>quote({type:"rent",days:1})));
import worker from './worker.js';
const origin='https://properties.domislink.com';
const env={APP_ORIGIN:origin,MARKETPLACE_RELEASE_MODE:'public-browse'};
function pricingRequest(body,headers={origin,'content-type':'application/json'}){
 return new Request(origin+'/api/pricing/quote',{method:'POST',headers,body});
}
test('public quote is a provisional estimate with no D1 or payment access',async()=>{
 const forbidden=new Proxy({}, {get(){throw Error('Unexpected provider or database access')}});
 const r=await worker.fetch(pricingRequest(JSON.stringify({type:'rent',days:90,featured:true})),{...env,DB:forbidden,PAYSTACK:forbidden});
 assert.equal(r.status,200);const b=await r.json();assert.equal(b.quote.total_kobo,1200000);assert.equal(b.status,'estimate_only');assert.equal(b.checkout_enabled,false);
});
test('public quote validates origin, mode, content type, input and byte limit',async()=>{
 const payload='{"type":"rent","days":45,"featured":false}';
 for(const headers of [{'content-type':'application/json'},{origin:'https://evil.example','content-type':'application/json'}])assert.equal((await worker.fetch(pricingRequest(payload,headers),env)).status,403);
 assert.equal((await worker.fetch(pricingRequest(payload),{})).status,403);
 assert.equal((await worker.fetch(pricingRequest(payload,{origin,'content-type':'text/plain'}),env)).status,415);
 for(const input of ['null','{}','{"type":"rent","days":"45"}','{"type":"rent","checkout":true}','{"type":"unknown"}'])assert.equal((await worker.fetch(pricingRequest(input),env)).status,400);
 assert.equal((await worker.fetch(pricingRequest(' '.repeat(1025)),env)).status,413);
});
