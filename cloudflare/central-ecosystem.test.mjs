import {test} from "node:test";
import assert from "node:assert/strict";
import {verifyOneLinkToken} from "./one-link-identity.js";
import {discoverOneLink,verifyIdToken,verifyOpaqueAccessToken,PRODUCTION_ISSUER,STAGING_ISSUER} from "../central-sdk/sso-contract.mjs";
import {inspectRegistry,propertyEmailConsent,propertyCentralPay} from "../central-sdk/services.mjs";
import {createIntegrationManifest,assessIntegrationManifest} from "../central-sdk/integrations.mjs";
import worker from "./worker.js";
const issuer=PRODUCTION_ISSUER,client="property-fixture",access="A".repeat(43),subject="fixture-subject";
const json=(o,status=200)=>Response.json(o,{status});
const meta=i=>({issuer:i,authorization_endpoint:i+"/oauth/authorize",token_endpoint:i+"/oauth/token",userinfo_endpoint:i+"/oauth/userinfo",jwks_uri:i+"/oauth/jwks",revocation_endpoint:i+"/oauth/revoke",code_challenge_methods_supported:["S256"]});
const env={ONELINK_ISSUER:issuer,ONELINK_AUDIENCE:client,ONELINK_CLIENT_ID:client};
test("property identity uses the real central opaque token contract and exact audience",async()=>{
 let calls=0;const fake=async(url,init)=>{calls++;assert.equal(url,issuer+"/oauth/userinfo");assert.equal(init.redirect,"manual");assert.equal(new Headers(init.headers).get("authorization"),"Bearer "+access);return json({sub:subject,aud:client,email:"fictional@example.test",email_verified:true})};
 assert.equal((await verifyOneLinkToken(access,env,fake)).subject,subject);assert.equal(calls,1);
 for(const data of [{sub:subject},{sub:subject,aud:"other"},{sub:"",aud:client},{sub:"a b",aud:client}])await assert.rejects(()=>verifyOneLinkToken(access,env,async()=>json(data)));
 await assert.rejects(()=>verifyOneLinkToken(access,env,async()=>json({error:"invalid_token"},401)));
});
test("reject ID tokens, malformed/expired or wrong-client tokens without fallback",async()=>{
 const never=async()=>{throw Error("unexpected network")};
 for(const token of ["a.b.c","short","a ".repeat(43),""])await assert.rejects(()=>verifyOneLinkToken(token,env,never));
 await assert.rejects(()=>verifyOneLinkToken(access,{...env,ONELINK_CLIENT_ID:"other"},never));
 await assert.rejects(()=>verifyOneLinkToken(access,{...env,ONELINK_ISSUER:"https://evil.example"},never));
});
test("staging identity requires same-issuer private binding and never falls back to production",async()=>{
 const stage={ONELINK_ISSUER:STAGING_ISSUER,MARKETPLACE_SSO_ENV:"staging",ONELINK_AUDIENCE:client};
 await assert.rejects(()=>verifyOneLinkToken(access,stage,async()=>json({sub:subject,aud:client})));
 await assert.rejects(()=>verifyOneLinkToken(access,{...stage,SSO:{fetch:async()=>json({ok:true,issuer,service:"domislink-universal-sso"})}}));
 const requests=[];const SSO={fetch:async r=>{requests.push(new URL(r.url).pathname);return new URL(r.url).pathname==="/health"?json({ok:true,issuer:STAGING_ISSUER,service:"domislink-universal-sso"}):json({sub:subject,aud:client})}};
 assert.equal((await verifyOneLinkToken(access,{...stage,SSO})).subject,subject);assert.deepEqual(requests,["/health","/oauth/userinfo"])
});
test("exact discovery endpoints and PKCE are mandatory; redirects denied",async()=>{
 assert.equal((await discoverOneLink(env,async()=>json(meta(issuer)))).userinfo_endpoint,issuer+"/oauth/userinfo");
 await assert.rejects(()=>discoverOneLink(env,async()=>json({...meta(issuer),userinfo_endpoint:"https://evil.example/userinfo"})));
 await assert.rejects(()=>discoverOneLink(env,async()=>json({...meta(issuer),code_challenge_methods_supported:[]})));
 await assert.rejects(()=>verifyOneLinkToken(access,env,async()=>new Response(null,{status:302,headers:{location:"https://evil.example"}})));
});
test("callback validates real RSA signature, nonce, issuer, audience and expiry",async()=>{
 const kp=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
 const publicJwk=await crypto.subtle.exportKey("jwk",kp.publicKey);publicJwk.kid="fixture";
 const b64=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const now=Math.floor(Date.now()/1000),claims={iss:issuer,aud:client,sub:subject,nonce:"nonce",iat:now,exp:now+300};
 async function signed(p){const h=b64({alg:"RS256",kid:"fixture"}),body=b64(p);const sig=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",kp.privateKey,new TextEncoder().encode(h+"."+body));return h+"."+body+"."+Buffer.from(sig).toString("base64url")}
 const fake=async()=>json({keys:[publicJwk]});const token=await signed(claims);
 assert.equal(await verifyIdToken(token,"nonce",env,client,fake),subject);
 for(const patch of [{aud:"other"},{iss:STAGING_ISSUER},{nonce:"wrong"},{exp:now-1},{sub:""},{aud:[client,"other"]}])await assert.rejects(async()=>verifyIdToken(await signed({...claims,...patch}),"nonce",env,client,fake));
 const bad=token.slice(0,-5)+"AAAAA";await assert.rejects(()=>verifyIdToken(bad,"nonce",env,client,fake));
});
test("worker only enables identity independently of commerce and blocks anonymous access",async()=>{
 const configured={...env,MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_SSO_ENABLED:"true",SSO:{fetch:async r=>new URL(r.url).pathname==="/health"?json({ok:true,issuer,service:"domislink-universal-sso"}):json({sub:subject,aud:client})}};
 assert.equal((await worker.fetch(new Request("https://properties.domislink.com/api/me"),configured)).status,401);
 const r=await worker.fetch(new Request("https://properties.domislink.com/api/me",{headers:{authorization:"Bearer "+access}}),configured);assert.equal(r.status,200);assert.equal((await r.json()).subject,subject);
 for(const path of ["/api/payments/initialize","/api/enquiries","/api/agents/inbox"])assert.equal((await worker.fetch(new Request("https://properties.domislink.com"+path,{method:"POST"}),configured)).status,403)
});
test("Registry verifies exact existing record, never exposes inventory or writes",async()=>{
 let calls=0;const reg={CENTRAL_REGISTRY_ENABLED:"true",CENTRAL_REGISTRY_SERVICE_ID:"domislink-property",REGISTRY:{fetch:async req=>{calls++;assert.equal(req.method,"GET");assert.equal(new URL(req.url).pathname,"/v1/services/domislink-property");return json({service:{id:"domislink-property",repository:"amaechiu-del/-domislink-realestate",base_url:"https://properties.domislink.com",lifecycle:"ready",environment:"production",owner:"private"}})}}};
 assert.deepEqual(await inspectRegistry(reg,async()=>"a.b.c"),{verified:true,id:"domislink-property"});assert.equal(calls,1);
 await assert.rejects(()=>inspectRegistry({...reg,CENTRAL_REGISTRY_SERVICE_ID:"other"},async()=>"a.b.c"));await assert.rejects(()=>inspectRegistry(reg,async()=>access));assert.equal(calls,1);
});
test("Communications uses private consent preflight for approved audience only",async()=>{
 let calls=0;const e={CENTRAL_COMMUNICATIONS_ENABLED:"true",CENTRAL_COMMUNICATIONS_APP_ID:"domislink-property",CENTRAL_COMMUNICATIONS_AUDIENCE:"approved",COMMUNICATIONS:{fetch:async r=>{calls++;assert.equal(new URL(r.url).pathname,"/v1/email/consent/preflight");assert.deepEqual(await r.json(),{app:"domislink-property",channel:"email",audience:"approved"});return json({app:"domislink-property",audience:"approved",total:3,eligible:2,unsubscribed:1,private_addresses:["hidden"]})}}};
 assert.deepEqual(await propertyEmailConsent(e,"approved"),{total:3,eligible:2,unsubscribed:1});await assert.rejects(()=>propertyEmailConsent(e,"other"));assert.equal(calls,1)
});
test("Central Pay remains private, requires service token and persisted intent ID",async()=>{
 let calls=0;const e={CENTRAL_PAY_ENABLED:"true",PAY:{fetch:async r=>{calls++;assert.equal(r.method,"GET");assert.equal(new URL(r.url).pathname,"/v1/application/payment-status");assert.equal(new URL(r.url).searchParams.get("intent_id"),"stored-fixture");return json({status:"pending"})}}};
 assert.throws(()=>propertyCentralPay({...e,CENTRAL_PAY_ENABLED:"false"},async()=>"a.b.c"));
 const pay=propertyCentralPay(e,async()=>"a.b.c");assert.throws(()=>pay.paymentStatus({}));assert.deepEqual(await pay.paymentStatus({centralIntentId:"stored-fixture"}),{status:"pending"});
 await assert.rejects(()=>propertyCentralPay(e,async()=>access).paymentStatus({centralIntentId:"stored-fixture"}));assert.equal(calls,1)
});
test("central integration manifest chooses shared centres but never claims unverified connections",()=>{
 const m=createIntegrationManifest({id:"domislink-property",repository:"amaechiu-del/-domislink-realestate",origin:"https://properties.domislink.com",enabled:["payments","messaging","advertising","ai"]});assert.equal(assessIntegrationManifest(m).ready,false);assert.equal(m.integrations.find(x=>x.key==="payments").enabled,true);assert.ok(m.integrations.every(x=>x.state==="unverified"))
});
test("actual enquiry entry uses verified central email, owner isolation and atomic rate-limit",async()=>{
 const {DatabaseSync}=await import("node:sqlite"),{readFileSync}=await import("node:fs");const db=new DatabaseSync(":memory:");
 try{
  db.exec(readFileSync("cloudflare/schema.sql","utf8"));db.exec(readFileSync("cloudflare/migrations/0007_community_discovery_enquiries.sql","utf8"));
  const listing="11111111-1111-4111-8111-111111111111";db.prepare("INSERT INTO communities(id,place_id,name,slug,verified) VALUES('c','p','Fixture','fixture',1)").run();
  db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status) VALUES(?,'owner-fixture','c','Fictional apartment','Fixture area',100,'rent','published')").run(listing);
  const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:{changes:stmt.run(...args).changes}})}}}}};
  const owner="B".repeat(43),foreign="C".repeat(43);
  const configured={...env,DB,APP_ORIGIN:"https://properties.domislink.com",MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_SSO_ENABLED:"true",MARKETPLACE_ENQUIRIES_ENABLED:"true",SSO:{fetch:async r=>{if(new URL(r.url).pathname==="/health")return json({ok:true,issuer,service:"domislink-universal-sso"});const t=r.headers.get("authorization");return json({sub:t==="Bearer "+owner?"owner-fixture":t==="Bearer "+foreign?"foreign-fixture":subject,aud:client,email:"fictional@example.test",email_verified:true})}}};
  const submit=(email)=>worker.fetch(new Request("https://properties.domislink.com/api/enquiries",{method:"POST",headers:{authorization:"Bearer "+access,"content-type":"application/json"},body:JSON.stringify({listing_id:listing,name:"Fictional visitor",email,message:"Please tell me about this property."})}),configured);
  assert.equal((await submit("different@example.test")).status,422);
  for(let i=0;i<3;i++)assert.equal((await submit("fictional@example.test")).status,201);
  assert.equal((await submit("fictional@example.test")).status,429);
  const read=t=>worker.fetch(new Request("https://properties.domislink.com/api/enquiries/mine",{headers:{authorization:"Bearer "+t}}),configured);
  assert.equal((await (await read(foreign)).json()).items.length,0);
  assert.equal((await (await read(owner)).json()).items.length,3);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM listing_enquiries").get().n,3)
 }finally{db.close()}
});
