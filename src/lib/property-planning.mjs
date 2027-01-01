// Shared public comparison and local-only arithmetic; no identity, payments or data writes.
const listingId=/^[A-Za-z0-9_-]{1,100}$/;
export function compareIds(input){
 if(!Array.isArray(input)||input.length<2||input.length>3||!input.every(x=>typeof x==="string"&&listingId.test(x))||new Set(input).size!==input.length)return null;
 return [...input];
}
export function comparisonFromQuery(query){
 const p=new URLSearchParams(query);
 const values=p.getAll("id");if([...p.keys()].some(k=>k!=="id"))return null;
 return compareIds(values);
}
export function comparisonPath(ids){
 const valid=compareIds(ids);if(!valid)throw Error("Select two or three distinct public properties");
 const p=new URLSearchParams();for(const id of valid)p.append("id",id);
 return "/onelink/compare?"+p.toString();
}
export function calculateBudget(input){
 const fields=["agreed","deposit","fees","moving","reserve","available"];
 const values={};
 for(const k of fields){
  const s=input?.[k]??"";
  if(typeof s!=="string"||s.length>16||(s!==""&&!/^\d+$/.test(s)))return null;
  const n=s===""?0:Number(s);if(!Number.isSafeInteger(n)||n<0)return null;values[k]=n;
 }
 if(input?.agreed===""||input?.agreed==null)return null;
 const total=values.agreed+values.deposit+values.fees+values.moving+values.reserve;
 if(!Number.isSafeInteger(total))return null;
 return {total,available:input.available===""||input.available==null?null:values.available,remaining:input.available===""||input.available==null?null:values.available-total};
}
