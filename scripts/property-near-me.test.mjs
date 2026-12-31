import {test} from "node:test";
import assert from "node:assert/strict";
import {greatCircleKm,serviceQuery,rankServices,directionsToCommunity} from "../src/lib/near-me.mjs";
import {discoverBusinesses,resolveBusinessCard,businessCardPath} from "../central-sdk/business-directory.mjs";
const origin={lat:6.5,lon:3.4};
test("geodesic distance and privacy: no device coordinates are sent in search query or map URL",()=>{
 const km=greatCircleKm({lat:0,lon:0},{lat:0,lon:1});assert.ok(Math.abs(km-111.195)<.01);
 assert.equal(greatCircleKm(origin,origin),0);assert.equal(greatCircleKm(origin,{lat:null,lon:3}),null);
 const p=serviceQuery({q:"repairs",country:"ng",city:"Lagos",lat:6.5,lon:3.4});assert.equal(p.get("type"),"service");assert.equal(p.get("country"),"NG");assert.equal(p.get("city"),"Lagos");assert.equal(p.has("lat"),false);assert.equal(p.has("lon"),false);
 const u=new URL(directionsToCommunity(6.5,3.4));assert.equal(u.hostname,"www.google.com");assert.equal(u.searchParams.get("destination"),"6.5,3.4");assert.equal(u.searchParams.get("travelmode"),"driving");assert.equal(u.searchParams.has("origin"),false);
 assert.equal(directionsToCommunity(null,3),null);assert.throws(()=>serviceQuery({city:"Lagos"}));
});
test("only published service listings, radius, unknown coords and price order",()=>{
 const svc=(id,lat,lon,price,extra={})=>({id,type:"service",status:"published",price,latitude:lat,longitude:lon,...extra});
 const items=[svc("near",6.5,3.4,4000),svc("far",6.5,3.5,1000),svc("unknown",null,null,2000),svc("hidden",6.5,3.4,1,{status:"draft"}),svc("house",6.5,3.4,1,{type:"rent"})];
 const r=rankServices(items,origin,{radius:5});assert.deepEqual(r.rows.map(x=>x.id),["near"]);assert.equal(r.unlocated,1);assert.equal(r.outside,1);
 assert.deepEqual(rankServices(items,origin,{radius:null,sort:"price"}).rows.map(x=>x.id),["far","unknown","near"]);
});
const path="/ng/lagos/ikeja/remote/fixture",country="NG";
test("registered directory uses exact existing route, filters territory, excludes private fields",async()=>{
 const binding={fetch:async req=>{const u=new URL(req.url);assert.equal(u.pathname,"/api/business-discover");assert.equal(u.searchParams.get("country"),country);assert.equal(req.headers.get("authorization"),null);return Response.json({items:[{path,name:"Fixture Repairs",industry:"Repairs",owner:"PRIVATE"},{path:"/gb/london/london/remote/other",name:"Other",industry:"Other"}],next:null})}};
 assert.deepEqual(await discoverBusinesses(binding,"true",{q:"Fixture",country}),{available:true,items:[{path,name:"Fixture Repairs",industry:"Repairs",verified:false}],more:false});
 assert.equal(businessCardPath(path),"/onelink/business-card?path=%2Fng%2Flagos%2Fikeja%2Fremote%2Ffixture");
});
test("business card accepts exact registered path and only published actionable contact",async()=>{
 const binding={fetch:async req=>{assert.equal(new URL(req.url).pathname,"/api/address-resolve");assert.equal(new URL(req.url).searchParams.get("path"),path);return Response.json({path,name:"Fixture Repairs",industry:"Repairs",mode:"virtual",verified:false,card:{features:["voiceCall"],contact:{phone:"+2348000000000",whatsapp:"+2348111111111"}},private:"PRIVATE"})}};
 assert.deepEqual(await resolveBusinessCard(binding,"true",path),{available:true,card:{path,name:"Fixture Repairs",industry:"Repairs",mode:"virtual",verified:false,contact:{phone:"+2348000000000"},catalogue:false}});
 assert.equal((await resolveBusinessCard(binding,"true","/bad")).reason,"invalid_address");assert.equal((await resolveBusinessCard(binding,"false",path)).reason,"not_configured");
});
