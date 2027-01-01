import {NextRequest,NextResponse} from "next/server";
import {discoverOneLink} from "../../../../../central-sdk/sso-contract.mjs";
import {getSsoConfig,cookieOptions} from "../../../../lib/central/session";
const b64=(bytes:Uint8Array)=>Buffer.from(bytes).toString("base64url");
const fail=()=>NextResponse.json({error:"OneLink sign-in is not configured or temporarily unavailable"},{status:503,headers:{"cache-control":"no-store"}});
export async function GET(req:NextRequest){
 const config=getSsoConfig();if(!config)return fail();
 // Cloudflare adapters may internally rewrite request.url. The OAuth callback is always the configured canonical origin; never derive it from request headers.
 try{
  const metadata=await discoverOneLink(config),state=b64(crypto.getRandomValues(new Uint8Array(32))),verifier=b64(crypto.getRandomValues(new Uint8Array(32))),nonce=b64(crypto.getRandomValues(new Uint8Array(32)));
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier)),redirect=new URL(metadata.authorization_endpoint);
  for(const [k,v] of Object.entries({response_type:"code",client_id:config.client,redirect_uri:config.origin+"/api/onelink/callback",scope:"openid profile email",state,nonce,code_challenge:b64(new Uint8Array(digest)),code_challenge_method:"S256"}))redirect.searchParams.set(k,v);
  const response=NextResponse.redirect(redirect);response.headers.set("cache-control","no-store");
  for(const [name,value] of [["dlk_oidc_state",state],["dlk_oidc_verifier",verifier],["dlk_oidc_nonce",nonce]])response.cookies.set(name,value,{...cookieOptions,maxAge:600});
  return response
 }catch{return fail()}
}
