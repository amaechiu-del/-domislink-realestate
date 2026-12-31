import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
export async function GET(req:NextRequest){
 const q=(req.nextUrl.searchParams.get("q")||"").trim().slice(0,60);

 try{
  const response=await propertyApi("/api/communities",{q});
  return new NextResponse(await response.text(),{status:response.status,headers:{"content-type":"application/json","cache-control":"no-store"}});
 }catch{return NextResponse.json({error:"Community discovery temporarily unavailable"},{status:503})}
}
