// Read-only hosted acceptance. No deployment, DNS changes, migrations, or business records.
// CLI may use an existing authorized Cloudflare API token; it is never printed.
import {pathToFileURL} from "node:url";
const origin="https://properties.domislink.com", issuer="https://sso.domislink.com";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const namePattern=/^[a-z0-9_-]{1,128}$/i;
const columns={
 communities:["id","name","slug","verified","country_code","state_name","city_name","district_name","neighborhood_name","latitude","longitude"],
 listings:["id","community_id","title","location_label","price","type","status","created_at","expires_at"],
};
const result=(pass,extra={})=>({pass,...extra});
async function safeRequest(fetcher,url,init={}){
 try{
  const r=await fetcher(url,{...init,redirect:"manual",signal:AbortSignal.timeout(12000)});
  return r;
 }catch{return null}
}
function accessRedirect(r){
 if(!r||r.status!==302)return false;
 try{const u=new URL(r.headers.get("location"),origin);return u.hostname.endsWith(".cloudflareaccess.com")||u.pathname.startsWith("/cdn-cgi/access/")}
 catch{return false}
}
async function jsonCheck(fetcher,url,check){
 const r=await safeRequest(fetcher,url,{headers:{accept:"application/json"}});
 if(!r)return result(false,{reason:"network"});
 if(accessRedirect(r))return result(false,{http:r.status,reason:"access-protected"});
 try{return result(check(r,await r.json()),{http:r.status})}
 catch{return result(false,{http:r.status,reason:"not-json"})}
}
export async function publicAcceptance(fetcher=fetch){
 const homepage=await safeRequest(fetcher,origin+"/onelink");
 let homeValid=false;
 try{homeValid=homepage?.status===200&&/Find your next place/.test(await homepage.text())}catch{}
 const home=result(homeValid,{http:homepage?.status??null,...(accessRedirect(homepage)?{reason:"access-protected"}:{})});
 const checks=await Promise.all([
  jsonCheck(fetcher,origin+"/manifest.webmanifest",(r,j)=>r.status===200&&j.display==="standalone"&&Array.isArray(j.icons)&&j.icons.length>0),
  jsonCheck(fetcher,origin+"/api/onelink/public-listings?limit=1",(r,j)=>r.status===200&&Array.isArray(j.items)&&j.items.every(x=>x.status==="published"&&!Object.hasOwn(x,"owner_id")&&!Object.hasOwn(x,"payment_reference"))),
  jsonCheck(fetcher,origin+"/api/onelink/communities",(r,j)=>r.status===200&&Array.isArray(j.items)),
  jsonCheck(fetcher,origin+"/api/onelink/session",(r,j)=>r.status===200&&j.enabled===true&&j.authenticated===false&&/no-store/i.test(r.headers.get("cache-control")||"")),
  jsonCheck(fetcher,issuer+"/.well-known/openid-configuration",(r,j)=>r.status===200&&j.issuer===issuer&&j.authorization_endpoint===issuer+"/oauth/authorize"&&j.token_endpoint===issuer+"/oauth/token"&&j.userinfo_endpoint===issuer+"/oauth/userinfo"&&j.jwks_uri===issuer+"/oauth/jwks"&&j.code_challenge_methods_supported?.includes("S256")),
  jsonCheck(fetcher,issuer+"/oauth/jwks",(r,j)=>r.status===200&&Array.isArray(j.keys)&&j.keys.some(k=>k.kty==="RSA"&&typeof k.kid==="string"&&k.n&&k.e&&!k.d)),
  jsonCheck(fetcher,issuer+"/oauth/userinfo",(r,j)=>r.status===401&&typeof j.error==="string"),
 ]);
 const [pwa,catalog,communities,anonymousSession,discovery,jwks,anonymousUserinfo]=checks;
 return {home,pwa,catalog,communities,anonymousSession,discovery,jwks,anonymousUserinfo,publicReady:[home,...checks].every(x=>x.pass),authenticatedLoginVerified:false};
}
export async function inspectExisting({account,zone,token,frontend,api,database,fetcher=fetch}){
 if(!/^[0-9a-f]{32}$/i.test(account||"")||!/^[0-9a-f]{32}$/i.test(zone||"")||!token||!namePattern.test(frontend||"")||!namePattern.test(api||"")||frontend===api||!uuid.test(database||""))return {verified:false,reason:"exact existing account, zone, frontend, API Worker and D1 UUID required"};
 const base="https://api.cloudflare.com/client/v4", a="/accounts/"+account;
 async function read(path,sql){
  const r=await safeRequest(fetcher,base+path,{method:sql?"POST":"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json",...(sql?{"Content-Type":"application/json"}:{})},...(sql?{body:JSON.stringify({sql})}:{})});
  if(!r)return {ok:false,reason:"network"};
  try{const j=await r.json();return r.ok&&j.success===true?{ok:true,value:j.result,info:j.result_info}:{ok:false,http:r.status}}
  catch{return {ok:false,http:r.status,reason:"invalid-response"}}
 }
 async function list(path,filter=()=>true){
  const values=[];
  for(let page=1;page<=20;page++){
   const r=await read(path+(path.includes("?")?"&":"?")+"page="+page+"&per_page=100");
   if(!r.ok||!Array.isArray(r.value))return {complete:false,values};
   values.push(...r.value.filter(filter));
   const pages=r.info?.total_pages;
   if(Number.isInteger(pages)?page>=pages:r.value.length<100)return {complete:true,values};
  }
  return {complete:false,values};
 }
 const [domains,routes,schemaMeta,frontSettings,apiSettings,frontDeploy,apiDeploy]=await Promise.all([
  list(a+"/workers/domains",x=>x.hostname===new URL(origin).hostname),
  list("/zones/"+zone+"/workers/routes"),
  read(a+"/d1/database/"+database),
  read(a+"/workers/scripts/"+frontend+"/settings"),
  read(a+"/workers/scripts/"+api+"/settings"),
  read(a+"/workers/scripts/"+frontend+"/deployments"),
  read(a+"/workers/scripts/"+api+"/deployments"),
 ]);
 const bindings=s=>s.ok&&Array.isArray(s.value?.bindings)?s.value.bindings:[];
 const fb=bindings(frontSettings),ab=bindings(apiSettings);
 const domain=domains.complete&&domains.values.length===1&&domains.values[0].service===frontend&&domains.values[0].environment==="production";
 // Any route that can intercept the canonical hostname needs review, including wildcard hosts.
 const host=new URL(origin).hostname;
 const relevantRoutes=routes.values.filter(r=>{
  const pattern=String(r.pattern||"").replace(/^https?:\/\//,"").split("/")[0].toLowerCase();
  const reg=new RegExp("^"+pattern.split("*").map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(".*")+"$");
  return reg.test(host);
 }).map(r=>({pattern:r.pattern,script:r.script??null}));
 const routeClear=routes.complete&&relevantRoutes.length===0;
 // Never inspect an unbound or mismatched database.
 const bindingMatches=ab.some(b=>b.name==="DB"&&b.type==="d1"&&(b.id??b.database_id)===database);
 const backend=fb.some(b=>b.name==="MARKETPLACE_API"&&b.type==="service"&&b.service===api&&(b.environment??"production")==="production");
 const d1Matched=schemaMeta.ok&&(schemaMeta.value?.uuid??schemaMeta.value?.id)===database&&bindingMatches;
 const current=d=>{
  const active=d.ok&&d.value?.deployments?.[0];
  const versions=active?.versions;
  if(!active||!uuid.test(active.id||"")||!Array.isArray(versions)||!versions.length||!versions.every(v=>uuid.test(v.version_id||"")&&typeof v.percentage==="number"&&v.percentage>=0&&v.percentage<=100)||Math.abs(versions.reduce((n,v)=>n+v.percentage,0)-100)>0.0001)return null;
  return {deployment:active.id,versions:versions.map(v=>({id:v.version_id,percentage:v.percentage}))};
 };
 const rollback={frontend:current(frontDeploy),api:current(apiDeploy)};
 const presence={frontendClient:fb.some(b=>b.name==="ONELINK_CLIENT_ID"&&b.type==="plain_text"&&!!b.text),frontendSessionKey:fb.some(b=>b.name==="ONELINK_SESSION_KEY"&&b.type==="secret_text"),apiAudience:ab.some(b=>b.name==="ONELINK_AUDIENCE"&&b.type==="plain_text"&&!!b.text)};
 const client=fb.find(b=>b.name==="ONELINK_CLIENT_ID"&&b.type==="plain_text")?.text;
 const audience=ab.find(b=>b.name==="ONELINK_AUDIENCE"&&b.type==="plain_text")?.text;
 const plain=(bs,key)=>bs.find(b=>b.name===key&&b.type==="plain_text")?.text;
 const identity=!!(presence.frontendClient&&presence.frontendSessionKey&&presence.apiAudience&&client===audience&&[fb,ab].every(bs=>plain(bs,"APP_ORIGIN")===origin&&plain(bs,"ONELINK_ISSUER")===issuer&&plain(bs,"MARKETPLACE_SSO_ENABLED")==="true"));
 const schema={checked:false,compatible:false,missing:[]};
 if(d1Matched){
  schema.checked=true;
  for(const [table,required] of Object.entries(columns)){
   const r=await read(a+"/d1/database/"+database+"/query","PRAGMA table_info("+table+")");
   const rows=r.ok&&r.value?.[0]?.success===true&&r.value[0].results;
   if(!Array.isArray(rows)){schema.checked=false;break}
   const names=new Set(rows.map(x=>x.name));
   schema.missing.push(...required.filter(x=>!names.has(x)).map(x=>table+"."+x));
  }
  schema.compatible=schema.checked&&schema.missing.length===0;
 }
 const checks={canonicalWorkerDomain:domain,routes:routeClear,privateApiBinding:backend,existingD1Binding:d1Matched,publicSchema:schema.compatible,identityConfig:identity,rollbackCaptured:!!rollback.frontend&&!!rollback.api};
 return {verified:Object.values(checks).every(Boolean),checks,relevantRoutes,schema,rollback,presence,registeredCallbackVerified:false,authenticatedLoginVerified:false};
}
async function main(){
 const report={public:await publicAcceptance()};
 const e=process.env;
 report.infrastructure=await inspectExisting({account:e.CLOUDFLARE_ACCOUNT_ID,zone:e.DOMISLINK_PROPERTY_ZONE_ID,token:e.CLOUDFLARE_API_TOKEN,frontend:e.PROPERTY_FRONTEND_WORKER,api:e.PROPERTY_API_WORKER,database:e.PROPERTY_D1_UUID});
 console.log(JSON.stringify(report,null,2));
 // A successful check never authorizes production promotion or proves authenticated sign-in.
 if(!report.public.publicReady||!report.infrastructure.verified)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
