export const SAVED_KEY="domislink-property-shortlist-v1";
export function validId(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(value)}
export function readSavedIds(value){
 try{const parsed=JSON.parse(value||"[]");return Array.isArray(parsed)?[...new Set(parsed.filter(validId))].slice(0,50):[]}catch{return []}
}
export function toggleSavedId(ids,id){
 if(!validId(id))return ids;
 return ids.includes(id)?ids.filter(x=>x!==id):[id,...ids].slice(0,50)
}
