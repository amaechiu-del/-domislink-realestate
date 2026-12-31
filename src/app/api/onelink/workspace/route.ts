import {NextRequest,NextResponse} from "next/server";
import {getSsoConfig,decryptSession} from "../../../../lib/central/session";
import {propertyApi} from "../../../../lib/property-api";
const publicActions=new Set(["presentation","agency-public","media"]);
const json=(error:string,status:number)=>NextResponse.json({error},{status,headers:{"cache-control":"no-store"}});
async function handle(req:NextRequest,method:"GET"|"POST"){
 const p=req.nextUrl.searchParams,action=p.get("action")||"";
 if(p.getAll("action").length!==1)return json("Invalid action",400);
 const isPublic=method==="GET"&&publicActions.has(action);
 if(!isPublic&&process.env.MARKETPLACE_RELEASE_MODE!=="full")return json("Property workspace is not activated",403);
 let token:string|undefined;
 if(!isPublic){
  const cfg=getSsoConfig();if(!cfg)return json("Identity service unavailable",503);
  if(method==="POST"&&req.headers.get("origin")!==cfg.origin)return json("Invalid request origin",403);
  const session=await decryptSession(cfg,req.cookies.get("dlk_session")?.value);if(!session)return json("Sign in with OneLink",401);token=session.token;
 }
 try{
  let body:string|undefined;
  if(method==="POST"){const limit=action==="photo"?1050000:10000;const reader=req.body?.getReader();if(!reader)return json("Invalid body",400);const decoder=new TextDecoder();let size=0;body="";try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>limit){await reader.cancel();return json("Request too large",413)}body+=decoder.decode(r.value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}}
  const response=await propertyApi("/api/property-workspace",{action,...(p.has("id")?{id:p.get("id")!}:{}),...(p.has("slug")?{slug:p.get("slug")!}:{})},{method,headers:{...(token?{"authorization":"Bearer "+token}:{}),...(body?{"content-type":"application/json"}:{})},body});
  return new NextResponse(response.body,{status:response.status,headers:{"content-type":response.headers.get("content-type")||"application/json","cache-control":"no-store","x-content-type-options":"nosniff",...(action==="media"?{"content-security-policy":"default-src 'none'; sandbox"}:{})}});
 }catch{return json("Property workspace unavailable",503)}
}
export async function GET(req:NextRequest){return handle(req,"GET")}
export async function POST(req:NextRequest){return handle(req,"POST")}
