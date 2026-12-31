import {NextRequest,NextResponse} from "next/server";
import {discoverOneLink,ssoRequest,verifyIdToken,verifyOpaqueAccessToken,validAccessToken} from "../../../../../central-sdk/sso-contract.mjs";
import {getSsoConfig,encryptSession,cookieOptions} from "../../../../lib/central/session";
const clear=(r:NextResponse)=>{for(const name of ["dlk_oidc_state","dlk_oidc_verifier","dlk_oidc_nonce"])r.cookies.set(name,"",{...cookieOptions,maxAge:0});r.headers.set("cache-control","no-store");return r};
export async function GET(req:NextRequest){
 const config=getSsoConfig();if(!config)return NextResponse.json({error:"OneLink sign-in not configured"},{status:503,headers:{"cache-control":"no-store"}});
 try{
  const state=req.cookies.get("dlk_oidc_state")?.value,verifier=req.cookies.get("dlk_oidc_verifier")?.value,nonce=req.cookies.get("dlk_oidc_nonce")?.value,code=req.nextUrl.searchParams.get("code");
  if(![state,verifier,nonce].every(x=>typeof x==="string"&&/^[A-Za-z0-9_-]{43}$/.test(x))||!code||code.length>256||req.nextUrl.searchParams.getAll("state").length!==1||req.nextUrl.searchParams.getAll("code").length!==1||req.nextUrl.searchParams.get("state")!==state)throw Error("Invalid login state");
  await discoverOneLink(config);
  const exchange=await ssoRequest(config,"/oauth/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",code,client_id:config.client,redirect_uri:config.origin+"/api/onelink/callback",code_verifier:verifier!})});
  if(!exchange.ok)throw Error("OneLink token exchange failed");
  const t=await exchange.json();if(!validAccessToken(t.access_token)||typeof t.id_token!=="string"||String(t.token_type).toLowerCase()!=="bearer"||!Number.isFinite(t.expires_in)||t.expires_in<=0)throw Error("Invalid OneLink token response");
  const subject=await verifyIdToken(t.id_token,nonce!,config,config.client),access=await verifyOpaqueAccessToken(t.access_token,config,config.client);
  if(subject!==access.subject)throw Error("OneLink token subject mismatch");
  const maxAge=Math.min(Math.floor(t.expires_in),3600);
  const cookie=await encryptSession(config,{token:t.access_token,subject,client:config.client,expires:Date.now()+maxAge*1000-100});
  const r=clear(NextResponse.redirect(new URL("/onelink",config.origin)));r.cookies.set("dlk_session",cookie,{...cookieOptions,maxAge});return r
 }catch{return clear(NextResponse.redirect(new URL("/onelink?auth=failed",config.origin)))}
}
