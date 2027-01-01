import {NextRequest,NextResponse} from "next/server";
import {getCloudflareContext} from "@opennextjs/cloudflare";
import {resolveBusinessCard} from "../../../../../central-sdk/business-directory.mjs";
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
 if(p.getAll("path").length!==1||Array.from(p.keys()).some(k=>k!=="path"))return reply({error:"Invalid published address"},400);
 let env:{CITY?:{fetch:(r:Request)=>Promise<Response>},PROPERTY_CITY_DISCOVERY_ENABLED?:string}={};try{env=getCloudflareContext().env as typeof env}catch{}
 const data=await resolveBusinessCard(env.CITY,env.PROPERTY_CITY_DISCOVERY_ENABLED,p.get("path"));
 return reply(data,data.available?200:data.reason==="not_found"?404:data.reason==="invalid_address"?400:503)
}
