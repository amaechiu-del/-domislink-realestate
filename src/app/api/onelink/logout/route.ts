import {NextRequest,NextResponse} from "next/server";
import {getSsoConfig,decryptSession,cookieOptions} from "../../../../lib/central/session";
import {ssoRequest} from "../../../../../central-sdk/sso-contract.mjs";
export async function POST(req:NextRequest){
 const config=getSsoConfig(),expected=config?.origin||process.env.APP_ORIGIN;
 if(!expected||req.headers.get("origin")!==expected)return NextResponse.json({error:"Invalid origin"},{status:403});
 const session=config?await decryptSession(config,req.cookies.get("dlk_session")?.value):null;
 let revoked=!session;
 if(session&&config){try{const r=await ssoRequest(config,"/oauth/revoke",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:session.token,client_id:config.client})});revoked=r.ok}catch{}}
 const response=NextResponse.json({signedOut:true,revoked},{headers:{"cache-control":"no-store"}});
 for(const name of ["dlk_session","dlk_oidc_state","dlk_oidc_verifier","dlk_oidc_nonce"])response.cookies.set(name,"",{...cookieOptions,maxAge:0});return response
}
