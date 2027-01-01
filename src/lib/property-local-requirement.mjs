// Private browser-only text preparation; no publisher, payments, identity or media.
export const PROPERTY_TEMPLATES=Object.freeze([["apartment","Apartment / flat"],["house","House / duplex"],["commercial","Shop / office"],["land","Land / plot"],["room","Room / shared space"],["other","Other property"]]);
export const LOCAL_REQUIREMENT_KEY="domislink.property.private-text-draft.v1";
const fields=["author_role","type","property_kind","title","location_label","price","bedrooms","description"];
const kinds=new Set(PROPERTY_TEMPLATES.map(([v])=>v));
const text=(v,max,multiline=false)=>typeof v==="string"&&v.length<=max&&!(multiline?/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/:/[\x00-\x1f\x7f]/).test(v);
const amount=(v,max)=>typeof v==="string"&&(v===""||(/^\d{1,13}$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)<=max));
export function prepareLocalDraft(form){
 if(!form||typeof form!=="object"||Array.isArray(form))return null;
 const d=Object.fromEntries(fields.map(k=>[k,form[k]]));
 if(!["landlord","tenant"].includes(d.author_role)||(d.author_role==="tenant"?d.type!=="tenant":!["rent","sale"].includes(d.type))||!kinds.has(d.property_kind)||!text(d.title,140)||!text(d.location_label,160)||!amount(d.price,1000000000000)||!amount(d.bedrooms,30)||!text(d.description,1500,true))return null;
 if(![d.title,d.location_label,d.price,d.bedrooms,d.description].some(v=>v.trim()))return null;
 return d;
}
export function readLocalDraft(raw){
 if(typeof raw!=="string"||raw.length>4096)return null;
 try{const d=JSON.parse(raw);if(!d||typeof d!=="object"||Array.isArray(d)||Object.keys(d).sort().join(",")!==[...fields].sort().join(","))return null;return prepareLocalDraft(d)}catch{return null}
}
export function draftText(input){
 const d=prepareLocalDraft(input);if(!d)return null;
 const title=d.type==="tenant"?"Tenant requirement":d.type==="sale"?"Property for sale":"Property for rent";
 const missing=v=>v.trim()||"Not specified";
 const kind=PROPERTY_TEMPLATES.find(([v])=>v===d.property_kind)?.[1];
 return ["DOMISLINK PROPERTY — PRIVATE TEXT DRAFT",title,"Not published or verified. No photograph or visual approval included.", "",
  "Property type: "+kind,"Title: "+missing(d.title),"Approximate area: "+missing(d.location_label),
  (d.type==="tenant"?"Budget":"Advertised price")+" (NGN): "+(d.price===""?"Not specified":d.price),
  "Bedrooms: "+missing(d.bedrooms),"","Requirements / description:",missing(d.description),"","Review before sharing. No recipient, payment, listing ID or contact details are added."].join("\n");
}
