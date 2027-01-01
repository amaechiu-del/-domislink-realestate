// Read-only listing discovery. No private columns, no remote side effects, no new schema.
const categories=new Set(["rent","sale","service","tenant"]);
const sorts=new Set(["recent","price-asc","price-desc"]);
const listingId=/^[A-Za-z0-9_-]{1,100}$/;
const slugPattern=/^[a-z0-9-]{1,100}$/i;
const visible="c.verified=1 AND l.status='published' AND (l.expires_at IS NULL OR datetime(l.expires_at) > datetime('now'))";
const fields="l.id,l.title,l.location_label,l.price,l.type,l.status,l.created_at,c.slug AS community_slug,c.name AS community_name,c.latitude,c.longitude,c.country_code,c.city_name";
const from=" FROM listings l JOIN communities c ON c.id=l.community_id WHERE "+visible;
const queryKeys=["q","community","type","country","city","min_price","max_price","sort","limit","cursor"];
const escapeLike=s=>s.replace(/[\\%_]/g,"\\$&");
const bad=message=>{throw new Error(message)};
function integer(value,name,min,max){
 if(value===null)return null;
 if(!/^\d+$/.test(value))bad("Invalid "+name);
 const n=Number(value);if(!Number.isSafeInteger(n)||n<min||n>max)bad("Invalid "+name);return n;
}
function encodeCursor(value){
 return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function decodeCursor(value){
 if(value.length>2048||!/^[A-Za-z0-9_-]+$/.test(value))bad("Invalid cursor");
 try{const raw=atob(value.replace(/-/g,"+").replace(/_/g,"/"));return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))}catch{bad("Invalid cursor")}
}
export function listingFilters(params){
 for(const key of queryKeys)if(params.getAll(key).length>1)bad("Duplicate "+key);
 const q=(params.get("q")||"").trim(),community=params.get("community")||"",type=params.get("type")||"",sort=params.get("sort")||"recent";
 const country=params.get("country")||"",city=(params.get("city")||"").trim();
 if(q.length>100)bad("Search is too long");
 if(country&&!/^[A-Z]{2}$/.test(country)||city&&(!country||city.length>100||/[\u0000-\u001f\u007f]/.test(city)))bad("Invalid territory filter");
 if(community&&!slugPattern.test(community))bad("Invalid community");
 if(type&&!categories.has(type))bad("Invalid category");
 if(!sorts.has(sort))bad("Invalid sort");
 const min=integer(params.get("min_price"),"minimum price",0,Number.MAX_SAFE_INTEGER);
 const max=integer(params.get("max_price"),"maximum price",0,Number.MAX_SAFE_INTEGER);
 if(min!==null&&max!==null&&min>max)bad("Minimum price exceeds maximum price");
 const limit=integer(params.get("limit"),"page size",1,50)??50;
 const scope=JSON.stringify([q,community,type,min,max,sort,country,city]);let cursor=null;
 const raw=params.get("cursor");
 if(raw!==null){
  cursor=decodeCursor(raw);
  if(cursor?.v!==1||cursor.scope!==scope||!listingId.test(cursor.id||"")||
   (sort==="recent"?(typeof cursor.key!=="string"||cursor.key.length>40||!/^\d{4}-\d{2}-\d{2}[T ][\d:.]+(?:Z|[+-]\d{2}:\d{2})?$/.test(cursor.key)):
    (!Number.isSafeInteger(cursor.key)||cursor.key<0)))bad("Invalid cursor");
 }
 return {q,community,type,min,max,sort,limit,scope,cursor,country,city};
}
export async function searchListings(db,params){
 let f;try{f=listingFilters(params)}catch(e){return {status:400,data:{error:e.message}}}
 let sql="SELECT "+fields+from;const args=[];
 if(f.community){sql+=" AND c.slug=?";args.push(f.community)}
 if(f.country){sql+=" AND c.country_code=?";args.push(f.country)}
 if(f.city){sql+=" AND c.city_name=? COLLATE NOCASE";args.push(f.city)}
 if(f.type){sql+=" AND l.type=?";args.push(f.type)}
 if(f.q){const term="%"+escapeLike(f.q)+"%";sql+=" AND (l.title LIKE ? ESCAPE '\\' OR l.location_label LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR c.slug LIKE ? ESCAPE '\\' OR c.city_name LIKE ? ESCAPE '\\')";args.push(term,term,term,term,term)}
 if(f.min!==null){sql+=" AND l.price>=?";args.push(f.min)}
 if(f.max!==null){sql+=" AND l.price<=?";args.push(f.max)}
 const column=f.sort==="recent"?"l.created_at":"l.price",direction=f.sort==="price-asc"?"ASC":"DESC",op=direction==="ASC"?">":"<";
 if(f.cursor){sql+=" AND ("+column+op+"? OR ("+column+"=? AND l.id"+op+"?))";args.push(f.cursor.key,f.cursor.key,f.cursor.id)}
 sql+=" ORDER BY "+column+" "+direction+",l.id "+direction+" LIMIT ?";args.push(f.limit+1);
 try{
  const rows=(await db.prepare(sql).bind(...args).all()).results||[],items=rows.slice(0,f.limit);
  const last=items.at(-1);
  const next_cursor=rows.length>f.limit&&last?encodeCursor({v:1,scope:f.scope,key:f.sort==="recent"?last.created_at:last.price,id:last.id}):null;
  return {status:200,data:{items,next_cursor}};
 }catch{return {status:503,data:{error:"Database unavailable"}}}
}
export async function getPublicListing(db,params){
 const id=params.get("id");
 if(params.getAll("id").length!==1||!listingId.test(id||""))return {status:400,data:{error:"Invalid property identifier"}};
 try{
  const listing=await db.prepare("SELECT "+fields+from+" AND l.id=? LIMIT 1").bind(id).first();
  return listing?{status:200,data:{listing}}:{status:404,data:{error:"Property is not publicly available"}};
 }catch{return {status:503,data:{error:"Database unavailable"}}}
}
