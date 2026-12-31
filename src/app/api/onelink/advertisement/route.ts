import {NextResponse} from "next/server";
import {AdStudioPublisherClient} from "../../../../lib/central/adstudio-publisher";
const publicDestinations=new Set(["domislink.com","properties.domislink.com","webstore.domislink.com","studio.domislink.com","sell.domislink.com","sellnow.domislink.com","aibiz.domislink.com","church.domislink.com","builder.domislink.com","meet.domislink.com"]);
const reply=(ad:unknown)=>NextResponse.json({ad},{headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
export async function GET(){
 if(process.env.PROPERTY_ADSTUDIO_ENABLED!=="true")return reply(null);
 try{
  const origin=process.env.ADSTUDIO_BASE_URL||"",environment=process.env.PROPERTY_ADSTUDIO_ENV||"production";
  if(origin!==(environment==="staging"?"https://domislink-adstudio-staging.amaechi-u.workers.dev":"https://ads.domislink.com"))return reply(null);
  const client=new AdStudioPublisherClient({baseUrl:origin,publisherKey:process.env.ADSTUDIO_PUBLISHER_KEY||""});
  const result=await client.serve(process.env.ADSTUDIO_HOME_PLACEMENT_ID||"");
  const ad=result.ad;
  if(!ad||typeof ad.title!=="string"||ad.title.length<1||ad.title.length>160||typeof ad.destination_url!=="string")return reply(null);
  const to=new URL(ad.destination_url);
  if(to.protocol!=="https:"||to.username||to.password||!publicDestinations.has(to.hostname)||/^\/(?:admin|api|internal|dashboard)(?:\/|$)/i.test(to.pathname))return reply(null);
  return reply({title:ad.title,destination:to.href})
 }catch{return reply(null)}
}
