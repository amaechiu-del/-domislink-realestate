import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
export async function GET(req:NextRequest){
 const slug=req.nextUrl.searchParams.get("slug")||"";
 if(!/^[a-z0-9-]{2,100}$/.test(slug))return NextResponse.json({error:"Invalid community"}, {status:400});
 try{

  const r=await propertyApi("/api/communities/detail",{slug});
  return new NextResponse(await r.text(),{status:r.status,headers:{"content-type":"application/json","cache-control":"no-store"}});
 }catch{return NextResponse.json({error:"Community unavailable"},{status:503})}
}
