// Prices are provisional configuration until product owner signs off.
export const BASE_FEES_KOBO={rent:500000,sale:1000000,tenant:350000,service:300000};
export const DURATIONS=[45,68,90];
export function quote({type,days=45,featured=false}){
 if(!Object.hasOwn(BASE_FEES_KOBO,type))throw new Error("Unsupported listing category");
 if(!DURATIONS.includes(days))throw new Error("Unsupported duration");
 if(typeof featured!=="boolean")throw new Error("Invalid featured option");
 const base=Math.round(BASE_FEES_KOBO[type]*days/45);
 const boost=featured?Math.round(base*0.2):0;
 return {currency:"NGN",type,days,featured,base_kobo:base,boost_kobo:boost,total_kobo:base+boost};
}

// Fixed, bounded JSON request contract. A quote is provisional and never charges.
export async function readQuoteInput(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return {error:'JSON required',status:415};
 const declared=request.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>1024))return {error:'Request too large',status:413};
 const reader=request.body?.getReader();if(!reader)return {error:'Invalid JSON',status:400};
 const decoder=new TextDecoder();let text='',size=0;
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1024){void reader.cancel();return {error:'Request too large',status:413}}text+=decoder.decode(part.value,{stream:true})}text+=decoder.decode()}catch{return {error:'Invalid JSON',status:400}}finally{reader.releaseLock()}
 let value;try{value=JSON.parse(text)}catch{return {error:'Invalid JSON',status:400}}
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['type','days','featured'].includes(k)))return {error:'Invalid quote selection',status:400};
 const input={type:value.type,days:value.days??45,featured:value.featured??false};
 try{quote(input)}catch{return {error:'Invalid quote selection',status:400}}
 return {input,status:200};
}
