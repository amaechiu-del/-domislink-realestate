// Test-only caller Worker uses named RPC; no HTTP gateway or external service calls.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
export async function centralRuntimeReview(dir){
 const token="fictional.registry.token";let registryCalls=0,consentCalls=0;
 const baseVars={APP_ORIGIN:"https://properties.domislink.com",MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_SSO_ENABLED:"true",ONELINK_ISSUER:"https://sso.domislink.com",ONELINK_AUDIENCE:"fixture-property",PROPERTY_PRIVATE_ECOSYSTEM_ENABLED:"true",CENTRAL_REGISTRY_ENABLED:"true",CENTRAL_REGISTRY_SERVICE_ID:"domislink-property",CENTRAL_COMMUNICATIONS_ENABLED:"true",CENTRAL_COMMUNICATIONS_APP_ID:"domislink-property",CENTRAL_COMMUNICATIONS_AUDIENCE:"fixture-approved"};
 const source=readFileSync(join(dir,"api","worker-entry.js"),"utf8");
 const services={
  REGISTRY:async request=>{registryCalls++;if(request.headers.get("authorization")!=="Bearer "+token)return Response.json({error:"Unauthorized"},{status:401});assert.equal(new URL(request.url).pathname,"/v1/services/domislink-property");return Response.json({service:{id:"domislink-property",repository:"amaechiu-del/-domislink-realestate",base_url:"https://properties.domislink.com",lifecycle:"ready",environment:"production"}})},
  COMMUNICATIONS:async request=>{consentCalls++;assert.deepEqual(await request.json(),{app:"domislink-property",channel:"email",audience:"fixture-approved"});return Response.json({app:"domislink-property",audience:"fixture-approved",total:4,eligible:2,unsubscribed:1,sensitive:["private"]})}
 };
 const worker=(name,vars)=>({name,modules:true,script:source,compatibilityDate:"2026-12-01",bindings:vars,serviceBindings:services});
 const driver={name:"driver",modules:true,compatibilityDate:"2026-12-01",script:`export default {async fetch(req,env){
  const p=new URL(req.url).pathname;
  if(p==="/inspect")return Response.json(await env.OP.inspect("fictional.registry.token"));
  if(p==="/consent")return Response.json(await env.OP.checkApprovedEmailConsent("fictional.registry.token"));
  if(p==="/wrong")return Response.json(await env.OP.checkApprovedEmailConsent("wrong.registry.token"));
  if(p==="/no-token")return Response.json(await env.OP.checkApprovedEmailConsent("opaque"));
  if(p==="/disabled")return Response.json(await env.OFF.inspect("fictional.registry.token"));
  if(p==="/rpc-http")return env.OP.fetch("https://properties.domislink.com/private");
  return new Response(null,{status:404})
 }}`,serviceBindings:{OP:{name:"property-api",entrypoint:"PropertyEcosystem"},OFF:{name:"property-disabled",entrypoint:"PropertyEcosystem"}}};
 const mf=new Miniflare(convertV4MiniflareOptions({host:"127.0.0.1",port:0,workers:[driver,worker("property-api",baseVars),worker("property-disabled",{...baseVars,PROPERTY_PRIVATE_ECOSYSTEM_ENABLED:"false"})]}));
 try{
  const caller=await mf.getWorker("driver");
  const get=async path=>(await caller.fetch("https://fixture.test"+path)).json();
  const inspected=await get("/inspect");assert.deepEqual(inspected.registry,{configured:true,verified:true});assert.equal(inspected.authenticatedLoginVerified,false);assert.equal(inspected.payments.verified,false);
  assert.deepEqual(await get("/consent"),{verified:true});assert.equal(consentCalls,1);
  assert.equal((await get("/wrong")).verified,false);assert.equal(consentCalls,1);
  const previous=registryCalls;assert.equal((await get("/no-token")).verified,false);assert.deepEqual(await get("/disabled"),{enabled:false});assert.equal(registryCalls,previous);
  assert.equal((await caller.fetch("https://fixture.test/rpc-http")).status,404);
  const api=await mf.getWorker("property-api");assert.equal((await api.fetch("https://properties.domislink.com/api/central/registry")).status,403);
  assert.equal((await api.fetch("https://properties.domislink.com/api/health")).status,200);
  console.log("PASS: compiled private named RPC, exact Registry record and consent preflight; rejected invalid/opaque credentials, disabled mode, HTTP ingress; no payments or sends.");
 }finally{await mf.dispose()}
}
