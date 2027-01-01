// Exercise the compiled Property frontend + existing API auth route with an isolated SSO fixture.
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";
const issuer="https://sso.domislink.com",origin="https://properties.domislink.com",client="property-review-fixture",token="X".repeat(43),subject="synthetic-subject";
const b64=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const json=(body,status=200)=>Response.json(body,{status});
export async function ssoRuntimeReview(dir){
 const kp=await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]),publicKey=await crypto.subtle.exportKey("jwk",kp.publicKey);publicKey.kid="fixture-key";
 let nonce="",challenge="",exchanges=0,revoked=false;
 const sso=async req=>{
  const path=new URL(req.url).pathname;assert.equal(new URL(req.url).origin,issuer);
  if(path==="/health")return json({ok:true,issuer,service:"domislink-universal-sso"});
  if(path==="/.well-known/openid-configuration")return json({issuer,authorization_endpoint:issuer+"/oauth/authorize",token_endpoint:issuer+"/oauth/token",userinfo_endpoint:issuer+"/oauth/userinfo",jwks_uri:issuer+"/oauth/jwks",revocation_endpoint:issuer+"/oauth/revoke",code_challenge_methods_supported:["S256"]});
  if(path==="/oauth/jwks")return json({keys:[publicKey]});
  if(path==="/oauth/token"){
   exchanges++;const body=await req.formData();assert.equal(body.get("client_id"),client);assert.equal(body.get("redirect_uri"),origin+"/api/onelink/callback");assert.equal(body.get("code"),"fictional-code");
   const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(body.get("code_verifier")));assert.equal(Buffer.from(digest).toString("base64url"),challenge);
   const now=Math.floor(Date.now()/1000),h=b64({alg:"RS256",kid:"fixture-key"}),p=b64({iss:issuer,sub:subject,aud:client,nonce,iat:now,exp:now+900}),signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",kp.privateKey,new TextEncoder().encode(h+"."+p));
   return json({access_token:token,id_token:h+"."+p+"."+Buffer.from(signature).toString("base64url"),token_type:"Bearer",expires_in:900})
  }
  if(path==="/oauth/userinfo"){if(revoked||req.headers.get("authorization")!=="Bearer "+token)return json({error:"invalid_token"},401);return json({sub:subject,aud:client})}
  if(path==="/oauth/revoke"){const b=await req.formData();assert.equal(b.get("client_id"),client);assert.equal(b.get("token"),token);revoked=true;return json({ok:true})}
  return json({error:"fixture endpoint not allowed"},404)
 };
 const vars={MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_ENQUIRIES_ENABLED:"false",MARKETPLACE_SSO_ENABLED:"true",ONELINK_CLIENT_ID:client,ONELINK_AUDIENCE:client,ONELINK_SESSION_KEY:"11".repeat(32),APP_ORIGIN:origin,ONELINK_ISSUER:issuer};
 const mf=new Miniflare(convertV4MiniflareOptions({host:"127.0.0.1",port:0,workers:[
  {name:"frontend",modules:true,script:readFileSync(join(dir,"front","worker.js"),"utf8"),compatibilityDate:"2026-12-01",compatibilityFlags:["nodejs_compat"],bindings:vars,serviceBindings:{MARKETPLACE_API:"api",SSO:sso,ASSETS:async()=>new Response(null,{status:404})}},
  {name:"api",modules:true,script:readFileSync(join(dir,"api","worker-entry.js"),"utf8"),compatibilityDate:"2026-12-01",bindings:vars,serviceBindings:{SSO:sso}},
  {name:"driver",modules:true,compatibilityDate:"2026-12-01",script:`export default {async fetch(req,env){const url=new URL(req.url),path=url.searchParams.get("path");if(!path?.startsWith("/api/onelink/"))return new Response(null,{status:400});const headers=new Headers();for(const [from,to] of [["x-review-cookie","cookie"],["x-review-origin","origin"]]){const v=req.headers.get(from);if(v)headers.set(to,v)}return env.FRONT.fetch(new Request("https://properties.domislink.com"+path,{method:req.headers.get("x-review-method")||"GET",headers,redirect:"manual"}))}}`,serviceBindings:{FRONT:"frontend"}}
 ]}));
 try{
  const driver=await mf.getWorker("driver");const req=(path,init={})=>driver.fetch("https://driver.invalid/?path="+encodeURIComponent(path),{redirect:"manual",headers:{"x-review-method":init.method||"GET",...(init.headers?.cookie?{"x-review-cookie":init.headers.cookie}:{}),...(init.headers?.origin?{"x-review-origin":init.headers.origin}:{})}});
  const no=await req("/api/onelink/session");assert.deepEqual(await no.json(),{enabled:true,authenticated:false});
  const login=await req("/api/onelink/login");assert.equal(login.status,307,await login.clone().text());const location=new URL(login.headers.get("location"));assert.equal(location.origin,issuer);
  nonce=location.searchParams.get("nonce");challenge=location.searchParams.get("code_challenge");const state=location.searchParams.get("state");assert.ok(nonce&&state&&challenge);
  const cookies=login.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");assert.match(cookies,/dlk_oidc_state=/);
  const bad=await req("/api/onelink/callback?code=fictional-code&state=wrong",{headers:{cookie:cookies}});assert.match(bad.headers.get("location"),/auth=failed/);assert.equal(exchanges,0);
  const callback=await req("/api/onelink/callback?code=fictional-code&state="+state,{headers:{cookie:cookies}});assert.equal(callback.status,307);assert.equal(new URL(callback.headers.get("location")).pathname,"/onelink");assert.equal(exchanges,1);
  const sessionCookie=callback.headers.getSetCookie().find(x=>x.startsWith("dlk_session="));assert.ok(sessionCookie);assert.ok(sessionCookie.includes("HttpOnly")&&sessionCookie.includes("Secure"));assert.ok(!sessionCookie.includes(token));
  const header=sessionCookie.split(";")[0],current=await req("/api/onelink/session",{headers:{cookie:header}});assert.deepEqual(await current.json(),{enabled:true,authenticated:true});
  const foreign=await req("/api/onelink/logout",{method:"POST",headers:{cookie:header,origin:"https://foreign.example"}});assert.equal(foreign.status,403);assert.equal(revoked,false);
  const logout=await req("/api/onelink/logout",{method:"POST",headers:{cookie:header,origin}});assert.deepEqual(await logout.json(),{signedOut:true,revoked:true});assert.equal(revoked,true);
  const stale=await req("/api/onelink/session",{headers:{cookie:header}});assert.deepEqual(await stale.json(),{enabled:true,authenticated:false});
  assert.equal((await req("/api/onelink/payments/initialize",{method:"POST",headers:{cookie:header,origin}})).status,403);
  console.log("PASS: compiled OneLink PKCE login/callback, opaque userinfo audience and subject, encrypted session, origin-safe logout/revocation; commerce stays disabled.")
 }finally{await mf.dispose()}
}
