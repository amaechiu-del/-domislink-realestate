// Public search criteria only. Saved locally by explicit user action; no listing snapshots.
export const SEARCH_KEY="domislink-property-searches-v1";
export const MAX_SEARCHES=12;
export const DEFAULT_FILTERS=Object.freeze({q:"",type:"",community:"",min_price:"",max_price:"",sort:"recent"});
const keys=Object.keys(DEFAULT_FILTERS),types=new Set(["","rent","sale","service","tenant"]),sorts=new Set(["recent","price-asc","price-desc"]);
export function normalizeFilters(input){
 if(!input||typeof input!=="object")return null;
 const f={...DEFAULT_FILTERS};
 for(const k of keys){if(Object.hasOwn(input,k)){if(typeof input[k]!=="string")return null;f[k]=input[k]}}
 f.q=f.q.trim();
 if(f.q.length>100||/[\u0000-\u001f\u007f]/.test(f.q)||!types.has(f.type)||!sorts.has(f.sort)||f.community&&!/^[a-z0-9-]{1,100}$/i.test(f.community))return null;
 for(const k of ["min_price","max_price"]){
  const s=f[k];if(s!==""&&(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s))))return null;
  if(s!=="")f[k]=String(Number(s));
 }
 if(f.min_price!==""&&f.max_price!==""&&Number(f.min_price)>Number(f.max_price))return null;
 return f;
}
export function filtersFromQuery(query){
 const p=new URLSearchParams(query),v={};
 for(const key of keys){const a=p.getAll(key);if(a.length>1)return null;if(a.length===1)v[key]=a[0]}
 return normalizeFilters(v);
}
export function filtersQuery(filters){
 const f=normalizeFilters(filters);if(!f)throw new Error("Invalid property search");
 const p=new URLSearchParams();
 for(const k of keys)if(f[k]!==DEFAULT_FILTERS[k])p.set(k,f[k]);
 return p.toString();
}
export function searchUrl(filters){
 const q=filtersQuery(filters);return "https://properties.domislink.com/onelink"+(q?"?"+q:"");
}
export function searchLabel(filters){
 const f=normalizeFilters(filters);if(!f)return "Invalid search";
 const type={rent:"Rent",sale:"For sale",service:"Professionals",tenant:"Tenant requests"};
 const parts=[f.q,type[f.type],f.community,f.min_price||f.max_price?((f.min_price?"₦"+Number(f.min_price).toLocaleString("en-NG"):"Any price")+" to "+(f.max_price?"₦"+Number(f.max_price).toLocaleString("en-NG"):"any price")):null,f.sort==="price-asc"?"Lowest price":f.sort==="price-desc"?"Highest price":null].filter(Boolean);
 return parts.join(" · ")||"All properties";
}
export function readSearches(raw){
 if(typeof raw!=="string"||raw.length>32000)return [];
 try{
  const data=JSON.parse(raw);if(!Array.isArray(data))return [];
  const rows=[],seen=new Set();
  for(const row of data.slice(0,100)){const f=normalizeFilters(row);if(!f)continue;const key=filtersQuery(f);if(seen.has(key))continue;seen.add(key);rows.push(f);if(rows.length===MAX_SEARCHES)break}
  return rows;
 }catch{return []}
}
export function addSearch(rows,filters){
 const f=normalizeFilters(filters);if(!f)throw new Error("Invalid property search");
 return [f,...readSearches(JSON.stringify(rows)).filter(x=>filtersQuery(x)!==filtersQuery(f))].slice(0,MAX_SEARCHES);
}
