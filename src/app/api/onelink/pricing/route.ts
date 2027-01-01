import {NextRequest,NextResponse} from "next/server";
import {propertyApi} from "../../../../lib/property-api";
import {readQuoteInput,quote} from "../../../../../cloudflare/pricing.js";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
export async function POST(req:NextRequest){
 const origin=process.env.APP_ORIGIN||"";
 if(!["https://properties.domislink.com","https://properties-staging.domislink.com"].includes(origin))return reply({error:"Estimate service unavailable"},503);
 if(req.headers.get("origin")!==origin)return reply({error:"Invalid request origin"},403);
 const parsed=await readQuoteInput(req);if(parsed.status!==200)return reply({error:parsed.error},parsed.status);
 try{
  const response=await propertyApi("/api/pricing/quote",{},{method:"POST",headers:{"content-type":"application/json","origin":origin},body:JSON.stringify(parsed.input)});
  if(!response.ok)return reply({error:"Estimate service unavailable"},503);
  // Project only the checked public quote. Never reveal extra fields or commercial capabilities.
  const data=await response.json(),expected=quote(parsed.input);
  if(data?.status!=="estimate_only"||data.checkout_enabled!==false||!data.quote||
     Object.entries(expected).some(([key,value])=>data.quote[key]!==value))return reply({error:"Estimate service unavailable"},503);
  return reply({quote:expected,status:"estimate_only",checkout_enabled:false,provisional:true});
 }catch{return reply({error:"Estimate service unavailable"},503)}
}
