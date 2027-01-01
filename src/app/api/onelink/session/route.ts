import {NextRequest,NextResponse} from "next/server";
import {getSsoConfig,decryptSession} from "../../../../lib/central/session";
import {propertyApi} from "../../../../lib/property-api";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
export async function GET(req:NextRequest){
 const config=getSsoConfig();if(!config)return reply({enabled:false,authenticated:false});
 const session=await decryptSession(config,req.cookies.get("dlk_session")?.value);
 if(!session)return reply({enabled:true,authenticated:false});
 try{
  const r=await propertyApi("/api/me",{},{headers:{authorization:"Bearer "+session.token}});
  if(r.status===401)return reply({enabled:true,authenticated:false});
  if(!r.ok)return reply({enabled:true,authenticated:false,unavailable:true},503);
  const data=await r.json();return reply({enabled:true,authenticated:data.subject===session.subject})
 }catch{return reply({enabled:true,authenticated:false,unavailable:true},503)}
}
