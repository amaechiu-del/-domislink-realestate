import {NextResponse} from "next/server";
import {getCloudflareContext} from "@opennextjs/cloudflare";
import {AdStudioPublisherClient} from "../../../../lib/central/adstudio-publisher";
import {centralResponse,boundCentralResponse} from "../../../../../central-sdk/transport.mjs";
import {safePublicAd} from "../../../../../central-sdk/adstudio-safety.mjs";
const reply=(ad:unknown)=>NextResponse.json({ad},{headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
export async function GET(){
 let env:{[key:string]:unknown}={};try{env=getCloudflareContext().env as unknown as typeof env}catch{}
 const value=(key:string)=>typeof env[key]==="string"?env[key] as string:process.env[key]||"";
 if(value("PROPERTY_ADSTUDIO_ENABLED")!=="true")return reply(null);
 try{
  const origin=value("ADSTUDIO_BASE_URL"),environment=value("PROPERTY_ADSTUDIO_ENV")||"production",placement=value("ADSTUDIO_HOME_PLACEMENT_ID");
  const binding=env.ADSTUDIO as {fetch:(request:Request)=>Promise<Response>}|undefined;
  if(!["staging","production"].includes(environment)||origin!==(environment==="staging"?"https://domislink-adstudio-staging.amaechi-u.workers.dev":"https://ads.domislink.com"))return reply(null);
  const safeFetcher:typeof fetch=async (input,init)=>{
   const u=new URL(typeof input==="string"||input instanceof URL?input:input.url);
   if(u.origin!==origin||u.pathname!=="/api/publisher/serve"||u.searchParams.get("placement")!==placement)throw Error("Unexpected advertising target");
   return binding?boundCentralResponse(binding,u,init,{timeoutMs:5000,maxBytes:32768}):centralResponse(signal=>fetch(input,{...init,redirect:"manual",signal}),{timeoutMs:5000,maxBytes:32768})
  };
  const client=new AdStudioPublisherClient({baseUrl:origin,publisherKey:value("ADSTUDIO_PUBLISHER_KEY"),fetcher:safeFetcher});
  return reply(safePublicAd(await client.serve(placement),placement))
 }catch{return reply(null)}
}
