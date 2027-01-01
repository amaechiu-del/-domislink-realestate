// Bounded transport for existing integrations. No credentials are logged, no
// redirects followed, no retries for mutations or authentication exchanges.
export async function centralResponse(send,{timeoutMs=8000,maxBytes=65536,requireJson=true}={}){
 if(typeof send!=="function"||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000||!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>1048576)throw Error("Invalid central transport options");
 const controller=new AbortController();let timer,reader;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();if(reader)void reader.cancel().catch(()=>{});reject(Error("Central service deadline exceeded"))},timeoutMs)});
 const work=(async()=>{
  const response=await send(controller.signal);
  if(controller.signal.aborted){void response?.body?.cancel().catch(()=>{});throw Error("Central service deadline exceeded")}
  if(!response||typeof response.status!=="number"||response.status>=300&&response.status<400)throw Error("Central service redirect or invalid response");
  const contentType=response.headers.get("content-type")||"";
  if(requireJson&&response.ok&&!/^application\/json(?:\s*;|$)/i.test(contentType))throw Error("Central service did not return JSON");
  const declared=response.headers.get("content-length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>maxBytes))throw Error("Central response too large");
  const headers=new Headers(response.headers);headers.delete("content-length");headers.delete("content-encoding");
  if(!response.body)return new Response(null,{status:response.status,headers});
  reader=response.body.getReader();const chunks=[];let len=0;
  try{
   while(true){const part=await reader.read();if(controller.signal.aborted)throw Error("Central service deadline exceeded");if(part.done)break;
    len+=part.value.byteLength;if(len>maxBytes){void reader.cancel().catch(()=>{});throw Error("Central response too large")}chunks.push(part.value)}
  }finally{try{reader.releaseLock()}catch{}}
  const output=new Uint8Array(len);let offset=0;for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.byteLength}
  return new Response([204,205].includes(response.status)?null:output,{status:response.status,headers});
 })();
 try{return await Promise.race([work,timeout])}catch(error){controller.abort();throw error}finally{clearTimeout(timer)}
}
export function boundCentralResponse(binding,url,init={},options={}){
 if(!binding?.fetch)throw Error("Central binding not configured");
 return centralResponse(signal=>binding.fetch(new Request(url,{...init,redirect:"manual",signal})),options);
}
