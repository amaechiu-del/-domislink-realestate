import {test} from "node:test";
import assert from "node:assert/strict";
import {checklist,readCompleted,toggleCompleted,clearGuideMode,progressFor,navigationSection} from "../src/lib/property-guide.mjs";
test("only approved checklist identifiers persist, duplicate and invalid discarded",()=>{
 assert.deepEqual(readCompleted(JSON.stringify(["rent-view","rent-view","sale-title","private-address",3])),["rent-view","sale-title"]);
 assert.deepEqual(readCompleted("not json"),[]);assert.deepEqual(toggleCompleted([],"unknown"),[]);
});
test("rent and purchase checklists maintain independent progress and reset",()=>{
 let x=toggleCompleted([],"rent-view");x=toggleCompleted(x,"sale-title");
 assert.deepEqual(progressFor(x,"rent"),{completed:1,total:checklist.rent.length});assert.deepEqual(progressFor(x,"sale"),{completed:1,total:checklist.sale.length});
 assert.deepEqual(clearGuideMode(x,"rent"),["sale-title"]);assert.deepEqual(toggleCompleted(x,"sale-title"),["rent-view"]);
});
test("mobile navigation is limited to public discovery and guide, never private workflows",()=>{
 for(const [path,section] of [["/onelink","discover"],["/onelink/saved","saved"],["/onelink/compare","saved"],["/onelink/listing/fixture","discover"],["/onelink/community/ikeja","discover"],["/onelink/guide","guide"]])assert.equal(navigationSection(path),section);
 for(const path of ["/login","/register","/onelink/checkout","/onelink/post-ad","/onelink/enquire","/onelink/my-ads","/api/onelink/session"])assert.equal(navigationSection(path),null)
});
