// Internal named service binding only. No HTTP exposure, payment mutations, or provider sends.
import {inspectRegistry,propertyEmailConsent} from "../central-sdk/services.mjs";
const ready=(configured,verified=false)=>({configured,verified});
const subjectPattern=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export async function inspectPrivateEcosystem(env,registryToken){
 if(env.PROPERTY_PRIVATE_ECOSYSTEM_ENABLED!=="true")return {enabled:false};
 const registryConfigured=env.CENTRAL_REGISTRY_ENABLED==="true"&&env.CENTRAL_REGISTRY_SERVICE_ID==="domislink-property"&&!!env.REGISTRY;
 const communicationsConfigured=env.CENTRAL_COMMUNICATIONS_ENABLED==="true"&&env.CENTRAL_COMMUNICATIONS_APP_ID==="domislink-property"&&typeof env.CENTRAL_COMMUNICATIONS_AUDIENCE==="string"&&/^[A-Za-z0-9_-]{2,100}$/.test(env.CENTRAL_COMMUNICATIONS_AUDIENCE)&&!!env.COMMUNICATIONS;
 const identityConfigured=env.MARKETPLACE_SSO_ENABLED==="true"&&env.ONELINK_ISSUER==="https://sso.domislink.com"&&!!env.ONELINK_AUDIENCE;
 const paymentsConfigured=env.CENTRAL_PAY_ENABLED==="true"&&!!env.PAY;
 let registry=ready(registryConfigured);
 // Only an authorized Registry-scoped JWT can verify the record. Registry itself
 // performs signature, audience, expiry and scope verification. Never pass an
 // opaque Property access token or mint a new credential here.
 if(registryConfigured&&typeof registryToken==="string"&&registryToken.length<=16384&&subjectPattern.test(registryToken)){
  try{await inspectRegistry(env,async()=>registryToken);registry=ready(true,true)}catch{}
 }
 return {enabled:true,registry,identity:ready(identityConfigured),communications:ready(communicationsConfigured),payments:ready(paymentsConfigured),authenticatedLoginVerified:false};
}
export async function approvedEmailConsent(env,registryToken){
 if(env.PROPERTY_PRIVATE_ECOSYSTEM_ENABLED!=="true")return {verified:false,reason:"disabled"};
 // Require the existing Registry reader credential before calling the private
 // Communications binding; no user-supplied audience or recipient is accepted.
 const status=await inspectPrivateEcosystem(env,registryToken);
 if(!status.registry?.verified)return {verified:false,reason:"registry_authorization_required"};
 if(!status.communications?.configured)return {verified:false,reason:"communications_not_configured"};
 try{
  await propertyEmailConsent(env,env.CENTRAL_COMMUNICATIONS_AUDIENCE);
  return {verified:true};
 }catch{return {verified:false,reason:"communications_unverified"}}
}
