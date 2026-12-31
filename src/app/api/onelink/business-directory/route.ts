import {NextRequest,NextResponse} from "next/server";
import {getCloudflareContext} from "@opennextjs/cloudflare";
import {discoverBusinesses} from "../../../../../central-sdk/business-directory.mjs";
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
 if(Array.from(p.keys()).some(k=>!["q","country"].includes(k)||p.getAll(k).length!==1))return reply({error:"Invalid directory filter"},400);
 let env:{CITY?:{fetch:(r:Request)=>Promise<Response>},PROPERTY_CITY_DISCOVERY_ENABLED?:string}={};try{env=getCloudflareContext().env as typeof env}catch{}
 const data=await discoverBusinesses(env.CITY,env.PROPERTY_CITY_DISCOVERY_ENABLED,{q:p.get("q")||"",country:p.get("country")||""});
 return reply(data,data.available?200:data.reason==="invalid_filter"?400:503)
}
