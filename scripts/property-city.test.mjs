import {test} from "node:test";
import assert from "node:assert/strict";
import {discoverCentralCity} from "../central-sdk/city-discovery.mjs";
const community={country_code:"NG",city_name:"Lagos",private_address:"hidden"},id="11111111-1111-4111-8111-111111111111";
test("exact central City contract, scope and sanitized public results",async()=>{
 let calls=0;
 const binding={fetch:async r=>{calls++;const u=new URL(r.url);assert.equal(u.origin,"https://cities.domislink.com");assert.equal(u.pathname,"/api/discover");assert.equal(u.searchParams.get("country"),"NG");assert.equal(u.searchParams.get("city"),"Lagos");assert.equal(r.method,"GET");assert.equal(r.headers.get("Authorization"),null);assert.doesNotMatch(r.url,/hidden/);return Response.json({items:[{id,name:"Community",type:"Residential",countryCode:"NG",cityName:"Lagos",owner:"PRIVATE"},{id,name:"Duplicate",type:"Other",countryCode:"NG",cityName:"Lagos"},{id:"22222222-2222-4222-8222-222222222222",name:"Wrong city",type:"Other",countryCode:"NG",cityName:"Abuja"}]})}};
 assert.deepEqual(await discoverCentralCity({binding,enabled:"true",community}),{available:true,country:"NG",city:"Lagos",items:[{id,name:"Community",type:"Residential"}]});assert.equal(calls,1);
});
test("inactive, incomplete location or non-JSON SPA is never shown as connected",async()=>{
 let calls=0;const binding={fetch:async()=>{calls++;return new Response("<html>legacy site</html>",{headers:{"content-type":"text/html"}})}};
 assert.equal((await discoverCentralCity({binding,enabled:"false",community})).available,false);assert.equal(calls,0);
 assert.equal((await discoverCentralCity({binding,enabled:"true",community:{country_code:"NG"}})).reason,"location_unavailable");assert.equal(calls,0);
 assert.equal((await discoverCentralCity({binding,enabled:"true",community})).reason,"service_unavailable");
});
test("empty valid results differ from cross-territory or malformed records",async()=>{
 const binding={fetch:async()=>Response.json({items:[]})};assert.deepEqual((await discoverCentralCity({binding,enabled:"true",community})).items,[]);
 assert.equal((await discoverCentralCity({binding:{fetch:async()=>Response.json({items:[{id,name:"Other",type:"Community",countryCode:"GB",cityName:"London"}]})},enabled:"true",community})).available,false);
});
