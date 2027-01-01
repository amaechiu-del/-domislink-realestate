// Reuse the published Digital City Business Arena and address resolver. No new
// business registry, guessed names, owner records, or identity propagation.
import {boundCentralResponse} from "./transport.mjs";
const origin="https://cities.domislink.com";
const pathPattern=/^\/[a-z]{2}(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){4}$/;
const safeText=(x,max)=>typeof x==="string"&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
export const validBusinessPath=x=>typeof x==="string"&&x.length<=400&&pathPattern.test(x);
export {businessCardPath} from "../src/lib/business-card-path.mjs";
export async function discoverBusinesses(binding,enabled,{q,country}){
 if(enabled!=="true"||!binding?.fetch)return {available:false,reason:"not_configured"};
 if(typeof q!=="string"||q.length>100||/[\u0000-\u001f\u007f]/.test(q)||typeof country!=="string"||country&&!/^[A-Z]{2}$/.test(country))return {available:false,reason:"invalid_filter"};
 const u=new URL("/api/business-discover",origin);if(q.trim())u.searchParams.set("q",q.trim());if(country)u.searchParams.set("country",country);
 try{
  const r=await boundCentralResponse(binding,u,{headers:{accept:"application/json"}});if(!r.ok)throw Error("Directory unavailable");const data=await r.json();if(!Array.isArray(data.items)||data.items.length>50)throw Error("Invalid directory response");
  const seen=new Set(),items=[];
  for(const x of data.items){if(!validBusinessPath(x?.path)||country&&x.path.slice(1,3)!==country.toLowerCase()||!safeText(x.name,160)||!safeText(x.industry,100)||seen.has(x.path))continue;seen.add(x.path);items.push({path:x.path,name:x.name,industry:x.industry,verified:false})}
  if(data.items.length&&!items.length)throw Error("Invalid directory entries");return {available:true,items,more:validBusinessPath(data.next)};
 }catch{return {available:false,reason:"service_unavailable"}}
}
export async function resolveBusinessCard(binding,enabled,path){
 if(enabled!=="true"||!binding?.fetch)return {available:false,reason:"not_configured"};if(!validBusinessPath(path))return {available:false,reason:"invalid_address"};
 const u=new URL("/api/address-resolve",origin);u.searchParams.set("path",path);
 try{
  const r=await boundCentralResponse(binding,u,{headers:{accept:"application/json"}});if(r.status===404)return {available:false,reason:"not_found"};if(!r.ok)throw Error("Card unavailable");
  const x=await r.json();if(x.path!==path||!safeText(x.name,160)||!safeText(x.industry,100)||!["virtual","mobile"].includes(x.mode))throw Error("Invalid business card");
  const features=Array.isArray(x.card?.features)?x.card.features:[],contact={};
  for(const [key,feature] of [["phone","voiceCall"],["whatsapp","whatsapp"]]){if(features.includes(feature)&&/^\+[1-9][0-9]{7,14}$/.test(x.card?.contact?.[key]||""))contact[key]=x.card.contact[key]}
  return {available:true,card:{path,name:x.name,industry:x.industry,mode:x.mode,verified:false,contact,catalogue:features.includes("catalogue")&&!!x.storefront}};
 }catch{return {available:false,reason:"service_unavailable"}}
}
