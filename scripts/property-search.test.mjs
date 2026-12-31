import {test} from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_FILTERS,normalizeFilters,filtersFromQuery,filtersQuery,searchUrl,readSearches,addSearch,searchLabel} from "../src/lib/property-search.mjs";
test("canonical share links restore only approved public filter fields",()=>{
 const f=normalizeFilters({q:"  Lagos & Co  ",type:"rent",community:"ikeja",min_price:"0000",max_price:"14000",sort:"price-asc",token:"not-public",cursor:"stale"});
 assert.equal(f.q,"Lagos & Co");assert.equal(f.min_price,"0");assert.equal(new URL(searchUrl(f)).origin,"https://properties.domislink.com");assert.equal(new URL(searchUrl(f)).pathname,"/onelink");
 assert.deepEqual(filtersFromQuery(new URL(searchUrl(f)).search),f);assert.doesNotMatch(searchUrl(f),/token|cursor|not-public/);
 assert.equal(searchUrl(DEFAULT_FILTERS),"https://properties.domislink.com/onelink");
});
test("reject invalid filters and duplicates rather than forwarding them",()=>{
 for(const q of ["q=a&q=b","type=bad","min_price=-1","max_price=1.3","min_price=9007199254740992","min_price=50&max_price=1","community=..%2Fbad","sort=unexpected","q=%00","q="+"a".repeat(101)])assert.equal(filtersFromQuery(q),null,q);
 assert.deepEqual(filtersFromQuery("?token=private&limit=999"),DEFAULT_FILTERS);
});
test("explicit saved searches sanitize corrupted storage, deduplicate and cap",()=>{
 const f={...DEFAULT_FILTERS,q:"Office"};
 const rows=readSearches(JSON.stringify([f,f,{q:"x",min_price:"-1"},null,{...DEFAULT_FILTERS,type:"rent",privateToken:"secret"}]));
 assert.equal(rows.length,2);assert.doesNotMatch(JSON.stringify(rows),/secret/);assert.deepEqual(readSearches("not json"),[]);
 let next=[];for(let i=0;i<20;i++)next=addSearch(next,{...DEFAULT_FILTERS,q:"Search "+i});assert.equal(next.length,12);
 next=addSearch(next,next[5]);assert.equal(next.length,12);assert.equal(next[0].q,"Search 14");
 assert.match(searchLabel({q:"Office",type:"rent",max_price:"500000"}),/Office.*Rent.*500,000/);
});
