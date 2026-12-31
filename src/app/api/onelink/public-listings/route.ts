import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
const keys=["q","type","community","country","city","min_price","max_price","sort","limit","cursor"];
export async function GET(req:NextRequest){
 const params:Record<string,string>={};
 for(const key of keys){const values=req.nextUrl.searchParams.getAll(key);if(values.length>1)return NextResponse.json({error:"Duplicate "+key},{status:400});if(values.length===1){if(values[0].length>(key==="cursor"?2048:100))return NextResponse.json({error:"Invalid "+key},{status:400});params[key]=values[0]}}
 try{
  const response=await propertyApi("/api/listings",params);
  return new NextResponse(await response.text(),{status:response.status,headers:{"content-type":"application/json","cache-control":"no-store"}});
 }catch{return NextResponse.json({error:"Marketplace temporarily unavailable"},{status:503})}
}
