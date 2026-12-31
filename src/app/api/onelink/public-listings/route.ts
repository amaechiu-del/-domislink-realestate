import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
export async function GET(req:NextRequest){
 const params:Record<string,string>={};
 const type=req.nextUrl.searchParams.get("type");
 const community=req.nextUrl.searchParams.get("community");
 if(type){if(!["rent","sale","service","tenant"].includes(type))return NextResponse.json({error:"Invalid category"},{status:400});params.type=type}
 if(community){if(community.length>100||!/^[a-z0-9-]+$/i.test(community))return NextResponse.json({error:"Invalid community"},{status:400});params.community=community}
 try{
  const response=await propertyApi("/api/listings",params);
  const text=await response.text();
  return new NextResponse(text,{status:response.status,headers:{"content-type":"application/json","cache-control":"no-store"}});
 }catch{return NextResponse.json({error:"Marketplace temporarily unavailable"},{status:503})}
}
