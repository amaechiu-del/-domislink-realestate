import {verifyOneLinkToken} from './one-link-identity.js';
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const slug=x=>typeof x==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x)&&x.length<=60;
const text=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const roles=['landlord','tenant','agency'],kinds=['apartment','house','commercial','land','room','other'],styles=['apartment','house','commercial','land','neutral'],modes=['own','template','crafted','curated'],themes=['navy','teal','plum','gold'];
const visible="l.status='published' AND c.verified=1 AND (l.expires_at IS NULL OR datetime(l.expires_at)>datetime('now'))";
async function identity(req,env,verify){const t=req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];if(!t)throw Error();const i=await verify(t,env);if(typeof i.subject!=='string'||!i.subject||i.subject.length>255)throw Error();return i.subject}
async function boundedJson(req,max=10000){if(!req.headers.get('content-type')?.startsWith('application/json'))throw Error('Invalid content type');const reader=req.body?.getReader();if(!reader)throw Error('Invalid body');let size=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error('Too large')}chunks.push(value)}}finally{reader.releaseLock()}const bytes=new Uint8Array(size);let i=0;for(const c of chunks){bytes.set(c,i);i+=c.length}return JSON.parse(new TextDecoder().decode(bytes))}
export function validateListing(b){
 if(!b||!roles.includes(b.author_role)||!['rent','sale','tenant'].includes(b.type)||(b.author_role==='tenant'&&b.type!=='tenant'||b.author_role==='landlord'&&b.type==='tenant')||!text(b.title,8,140)||!text(b.location_label,3,160)||!(typeof b.community_slug==='string'&&b.community_slug.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.community_slug))||!(typeof b.description==='string'&&b.description.trim().length>=10&&b.description.length<=1500&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(b.description))||!Number.isSafeInteger(b.price)||b.price<0||b.price>1e12||!kinds.includes(b.property_kind)||!styles.includes(b.visual_style)||!modes.includes(b.visual_mode)||b.visual_approved!==true||!(b.bedrooms===null||Number.isInteger(b.bedrooms)&&b.bedrooms>=0&&b.bedrooms<=30)||!(b.author_role==='agency'?uuid(b.agency_id):b.agency_id==null))throw Error('Invalid listing requirements');return b
}
// Strict normalized PNG: only safe image chunks, ≤1024px in either dimension, no metadata chunks.
export function validatePropertyPng(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<45||bytes.length>750000||![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let at=8,header=false,idat=false,end=false;
 while(at+12<=bytes.length){const len=v.getUint32(at),t=String.fromCharCode(...bytes.slice(at+4,at+8));if(len>bytes.length-at-12||!['IHDR','PLTE','IDAT','IEND','tRNS','sRGB','gAMA','cHRM','pHYs'].includes(t))return false;
 if(t==='IHDR'){if(header||at!==8||len!==13)return false;const w=v.getUint32(at+8),h=v.getUint32(at+12);if(w<1||h<1||w>1024||h>1024)return false;header=true}
 if(t==='IDAT')idat=true;if(t==='IEND'){if(len!==0||at+12!==bytes.length){return false}end=true;break}at+=len+12;
 }return header&&idat&&end;
}
async function publicPresentation(req,env){
 const id=new URL(req.url).searchParams.get('id');if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id))return reply({error:'Invalid listing'},400);
 try{const d=await env.DB.prepare(`SELECT d.description,d.property_kind,d.bedrooms,d.visual_mode,d.visual_style,d.photo_key,a.slug AS agency_slug,a.name AS agency_name,a.theme AS agency_theme FROM listings l JOIN communities c ON c.id=l.community_id JOIN property_listing_details d ON d.listing_id=l.id LEFT JOIN property_agencies a ON a.id=d.agency_id AND a.brand_public=1 AND a.owner_subject=l.owner_id WHERE l.id=? AND ${visible}`).bind(id).first();
 if(!d)return reply({presentation:null});
 return reply({presentation:{description:d.description,property_kind:d.property_kind,bedrooms:d.bedrooms,visual_mode:d.visual_mode,visual_style:d.visual_style,photo:!!d.photo_key,...(d.agency_slug?{agency:{slug:d.agency_slug,name:d.agency_name,theme:d.agency_theme}}:{})}});
 }catch{return reply({error:'Presentation unavailable'},503)}
}
async function publicAgency(req,env){const s=new URL(req.url).searchParams.get('slug');if(!slug(s))return reply({error:'Invalid agency'},400);
 try{const a=await env.DB.prepare("SELECT id,slug,name,theme FROM property_agencies WHERE slug=? AND brand_public=1").bind(s).first();if(!a)return reply({error:'Agency not found'},404);
 const r=await env.DB.prepare(`SELECT l.id,l.title,l.location_label,l.price,l.type,l.status,l.created_at,c.slug AS community_slug,c.name AS community_name FROM listings l JOIN communities c ON c.id=l.community_id JOIN property_listing_details d ON d.listing_id=l.id JOIN property_agencies a ON a.id=d.agency_id AND a.brand_public=1 AND a.owner_subject=l.owner_id WHERE d.agency_id=? AND ${visible} ORDER BY l.created_at DESC LIMIT 50`).bind(a.id).all();
 return reply({agency:{slug:a.slug,name:a.name,theme:a.theme},items:await decorateListings(env,r.results||[])});
 }catch{return reply({error:'Agency unavailable'},503)}
}
async function publicMedia(req,env){const id=new URL(req.url).searchParams.get('id');if(!uuid(id)||!env.PROPERTY_MEDIA)return new Response(null,{status:404});
 try{const row=await env.DB.prepare(`SELECT d.photo_key FROM listings l JOIN communities c ON c.id=l.community_id JOIN property_listing_details d ON d.listing_id=l.id WHERE l.id=? AND d.visual_mode='own' AND d.visual_approved=1 AND ${visible}`).bind(id).first();if(!row?.photo_key||!row.photo_key.startsWith('property-photo/'+id+'/'))return new Response(null,{status:404});const obj=await env.PROPERTY_MEDIA.get(row.photo_key);if(!obj||obj.httpMetadata?.contentType!=='image/png'||obj.size>750000)return new Response(null,{status:404});return new Response(obj.body,{headers:{'content-type':'image/png','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; sandbox"}})}catch{return new Response(null,{status:503})}
}
export async function propertyWorkspace(req,env,verify=verifyOneLinkToken){
 const u=new URL(req.url),action=u.searchParams.get('action')||'';
 if(env.PROPERTY_WORKSPACE_ENABLED!=='true')return reply({error:'Property workspace not enabled'},404);
 if(req.method==='GET'&&action==='presentation')return publicPresentation(req,env);
 if(req.method==='GET'&&action==='agency-public')return publicAgency(req,env);
 if(req.method==='GET'&&action==='media')return publicMedia(req,env);
 if(env.MARKETPLACE_RELEASE_MODE!=='full')return reply({error:'Private property workspace not enabled'},403);
 let sub;try{sub=await identity(req,env,verify)}catch{return reply({error:'Sign in with OneLink'},401)}
 if(req.method==='GET'&&action==='mine'){
  try{const a=await env.DB.prepare("SELECT id,slug,name,theme,brand_public FROM property_agencies WHERE owner_subject=? ORDER BY created_at DESC LIMIT 20").bind(sub).all();
  const l=await env.DB.prepare("SELECT l.id,l.title,l.type,l.price,l.status,d.agency_id,d.visual_mode,d.photo_key IS NOT NULL AS photo FROM listings l JOIN property_listing_details d ON d.listing_id=l.id WHERE l.owner_id=? ORDER BY l.created_at DESC LIMIT 50").bind(sub).all();return reply({agencies:a.results||[],listings:l.results||[]})}catch{return reply({error:'Workspace unavailable'},503)}
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 let b;try{b=await boundedJson(req,action==='photo'?1050000:10000)}catch{return reply({error:'Invalid request'},400)}
 if(action==='create-agency'){
  if(!text(b?.name,2,80)||!slug(b?.slug)||!themes.includes(b?.theme)||b?.brand_public!==true)return reply({error:'Approve the public agency name and branding'},400);
  try{const id=crypto.randomUUID(),r=await env.DB.prepare("INSERT INTO property_agencies(id,owner_subject,slug,name,theme,brand_public) SELECT ?,?,?,?,?,1 WHERE (SELECT COUNT(*) FROM property_agencies WHERE owner_subject=?)<20 ON CONFLICT(slug) DO NOTHING").bind(id,sub,b.slug,b.name.trim(),b.theme,sub).run();if(!r.meta.changes)return reply({error:'Agency name unavailable or limit reached'},409);return reply({id,slug:b.slug,name:b.name.trim()},201)}catch{return reply({error:'Agency unavailable'},503)}
 }
 if(action==='create-listing'){
  try{validateListing(b)}catch(e){return reply({error:e.message},400)}
  try{const id=crypto.randomUUID();const a=b.agency_id??null;
   // Same existing listings table and payment/expiry flow, no duplicate listing system.
   const insert=env.DB.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status) SELECT ?,?,c.id,?,?,?,?,'draft' FROM communities c WHERE c.slug=? AND c.verified=1 AND (? IS NULL OR EXISTS(SELECT 1 FROM property_agencies WHERE id=? AND owner_subject=?)) AND (SELECT COUNT(*) FROM listings WHERE owner_id=? AND created_at>datetime('now','-1 hour'))<20").bind(id,sub,b.title.trim(),b.location_label.trim(),b.price,b.type,b.community_slug,a,a,sub,sub);
   const details=env.DB.prepare("INSERT INTO property_listing_details(listing_id,agency_id,author_role,description,property_kind,bedrooms,visual_mode,visual_style,visual_approved) SELECT id,?,?,?,?,?,?,?,1 FROM listings WHERE id=? AND owner_id=? AND status='draft'").bind(a,b.author_role,b.description.trim(),b.property_kind,b.bedrooms,b.visual_mode,b.visual_style,id,sub);
   const [one,two]=await env.DB.batch([insert,details]);if(!one.meta.changes||!two.meta.changes)return reply({error:'Choose a verified community and an owned agency, or retry later'},409);
   return reply({id,status:'draft',photo_required:b.visual_mode==='own',next:'/onelink/checkout?listing_id='+encodeURIComponent(id)},201)
  }catch{return reply({error:'Unable to save listing draft'},503)}
 }
 if(action==='photo'){
  if(!uuid(b?.id)||b?.approved!==true||typeof b?.png!=='string'||b.png.length>1000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.png)||!env.PROPERTY_MEDIA)return reply({error:'Photo storage unavailable or invalid approved PNG'},400);
  let bytes;try{bytes=Uint8Array.from(atob(b.png),c=>c.charCodeAt(0))}catch{return reply({error:'Invalid PNG'},400)}
  if(!validatePropertyPng(bytes))return reply({error:'Use a normalized PNG under 750 KB and 1024px'},400);
  try{
   const d=await env.DB.prepare("SELECT d.photo_key FROM property_listing_details d JOIN listings l ON l.id=d.listing_id WHERE l.id=? AND l.owner_id=? AND l.status='draft' AND d.visual_mode='own' AND d.visual_approved=1 AND d.photo_key IS NULL AND NOT EXISTS(SELECT 1 FROM payments WHERE listing_id=l.id AND status IN ('pending','success'))").bind(b.id,sub).first();if(!d)return reply({error:'Listing not owned, locked, or already has a photo'},409);
   const key='property-photo/'+b.id+'/'+crypto.randomUUID()+'.png';await env.PROPERTY_MEDIA.put(key,bytes,{httpMetadata:{contentType:'image/png'}});
   const r=await env.DB.prepare("UPDATE property_listing_details SET photo_key=? WHERE listing_id=? AND photo_key IS NULL AND EXISTS(SELECT 1 FROM listings l WHERE l.id=? AND l.owner_id=? AND l.status='draft' AND NOT EXISTS(SELECT 1 FROM payments WHERE listing_id=l.id AND status IN ('pending','success')))").bind(key,b.id,b.id,sub).run();
   if(!r.meta.changes){await env.PROPERTY_MEDIA.delete(key);return reply({error:'Listing changed during upload'},409)}return reply({uploaded:true},201)
  }catch{return reply({error:'Photo upload unavailable'},503)}
 }
 return reply({error:'Unknown action'},404)
}
export async function decorateListings(env,items,{detail=false}={}){
 if(env.PROPERTY_WORKSPACE_ENABLED!=='true'||!Array.isArray(items)||!items.length||items.length>50)return items;
 try{
  const ids=items.map(x=>x.id),q=ids.map(()=>'?').join(',');
  const r=await env.DB.prepare(`SELECT l.id,d.description,d.property_kind,d.bedrooms,d.visual_mode,d.visual_style,(d.photo_key IS NOT NULL) AS photo,a.slug AS agency_slug,a.name AS agency_name,a.theme AS agency_theme FROM listings l JOIN communities c ON c.id=l.community_id JOIN property_listing_details d ON d.listing_id=l.id LEFT JOIN property_agencies a ON a.id=d.agency_id AND a.owner_subject=l.owner_id AND a.brand_public=1 WHERE l.id IN (${q}) AND ${visible}`).bind(...ids).all();
  const map=new Map((r.results||[]).map(d=>[d.id,{...(detail?{description:d.description}:{}),property_kind:d.property_kind,bedrooms:d.bedrooms,visual_mode:d.visual_mode,visual_style:d.visual_style,photo:!!d.photo,...(d.agency_slug?{agency:{slug:d.agency_slug,name:d.agency_name,theme:d.agency_theme}}:{})}]));
  return items.map(i=>map.has(i.id)?{...i,presentation:map.get(i.id)}:i);
 }catch{return items}
}
