import {getCloudflareContext} from "@opennextjs/cloudflare";
import {issuerFor,validClient,validSubject,validAccessToken} from "../../../central-sdk/sso-contract.mjs";
export type SsoConfig={ONELINK_ISSUER:string;MARKETPLACE_SSO_ENV?:string;SSO?:{fetch(input:Request):Promise<Response>};client:string;origin:string;key:string};
export function getSsoConfig():SsoConfig|null{
 const enabled=process.env.MARKETPLACE_SSO_ENABLED==="true"||process.env.MARKETPLACE_RELEASE_MODE==="full"||process.env.MARKETPLACE_ENQUIRIES_ENABLED==="true";
 const client=process.env.ONELINK_CLIENT_ID||"",origin=process.env.APP_ORIGIN||"",key=process.env.ONELINK_SESSION_KEY||"";
 const issuer=process.env.ONELINK_ISSUER||"",environment=process.env.MARKETPLACE_SSO_ENV||"production";
 if(!["production","staging"].includes(environment)||!enabled||!validClient(client)||!/^([a-f0-9]{64})$/i.test(key)||(environment==="staging"?origin!=="https://properties-staging.domislink.com":origin!=="https://properties.domislink.com"))return null;
 const env:SsoConfig={ONELINK_ISSUER:issuer,MARKETPLACE_SSO_ENV:environment,client,origin,key};
 try{issuerFor(env);env.SSO=(getCloudflareContext().env as unknown as {SSO?:SsoConfig["SSO"]}).SSO}catch{try{issuerFor(env)}catch{return null}}
 if(environment==="staging"&&!env.SSO)return null;
 return env
}
export type PropertySession={token:string;subject:string;client:string;expires:number};
export const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/"};
const aesKey=(key:string)=>crypto.subtle.importKey("raw",Buffer.from(key,"hex"),"AES-GCM",false,["encrypt","decrypt"]);
export async function encryptSession(config:SsoConfig,session:PropertySession){
 if(!validAccessToken(session.token)||!validSubject(session.subject)||session.client!==config.client||!Number.isFinite(session.expires)||session.expires<=Date.now()||session.expires>Date.now()+3600000)throw Error("Invalid session");
 const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},await aesKey(config.key),new TextEncoder().encode(JSON.stringify(session)));
 return Buffer.concat([Buffer.from(iv),Buffer.from(cipher)]).toString("base64url")
}
export async function decryptSession(config:SsoConfig,value?:string):Promise<PropertySession|null>{
 if(!value||value.length>2048||!/^[A-Za-z0-9_-]+$/.test(value))return null;
 try{
  const bytes=Buffer.from(value,"base64url");if(bytes.length<29)return null;
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.subarray(0,12)},await aesKey(config.key),bytes.subarray(12)),s=JSON.parse(new TextDecoder().decode(plain));
  return validAccessToken(s.token)&&validSubject(s.subject)&&s.client===config.client&&Number.isFinite(s.expires)&&s.expires>Date.now()&&s.expires<=Date.now()+3600000?s:null
 }catch{return null}
}
