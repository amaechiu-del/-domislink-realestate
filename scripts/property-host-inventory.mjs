// Read-only inventory. Never prints credentials, binding values or business records.
const account=process.env.CLOUDFLARE_ACCOUNT_ID||"";
const zone=process.env.DOMISLINK_PROPERTY_ZONE_ID||"";
if(!/^[0-9a-f]{32}$/i.test(account)||!/^[0-9a-f]{32}$/i.test(zone)){console.error("Set the exact authorized Cloudflare account and property zone IDs locally.");process.exit(2)}
const token=process.env.CLOUDFLARE_API_TOKEN;
if(!token){console.log("No Cloudflare token available; inventory not verified.");process.exit(2)}

const relevant=/property|propertie|realestate|marketplace|domislinker-db/i;
const propertyHost=/^(?:properties|property|realestate|propertymarketplace)\.domislink\.com$/;
async function read(path){
 try{
  const r=await fetch("https://api.cloudflare.com/client/v4"+path,{method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json"},signal:AbortSignal.timeout(20000),redirect:"error"});
  const j=await r.json();
  if(!r.ok||j.success!==true)return {ok:false,status:r.status,codes:(j.errors||[]).map(e=>e.code)};
  return {ok:true,result:j.result,info:j.result_info};
 }catch{return {ok:false,status:"request_failed"}}
}
async function list(path,select){
 const result=[];let page=1;
 for(;page<=20;page++){
  const response=await read(path+(path.includes("?")?"&":"?")+"per_page=100&page="+page);
  if(!response.ok)return {complete:false,status:response.status,codes:response.codes,items:result};
  const rows=Array.isArray(response.result)?response.result:[];
  result.push(...rows.filter(select));
  if(!response.info?.total_pages||page>=response.info.total_pages)return {complete:true,items:result};
 }
 return {complete:false,status:"page_limit",items:result}
}
const [domains,databases,scripts,pages,routes]=await Promise.all([
 list("/accounts/"+account+"/workers/domains",x=>propertyHost.test(x.hostname||"")),
 list("/accounts/"+account+"/d1/database",x=>relevant.test(x.name||"")),
 list("/accounts/"+account+"/workers/scripts",x=>relevant.test(x.id||x.name||"")),
 list("/accounts/"+account+"/pages/projects",x=>relevant.test(x.name||"")||(x.domains||[]).some(h=>propertyHost.test(h))),
 list("/zones/"+zone+"/workers/routes",x=>relevant.test(x.pattern||"")||relevant.test(x.script||""))
]);
const workerNames=new Set([...domains.items.map(x=>x.service),...scripts.items.map(x=>x.id||x.name)].filter(x=>typeof x==="string"&&/^[a-z0-9_-]+$/i.test(x)));
const workerBindings=await Promise.all([...workerNames].map(async name=>{
 const r=await read("/accounts/"+account+"/workers/scripts/"+encodeURIComponent(name)+"/settings");
 return r.ok?{name,complete:true,bindings:(r.result?.bindings||[]).map(b=>({name:b.name,type:b.type,...(b.type==="d1"?{database_id:b.id||b.database_id}:{}),...(b.type==="r2_bucket"?{bucket_name:b.bucket_name}:{})}))}:{name,complete:false,status:r.status,codes:r.codes};
}));
const safe=(r,map)=>({...r,items:r.items.map(map)});
console.log(JSON.stringify({
 account,
 domains:safe(domains,x=>({hostname:x.hostname,service:x.service,environment:x.environment})),
 databases:safe(databases,x=>({name:x.name,uuid:x.uuid})),
 workers:safe(scripts,x=>({name:x.id||x.name})),
 pages:safe(pages,x=>({name:x.name,production_branch:x.production_branch,domains:x.domains})),
 routes:safe(routes,x=>({pattern:x.pattern,script:x.script})),
 workerBindings
},null,2));
if(!domains.complete||!databases.complete||!scripts.complete||!pages.complete||!routes.complete||workerBindings.some(x=>!x.complete))process.exitCode=1;
