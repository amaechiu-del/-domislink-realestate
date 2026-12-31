import {test} from "node:test";
import assert from "node:assert/strict";
import {centralResponse,boundCentralResponse} from "../central-sdk/transport.mjs";
import {safePublicAd} from "../central-sdk/adstudio-safety.mjs";
test("bounded central response preserves valid JSON, error code and empty revocation",async()=>{
 const r=await centralResponse(async()=>Response.json({ok:true}));assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
 const e=await centralResponse(async()=>Response.json({error:"invalid"}, {status:401}));assert.equal(e.status,401);
 const revoked=await centralResponse(async()=>new Response(null,{status:204}),{requireJson:false});assert.equal(revoked.status,204);
});
test("reject redirect, HTML, oversized declared and streaming bodies",async()=>{
 await assert.rejects(()=>centralResponse(async()=>Response.redirect("https://wrong.example/")),/redirect/);
 await assert.rejects(()=>centralResponse(async()=>new Response("<html>legacy</html>")),/JSON/);
 await assert.rejects(()=>centralResponse(async()=>new Response("{}",{headers:{"content-type":"application/json","content-length":"1000"}}),{maxBytes:12}),/large/);
 await assert.rejects(()=>centralResponse(async()=>Response.json({x:"a".repeat(100)}),{maxBytes:12}),/large/);
});
test("bounded timeout aborts an unresponsive private binding or response stream",async()=>{
 let signal;await assert.rejects(()=>boundCentralResponse({fetch:r=>{signal=r.signal;return new Promise(()=>{})}},"https://registry.domislink.com/v1/services/property",{},{timeoutMs:12}),/deadline/);assert.equal(signal.aborted,true);
 let cancelled=false;const stream=new ReadableStream({pull:()=>new Promise(()=>{}),cancel(){cancelled=true}});
 await assert.rejects(()=>centralResponse(async()=>new Response(stream,{headers:{"content-type":"application/json"}}),{timeoutMs:12}),/deadline/);assert.equal(cancelled,true);
});
const placement="11111111-1111-4111-8111-111111111111";
const ad=(destination_url,title="Discover a city")=>({placement:{id:placement},ad:{title,destination_url}});
test("AdStudio requires exact placement and allows canonical public links only",()=>{
 assert.deepEqual(safePublicAd(ad("https://cities.domislink.com/"),placement),{title:"Discover a city",destination:"https://cities.domislink.com/"});
 assert.equal(safePublicAd(ad("https://domislink.com/#discover"),placement).destination,"https://domislink.com/#discover");
 for(const u of ["https://pay.domislink.com/","https://properties.domislink.com:8443/","https://properties.domislink.com/%61dmin","https://properties.domislink.com/x/%2561dmin","https://domislink.com/#admin","https://domislink.com/?redirect=https://evil.example","https://properties.domislink.com/api/x","https://user@properties.domislink.com/","http://properties.domislink.com/","https://properties.domislink.com.evil.example/"])assert.equal(safePublicAd(ad(u),placement),null,u);
 assert.equal(safePublicAd(ad("https://domislink.com/"),"wrong"),null);
 assert.equal(safePublicAd(ad("https://domislink.com/","\u0000test"),placement),null);
});
