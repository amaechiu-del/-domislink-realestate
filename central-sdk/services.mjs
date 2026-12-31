// Server-side adapters only. Existing central services own all credentials and delivery.
import {boundCentralResponse} from "./transport.mjs";
import {centralPayBackend} from "../cloudflare/central-pay/backend.mjs";
const propertyId="domislink-property";
const propertyRepo="amaechiu-del/-domislink-realestate";
const canonical="https://properties.domislink.com";
const jwt=token=>typeof token==="string"&&token.length<=16384&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token);
async function jsonResponse(response){
 if(!response.ok||response.status>=300&&response.status<400||!response.headers.get("content-type")?.includes("application/json"))throw Error("Central service unavailable");
 return response.json()
}
export async function inspectRegistry(env,getServiceToken){
 if(env.CENTRAL_REGISTRY_ENABLED!=="true"||!env.REGISTRY||typeof getServiceToken!=="function")throw Error("Registry not configured");
 const token=await getServiceToken();if(!jwt(token))throw Error("Registry service token required");
 const id=env.CENTRAL_REGISTRY_SERVICE_ID;if(id!==propertyId)throw Error("Registry application identity not verified");
 const response=await boundCentralResponse(env.REGISTRY,"https://registry.domislink.com/v1/services/"+id,{headers:{authorization:"Bearer "+token,accept:"application/json"}});
 const data=await jsonResponse(response),s=data.service;
 if(s?.id!==id||s.repository!==propertyRepo||s.base_url!==canonical||s.lifecycle!=="ready"||s.environment!=="production")throw Error("Property registry record not verified");
 return {verified:true,id:s.id}
}
export async function propertyEmailConsent(env,audience){
 if(env.CENTRAL_COMMUNICATIONS_ENABLED!=="true"||!env.COMMUNICATIONS||env.CENTRAL_COMMUNICATIONS_APP_ID!==propertyId)throw Error("Communications not configured");
 if(typeof audience!=="string"||!/^[a-zA-Z0-9_-]{2,100}$/.test(audience)||audience!==env.CENTRAL_COMMUNICATIONS_AUDIENCE)throw Error("Audience not approved");
 const response=await boundCentralResponse(env.COMMUNICATIONS,"https://communications.domislink.com/v1/email/consent/preflight",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({app:propertyId,channel:"email",audience})});
 const data=await jsonResponse(response);
 if(data.app!==propertyId||data.audience!==audience||![data.total,data.eligible,data.unsubscribed].every(n=>Number.isSafeInteger(n)&&n>=0)||data.eligible+data.unsubscribed>data.total)throw Error("Invalid communications preflight");
 return {total:data.total,eligible:data.eligible,unsubscribed:data.unsubscribed}
}
export function propertyCentralPay(env,getServiceToken){
 if(env.CENTRAL_PAY_ENABLED!=="true"||!env.PAY||typeof getServiceToken!=="function")throw Error("Central Pay not configured");
 return centralPayBackend({enabled:"true",getServiceToken:async()=>{const t=await getServiceToken();if(!jwt(t))throw Error("Trusted service JWT required");return t},fetcher:async(url,init)=>{
  const target=new URL(url);if(target.origin!=="https://pay.domislink.com"||!["/v1/application/checkout","/v1/application/payment-status"].includes(target.pathname))throw Error("Unexpected central payment service target");
  const r=await boundCentralResponse(env.PAY,target,{method:init.method,headers:init.headers,body:init.body},{timeoutMs:15000});
  if(r.status>=300&&r.status<400)throw Error("Payment redirect rejected");return r
 }})
}
