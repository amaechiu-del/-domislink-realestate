import { getCloudflareContext } from "@opennextjs/cloudflare";

type ApiBinding = { fetch(input: Request): Promise<Response> };
const paths=new Set(["/api/listings","/api/listings/detail","/api/me","/api/communities","/api/communities/detail","/api/enquiries","/api/enquiries/mine","/api/property-workspace"]);
export async function propertyApi(path:string,params:Record<string,string>={},init:RequestInit={}){
 if(!paths.has(path))throw Error("Invalid marketplace path");
 let bound:ApiBinding|undefined;
 try {bound=(getCloudflareContext().env as unknown as {MARKETPLACE_API?:ApiBinding}).MARKETPLACE_API}catch{/* plain Next.js runtime */}
 const headers=new Headers(init.headers);
 headers.set("accept","application/json");
 const options={...init,headers,redirect:"error" as const,cache:"no-store" as const,signal:AbortSignal.timeout(10000)};
 let response:Response;
 if(bound){
  // Service binding needs no browser-visible Worker URL and never follows redirects.
  const url=new URL(path,"https://properties.domislink.com");
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  response=await bound.fetch(new Request(url,{...init,headers,redirect:"manual"}));
  if(response.status>=300&&response.status<400)throw Error("Marketplace service returned a redirect");
 }else{
  const base=new URL(process.env.DOMISLINKER_API_URL||"");
  if(base.protocol!=="https:"||base.username||base.password||base.pathname!=="/"||base.search||base.hash)throw Error("Marketplace API origin invalid");
  const url=new URL(path,base);
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  response=await fetch(url,options);
 }
 if(path==="/api/property-workspace"&&params.action==="media"){if(response.ok&&response.headers.get("content-type")!=="image/png")throw Error("Invalid photo response")}else if(!response.headers.get("content-type")?.toLowerCase().includes("application/json"))throw Error("Marketplace API unavailable");
 return response;
}
