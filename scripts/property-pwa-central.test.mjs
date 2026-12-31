import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createInstallController,validateManifest} from "../central-sdk/pwa/index.js";
import {inspectInstallReadiness} from "../central-sdk/pwa/install-readiness.js";
import {getStorageHealth} from "../central-sdk/pwa/storage-health.js";
const manifest=JSON.parse(readFileSync("public/manifest.webmanifest","utf8"));
test("shared central manifest and browser prerequisites",()=>{
 assert.deepEqual(validateManifest(manifest),[]);
 assert.equal(inspectInstallReadiness({manifest,secureContext:true,serviceWorkerSupported:true}).readyForBrowserEvaluation,true);
 assert.equal(inspectInstallReadiness({manifest,secureContext:false,serviceWorkerSupported:true}).readyForBrowserEvaluation,false);
 assert.equal(manifest.display,"standalone");
 for(const icon of manifest.icons){assert.match(icon.src,/^\/(?!\/)/);assert.ok(readFileSync("public"+icon.src).length>0)}
});
test("central install controller prompts only on explicit request, consumes event once and disposes",async()=>{
 const target=new EventTarget(),controller=createInstallController(target);let calls=0;
 const event=new Event("beforeinstallprompt",{cancelable:true});event.prompt=async()=>{calls++};event.userChoice=Promise.resolve({outcome:"accepted"});
 target.dispatchEvent(event);assert.equal(event.defaultPrevented,true);assert.equal(calls,0);assert.equal(controller.available,true);
 assert.deepEqual(await controller.prompt(),{outcome:"accepted"});assert.equal(calls,1);assert.deepEqual(await controller.prompt(),{outcome:"unavailable"});
 controller.dispose();target.dispatchEvent(event);assert.equal(controller.available,false);
});
test("shared storage diagnostics are read-only and do not claim durable storage",async()=>{
 assert.equal((await getStorageHealth({})).supported,false);
 const s=await getStorageHealth({storage:{estimate:async()=>({usage:10,quota:100}),persisted:async()=>false,persist:()=>{throw Error("not allowed")}}});
 assert.equal(s.persisted,false);assert.equal(s.usageRatio,.1);
});
function harness(paths=["/onelink"]){
 const handlers={},added=[],deleted=[],messages=[];let skipped=0,claimed=0,network=0;
 const origin="https://properties.domislink.com";
 const context={URL,Response,fetch:async()=>{network++;throw Error("offline")},self:{location:{origin},addEventListener:(type,fn)=>handlers[type]=fn,skipWaiting:async()=>{skipped++},clients:{claim:async()=>{claimed++},matchAll:async()=>paths.map(path=>({url:origin+path}))}},caches:{open:async()=>({add:async p=>added.push(p)}),keys:async()=>["domislink-property-offline-v1","domislink-property-offline-v2","other-app"],delete:async k=>deleted.push(k),match:async (key,options)=>{assert.equal(key,"/property-offline.html");assert.equal(options.cacheName,"domislink-property-offline-v2");return new Response("Offline shell")}}};
 vm.runInNewContext(readFileSync("public/property-sw.js","utf8"),context);
 async function fire(type,extra={}){let task;handlers[type]({...extra,waitUntil:p=>{task=p},respondWith:p=>{task=p}});return await task}
 const msg=path=>({data:{type:"PROPERTY_ACTIVATE_UPDATE"},source:{url:origin+path,postMessage:val=>messages.push(val.type)}});
 return {fire,msg,added,deleted,messages,stats:()=>({skipped,claimed,network})};
}
test("service worker installs public fallback only, does not force activation or claim, preserves other caches",async()=>{
 const h=harness();await h.fire("install");await h.fire("activate");
 assert.deepEqual(h.added,["/property-offline.html"]);assert.deepEqual(h.deleted,["domislink-property-offline-v1"]);assert.deepEqual(h.stats(),{skipped:0,claimed:0,network:0});
});
test("explicit update is allowed only from browse and when other Property tabs are safe",async()=>{
 const h=harness();await h.fire("message",h.msg("/onelink/checkout"));assert.equal(h.stats().skipped,0);await h.fire("message",h.msg("/onelink"));assert.equal(h.stats().skipped,1);assert.deepEqual(h.messages,["PROPERTY_UPDATE_READY"]);
 const busy=harness(["/onelink","/onelink/post-ad"]);await busy.fire("message",busy.msg("/onelink"));assert.equal(busy.stats().skipped,0);assert.deepEqual(busy.messages,["PROPERTY_UPDATE_DEFERRED"]);
});
test("offline fallback never intercepts identity, pay, private APIs, query strings or cross-origin requests",async()=>{
 const h=harness(),origin="https://properties.domislink.com";
 for(const [url,method,mode] of [[origin+"/api/onelink/session","GET","navigate"],[origin+"/onelink/checkout","GET","navigate"],[origin+"/onelink?secret=x","GET","navigate"],[origin+"/onelink","POST","navigate"],["https://other.example/onelink","GET","navigate"],[origin+"/onelink","GET","cors"]]){
  assert.equal(await h.fire("fetch",{request:{url,method,mode}}),undefined)
 }
 const r=await h.fire("fetch",{request:{url:origin+"/onelink",method:"GET",mode:"navigate"}});assert.equal(await r.text(),"Offline shell");assert.equal(h.stats().network,1);
 const search=await h.fire("fetch",{request:{url:origin+"/onelink?q=office&type=sale",method:"GET",mode:"navigate"}});assert.equal(await search.text(),"Offline shell");assert.equal(h.stats().network,2);
});
