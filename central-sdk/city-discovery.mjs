// Consume the existing Digital City public /api/discover contract through a
// private Cloudflare binding. No personal location, identity, or credentials.
import {boundCentralResponse} from "./transport.mjs";
const origin="https://cities.domislink.com";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const safeText=(x,max)=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
export async function discoverCentralCity({binding,enabled,community}){
 if(enabled!=="true"||!binding?.fetch)return {available:false,reason:"not_configured"};
 const country=community?.country_code,city=community?.city_name;
 // The caller must resolve the verified public Property community, not accept
 // an arbitrary user origin or precise device coordinates.
 if(!/^[A-Z]{2}$/.test(country||"")||!safeText(city,120))return {available:false,reason:"location_unavailable"};
 const target=new URL("/api/discover",origin);target.searchParams.set("country",country);target.searchParams.set("city",city);
 try{
  const response=await boundCentralResponse(binding,target,{method:"GET",headers:{accept:"application/json"}});
  if(!response.ok||!response.headers.get("content-type")?.toLowerCase().includes("application/json"))throw Error("City service unavailable");
  const data=await response.json();
  if(!Array.isArray(data?.items)||data.items.length>50)throw Error("Invalid city discovery response");
  const items=[],seen=new Set();
  for(const row of data.items){
   if(!uuid.test(row?.id||"")||!safeText(row.name,120)||!safeText(row.type,64)||row.countryCode!==country||row.cityName!==city||seen.has(row.id))continue;
   seen.add(row.id);items.push({id:row.id,name:row.name,type:row.type});
  }
  // If the service returned only malformed/out-of-scope records, do not imply
  // an empty valid city catalogue.
  if(data.items.length&&!items.length)throw Error("Unverified city records");
  return {available:true,city,country,items};
 }catch{return {available:false,reason:"service_unavailable"}}
}
