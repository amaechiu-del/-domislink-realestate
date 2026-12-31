// Public-advertisement destination policy. Never exposes administrative or
// payment infrastructure; reject encoded private paths and noncanonical ports.
const hosts=new Set(["domislink.com","properties.domislink.com","webstore.domislink.com","studio.domislink.com","sell.domislink.com","sellnow.domislink.com","aibiz.domislink.com","church.domislink.com","builder.domislink.com","meet.domislink.com","cities.domislink.com"]);
const forbidden=/^(?:admin|api|internal|dashboard|settings|account|auth|oauth|login|register|checkout|payment|payments|sec|backend)$/i;
const badKey=/^(?:token|access_token|code|state|redirect|redirect_uri|return|return_to|url|next|callback|payment|admin)$/i;
export function safePublicAd(result,placement){
 if(result?.placement?.id!==placement||!result.ad)return null;
 const a=result.ad;
 if(typeof a.title!=="string"||a.title.trim()!==a.title||a.title.length<1||a.title.length>160||/[\u0000-\u001f\u007f]/.test(a.title)||typeof a.destination_url!=="string"||a.destination_url.length>2048)return null;
 try{
  const u=new URL(a.destination_url);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!hosts.has(u.hostname))return null;
  const decoded=decodeURIComponent(u.pathname);
  if(decoded.includes("%")||decoded.includes("\\")||decoded.includes("//")||/[\u0000-\u001f\u007f]/.test(decoded)||decoded.split("/").some(s=>forbidden.test(s)))return null;
  if([...u.searchParams.keys()].some(k=>badKey.test(k)))return null;
  if(u.hash&&decodeURIComponent(u.hash.slice(1)).split("/").some(s=>forbidden.test(s)))return null;
  return {title:a.title,destination:u.href}
 }catch{return null}
}
