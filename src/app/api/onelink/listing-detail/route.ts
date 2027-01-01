import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
export async function GET(req:NextRequest){
 const ids=req.nextUrl.searchParams.getAll("id");
 if(ids.length!==1||!/^[A-Za-z0-9_-]{1,100}$/.test(ids[0]))return NextResponse.json({error:"Invalid property identifier"},{status:400});
 try{const r=await propertyApi("/api/listings/detail",{id:ids[0]});return new NextResponse(await r.text(),{status:r.status,headers:{"content-type":"application/json","cache-control":"no-store"}})}
 catch{return NextResponse.json({error:"Property temporarily unavailable"},{status:503})}
}
