import {NextRequest,NextResponse} from "next/server";
import {getSsoConfig,decryptSession} from "../../../../lib/central/session";
import {propertyApi} from "../../../../lib/property-api";
async function forward(req:NextRequest,method:"GET"|"POST"){
 if(process.env.MARKETPLACE_RELEASE_MODE!=="full"&&process.env.MARKETPLACE_ENQUIRIES_ENABLED!=="true")return NextResponse.json({error:"Private enquiries are not activated yet"},{status:503,headers:{"cache-control":"no-store"}});
 const config=getSsoConfig();if(!config)return NextResponse.json({error:"Enquiry service not configured"},{status:503});
 const session=await decryptSession(config,req.cookies.get("dlk_session")?.value);
 if(!session)return NextResponse.json({error:"Sign in with OneLink to contact advertisers"},{status:401});
 try{
  const body=method==="POST"?await req.text():undefined;
  if(body&&body.length>5000)return NextResponse.json({error:"Enquiry too large"},{status:413});
  const path=method==="GET"?"/api/enquiries/mine":"/api/enquiries";
  const response=await propertyApi(path,{},{method,headers:{"authorization":"Bearer "+session.token,...(body?{"content-type":"application/json"}:{})},body,cache:"no-store",signal:AbortSignal.timeout(10000)});
  return new NextResponse(await response.text(),{status:response.status,headers:{"content-type":"application/json","cache-control":"no-store"}});
 }catch{return NextResponse.json({error:"Enquiry service temporarily unavailable"},{status:503})}
}
export async function GET(req:NextRequest){return forward(req,"GET")}
export async function POST(req:NextRequest){if(!getSsoConfig()||req.headers.get("origin")!==getSsoConfig()?.origin)return NextResponse.json({error:"Invalid origin"},{status:403});return forward(req,"POST")}
