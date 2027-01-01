import {test} from "node:test";
import assert from "node:assert/strict";
import {publicAcceptance,inspectExisting} from "./property-activation-check.mjs";
const account="a".repeat(32),zone="b".repeat(32),database="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",frontend="property-front",api="property-api",token="fixture-SECRET";
const origin="https://properties.domislink.com",issuer="https://sso.domislink.com";
const json=(x,status=200,headers={})=>Response.json(x,{status,headers});
const envelope=x=>json({success:true,result:x});
const p=(name,text)=>({name,type:"plain_text",text});
const common=[p("APP_ORIGIN",origin),p("ONELINK_ISSUER",issuer),p("MARKETPLACE_SSO_ENABLED","true")];
function infra(overrides={}){
 const called=[];
 const fetcher=async(url,init)=>{
  called.push({url,method:init.method,body:init.body});
  assert.equal(init.headers.Authorization,"Bearer "+token);
  assert.equal(init.redirect,"manual");
  const path=new URL(url).pathname;
  if(path.endsWith("/workers/domains"))return envelope([{hostname:"properties.domislink.com",service:frontend,environment:"production"}]);
  if(path.endsWith("/workers/routes"))return envelope(overrides.routes||[]);
  if(path.endsWith("/d1/database/"+database))return envelope({uuid:database});
  if(path.endsWith("/"+frontend+"/settings"))return envelope({bindings:[...common,{name:"MARKETPLACE_API",type:"service",service:api,environment:"production"},p("ONELINK_CLIENT_ID","fixture-client"),{name:"ONELINK_SESSION_KEY",type:"secret_text",text:"NEVER_PRINT"}]});
  if(path.endsWith("/"+api+"/settings"))return envelope({bindings:[...common,{name:"DB",type:"d1",id:overrides.bound||database},p("ONELINK_AUDIENCE",overrides.audience||"fixture-client")]});
  if(path.endsWith("/deployments"))return envelope({deployments:[{id:database,versions:[{version_id:other,percentage:overrides.percentage??100}]}]});
  if(path.endsWith("/query")){
   const sql=JSON.parse(init.body).sql;
   assert.match(sql,/^PRAGMA table_info\((communities|listings)\)$/);
   const cols=sql.includes("communities")?"id name slug verified country_code state_name city_name district_name neighborhood_name latitude longitude":"id community_id title location_label price type status created_at expires_at";
   return envelope([{success:true,results:cols.split(" ").filter(x=>x!==overrides.missing).map(name=>({name}))}]);
  }
  throw Error("unrecognized");
 };
 return {called,fetcher};
}
const check=fetcher=>inspectExisting({account,zone,token,frontend,api,database,fetcher});
test("exact existing resources, private API, public schema and rollback; no secrets or authenticated claim",async()=>{
 const {called,fetcher}=infra();const r=await check(fetcher);
 assert.equal(r.verified,true);assert.equal(r.registeredCallbackVerified,false);assert.equal(r.authenticatedLoginVerified,false);
 assert.equal(called.filter(x=>x.method==="POST").length,2);
 assert.doesNotMatch(JSON.stringify(r),/fixture-client|NEVER_PRINT|fixture-SECRET/);
});
test("mismatched D1 binding never queried",async()=>{
 const {called,fetcher}=infra({bound:other});const r=await check(fetcher);assert.equal(r.verified,false);assert.equal(r.schema.checked,false);assert.equal(called.some(x=>x.method==="POST"),false);
});
test("wildcard route can intercept property, unrelated exact route cannot",async()=>{
 assert.equal((await check(infra({routes:[{pattern:"*.domislink.com/*",script:"wrong"}]}).fetcher)).checks.routes,false);
 assert.equal((await check(infra({routes:[{pattern:"aibiz.domislink.com/api/*",script:"other"}]}).fetcher)).checks.routes,true);
});
test("schema drift, audience mismatch and incomplete traffic fail independently",async()=>{
 assert.deepEqual((await check(infra({missing:"verified"}).fetcher)).schema.missing,["communities.verified"]);
 assert.equal((await check(infra({audience:"other"}).fetcher)).checks.identityConfig,false);
 assert.equal((await check(infra({percentage:80}).fetcher)).checks.rollbackCaptured,false);
});
test("no token or missing exact database stops before any infrastructure call",async()=>{
 let n=0;assert.equal((await inspectExisting({account,zone,frontend,api,fetcher:async()=>{n++}})).verified,false);assert.equal(n,0);
});
test("Access protection cannot count as successful public launch, while issuer remains independently verifiable",async()=>{
 const r=await publicAcceptance(async url=>{
  if(url.startsWith(origin))return new Response(null,{status:302,headers:{location:"https://example.cloudflareaccess.com/cdn-cgi/access/login"}});
  if(url.endsWith("openid-configuration"))return json({issuer,authorization_endpoint:issuer+"/oauth/authorize",token_endpoint:issuer+"/oauth/token",userinfo_endpoint:issuer+"/oauth/userinfo",jwks_uri:issuer+"/oauth/jwks",code_challenge_methods_supported:["S256"]});
  if(url.endsWith("/oauth/jwks"))return json({keys:[{kty:"RSA",kid:"fixture",n:"n",e:"e"}]});
  return json({error:"unauthorized"},401);
 });
 assert.equal(r.publicReady,false);assert.equal(r.home.reason,"access-protected");assert.equal(r.discovery.pass,true);assert.equal(r.jwks.pass,true);assert.equal(r.anonymousUserinfo.pass,true);
});
test("actual public contract required; anonymous session is not authenticated acceptance",async()=>{
 const r=await publicAcceptance(async url=>{
  if(url.endsWith("/onelink"))return new Response("Find your next place");
  if(url.endsWith("manifest.webmanifest"))return json({display:"standalone",icons:[{}]});
  if(url.includes("public-listings"))return json({items:[{id:"x",status:"published"}]});
  if(url.endsWith("communities"))return json({items:[]});
  if(url.endsWith("session"))return json({enabled:true,authenticated:false},200,{"cache-control":"no-store"});
  if(url.endsWith("openid-configuration"))return json({issuer,authorization_endpoint:issuer+"/oauth/authorize",token_endpoint:issuer+"/oauth/token",userinfo_endpoint:issuer+"/oauth/userinfo",jwks_uri:issuer+"/oauth/jwks",code_challenge_methods_supported:["S256"]});
  if(url.endsWith("/oauth/jwks"))return json({keys:[{kty:"RSA",kid:"fixture",n:"n",e:"e"}]});
  return json({error:"unauthorized"},401);
 });
 assert.equal(r.publicReady,true);assert.equal(r.authenticatedLoginVerified,false);
});
