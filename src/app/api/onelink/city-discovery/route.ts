import {NextRequest,NextResponse} from "next/server";
import {getCloudflareContext} from "@opennextjs/cloudflare";
import {propertyApi} from "../../../../lib/property-api";
import {discoverCentralCity} from "../../../../../central-sdk/city-discovery.mjs";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
export async function GET(req:NextRequest){
 const all=req.nextUrl.searchParams.getAll("slug"),slug=all[0]||"";
 if(all.length!==1||!/^[a-z0-9-]{2,100}$/.test(slug)||Array.from(req.nextUrl.searchParams.keys()).some(k=>k!=="slug"))return reply({error:"Invalid community"},400);
 let env:{CITY?:{fetch:(request:Request)=>Promise<Response>},PROPERTY_CITY_DISCOVERY_ENABLED?:string}={};
 try{env=getCloudflareContext().env as typeof env}catch{}
 if(env.PROPERTY_CITY_DISCOVERY_ENABLED!=="true"||!env.CITY)return reply({available:false,reason:"not_configured"},503);
 try{
  const r=await propertyApi("/api/communities/detail",{slug});
  if(r.status===404)return reply({error:"Community not found"},404);
  if(!r.ok)return reply({available:false,reason:"property_unavailable"},503);
  const {community}=await r.json();if(community?.slug!==slug)return reply({available:false,reason:"property_unavailable"},503);
  const data=await discoverCentralCity({binding:env.CITY,enabled:env.PROPERTY_CITY_DISCOVERY_ENABLED,community});
  return reply(data,data.available?200:data.reason==="location_unavailable"?422:503)
 }catch{return reply({available:false,reason:"service_unavailable"},503)}
}
