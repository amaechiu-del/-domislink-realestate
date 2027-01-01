// Existing DomisLink SSO contract, recovered gateway 7c6d9d4; no secondary identity system.
import {centralResponse,boundCentralResponse} from "./transport.mjs";
export const PRODUCTION_ISSUER="https://sso.domislink.com";
export const STAGING_ISSUER="https://sso-staging.domislink.com";
export function issuerFor(env){
 if(env.MARKETPLACE_SSO_ENV&&!["production","staging"].includes(env.MARKETPLACE_SSO_ENV))throw Error("Invalid OneLink environment");
 const expected=env.MARKETPLACE_SSO_ENV==="staging"?STAGING_ISSUER:PRODUCTION_ISSUER;
 if(env.ONELINK_ISSUER!==expected)throw Error("OneLink issuer not configured or mismatched");
 return expected
}
export const validClient=id=>typeof id==="string"&&/^[A-Za-z0-9_.:-]{2,160}$/.test(id);
export const validSubject=id=>typeof id==="string"&&id.length>=1&&id.length<=160&&!/[\s\x00-\x1f\x7f]/.test(id);
export const validAccessToken=token=>typeof token==="string"&&/^[A-Za-z0-9_-]{43,128}$/.test(token);
const endpoints=["/health","/.well-known/openid-configuration","/oauth/jwks","/oauth/userinfo","/oauth/token","/oauth/revoke"];
export async function ssoRequest(env,path,init={},fetcher=fetch){
 const issuer=issuerFor(env);if(!endpoints.includes(path))throw Error("Unsupported OneLink endpoint");
 const url=issuer+path,headers=new Headers(init.headers);headers.set("accept","application/json");
 const options={...init,headers,redirect:"manual"};
 let response;
 if(env.SSO){
  if(path!=="/health"){const health=await boundCentralResponse(env.SSO,issuer+"/health",{headers:{accept:"application/json"}});if(!health.ok)throw Error("OneLink binding unavailable");const proof=await health.json();if(proof.issuer!==issuer||proof.service!=="domislink-universal-sso"||proof.ok!==true)throw Error("OneLink binding identity mismatch")}
  response=await boundCentralResponse(env.SSO,url,options,{requireJson:path!=="/oauth/revoke"})
 }else{
  if(env.MARKETPLACE_SSO_ENV==="staging")throw Error("Staging OneLink binding required");
  response=await centralResponse(signal=>fetcher(url,{...options,signal}),{requireJson:path!=="/oauth/revoke"})
 }
 if(response.status>=300&&response.status<400)throw Error("OneLink redirects rejected");
 return response;
}
export async function discoverOneLink(env,fetcher=fetch){
 const issuer=issuerFor(env),r=await ssoRequest(env,"/.well-known/openid-configuration",{},fetcher);
 if(!r.ok)throw Error("OneLink discovery unavailable");const m=await r.json();
 const exact={issuer,authorization_endpoint:issuer+"/oauth/authorize",token_endpoint:issuer+"/oauth/token",userinfo_endpoint:issuer+"/oauth/userinfo",jwks_uri:issuer+"/oauth/jwks",revocation_endpoint:issuer+"/oauth/revoke"};
 if(Object.entries(exact).some(([k,v])=>m[k]!==v)||!m.code_challenge_methods_supported?.includes("S256"))throw Error("OneLink discovery contract mismatch");
 return exact
}
export async function verifyOpaqueAccessToken(token,env,clientId,fetcher=fetch){
 if(!validAccessToken(token)||!validClient(clientId))throw Error("Invalid OneLink access token");
 const response=await ssoRequest(env,"/oauth/userinfo",{headers:{authorization:"Bearer "+token}},fetcher);
 if(!response.ok)throw Error("OneLink access token invalid");
 const user=await response.json();
 if(!validSubject(user.sub)||user.aud!==clientId)throw Error("OneLink audience or subject mismatch");
 return {subject:user.sub,claims:{sub:user.sub,aud:user.aud,...(user.email_verified===true&&typeof user.email==="string"?{email:user.email,email_verified:true}:{})}};
}
const decodeBytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const decode=s=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(decodeBytes(s)));
export async function verifyIdToken(token,nonce,env,clientId,fetcher=fetch){
 if(typeof token!=="string"||token.length>16384||!validClient(clientId)||!nonce)throw Error("Invalid ID token");
 const parts=token.split(".");if(parts.length!==3||parts.some(x=>!x||!/^[A-Za-z0-9_-]+$/.test(x)))throw Error("Invalid ID token");
 const h=decode(parts[0]),p=decode(parts[1]),now=Math.floor(Date.now()/1000),issuer=issuerFor(env);
 const audience=typeof p.aud==="string"?p.aud===clientId:Array.isArray(p.aud)&&p.aud.includes(clientId);
 if(h.alg!=="RS256"||typeof h.kid!=="string"||!h.kid||p.iss!==issuer||!audience||p.nonce!==nonce||!validSubject(p.sub)||!Number.isFinite(p.exp)||p.exp<=now||!Number.isFinite(p.iat)||p.iat>now+60||p.nbf!==undefined&&(!Number.isFinite(p.nbf)||p.nbf>now+60)||p.azp!==undefined&&p.azp!==clientId||Array.isArray(p.aud)&&p.aud.length>1&&p.azp!==clientId)throw Error("Invalid ID token claims");
 const response=await ssoRequest(env,"/oauth/jwks",{},fetcher);if(!response.ok)throw Error("OneLink signing keys unavailable");
 const data=await response.json(),keys=Array.isArray(data.keys)?data.keys.filter(k=>k.kid===h.kid&&k.kty==="RSA"&&(!k.alg||k.alg==="RS256")&&(!k.use||k.use==="sig")):[];
 if(keys.length!==1)throw Error("OneLink signing key unavailable");
 const key=await crypto.subtle.importKey("jwk",keys[0],{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decodeBytes(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1])))throw Error("Invalid ID token signature");
 return p.sub
}
