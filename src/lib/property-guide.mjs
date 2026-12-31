// Generic consumer checklist. Completed boxes are planning notes, not verification.
export const checklist=Object.freeze({
 rent:[
 ["rent-terms","Ask for the rent period, amount, deposit and every additional charge."],
 ["rent-owner","Confirm the advertiser is authorized to offer the property."],
 ["rent-view","Visit safely and inspect the actual property; bring someone you trust if possible."],
 ["rent-services","Check access, water, power, ventilation, security and local services."],
 ["rent-agreement","Review written rental terms, repairs, deposits and move-in conditions before committing."],
 ["rent-payment","Independently verify the receiving party and obtain a proper receipt before any payment."]
 ],
 sale:[
 ["sale-price","Confirm the advertised amount, included items and other agreed costs."],
 ["sale-owner","Confirm the seller's identity and authority independently."],
 ["sale-view","Inspect the actual property and its physical condition with appropriate help."],
 ["sale-title","Ask a qualified local professional to verify ownership, boundaries and relevant records."],
 ["sale-agreement","Review written terms, outstanding obligations and the proposed transfer process with a qualified adviser."],
 ["sale-payment","Independently verify payment instructions; do not rush a deposit or transfer."]
 ]
});
export const GUIDE_KEY="domislink-property-viewing-guide-v1";
const allowed=new Set(Object.values(checklist).flat().map(x=>x[0]));
export function readCompleted(raw){
 if(typeof raw!=="string"||raw.length>4096)return [];
 try{const xs=JSON.parse(raw);return Array.isArray(xs)?Array.from(new Set(xs.filter(x=>typeof x==="string"&&allowed.has(x)))):[]}catch{return []}
}
export function toggleCompleted(completed,id){
 const xs=readCompleted(JSON.stringify(completed));if(!allowed.has(id))return xs;
 return xs.includes(id)?xs.filter(x=>x!==id):[...xs,id];
}
export function clearGuideMode(completed,mode){
 const xs=readCompleted(JSON.stringify(completed));const remove=new Set((checklist[mode]||[]).map(x=>x[0]));return xs.filter(x=>!remove.has(x))
}
export function progressFor(completed,mode){
 const rows=checklist[mode]||[],xs=new Set(readCompleted(JSON.stringify(completed)));return {completed:rows.filter(r=>xs.has(r[0])).length,total:rows.length}
}
export function navigationSection(path){
 if(path==="/onelink")return "discover";
 if(path==="/onelink/saved"||path==="/onelink/compare")return "saved";
 if(path==="/onelink/guide")return "guide";
 if(path==="/onelink/near-me"||path==="/onelink/business-card")return "near-me";
 if(/^\/onelink\/(listing|community)\/[A-Za-z0-9_-]{1,100}$/.test(path||""))return "discover";
 return null;
}
