import { getCloudflareContext } from "@opennextjs/cloudflare";
import {marketplaceResponse} from "../../central-sdk/marketplace-transport.mjs";

type ApiBinding={fetch(input:Request):Promise<Response>};
export async function propertyApi(path:string,params:Record<string,string>={},init:RequestInit={}){
 let binding:ApiBinding|undefined;
 try{binding=(getCloudflareContext().env as unknown as {MARKETPLACE_API?:ApiBinding}).MARKETPLACE_API}catch{/* plain Next.js runtime */}
 return marketplaceResponse({binding,origin:process.env.DOMISLINKER_API_URL,approvedOrigin:process.env.PROPERTY_API_APPROVED_ORIGIN,path,params,init});
}
