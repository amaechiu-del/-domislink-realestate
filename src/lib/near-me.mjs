// Distance calculations are entirely device-local; public coordinates only.
export function validPoint(lat,lon){
 return typeof lat==="number"&&typeof lon==="number"&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
}
export function greatCircleKm(a,b){
 if(!a||!b||!validPoint(a.lat,a.lon)||!validPoint(b.lat,b.lon))return null;
 const rad=x=>x*Math.PI/180,dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon);
 const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
 return 6371.0088*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export function serviceQuery({q="",country="",city="",community=""},cursor=null){
 const p=new URLSearchParams({type:"service",limit:"50",sort:"recent"});
 q=q.trim();country=country.trim().toUpperCase();city=city.trim();
 if(q.length>100||country&&!/^[A-Z]{2}$/.test(country)||city&&(!country||city.length>100)||community&&!/^[a-z0-9-]{2,100}$/.test(community))throw Error("Check service and territory filters");
 for(const [k,v] of Object.entries({q,country,city,community}))if(v)p.set(k,v);
 if(cursor)p.set("cursor",cursor);return p;
}
export function rankServices(items,origin,{radius=null,sort="distance"}={}){
 if(!Array.isArray(items))return {rows:[],unlocated:0,outside:0};
 const seen=new Set(),rows=[];let unlocated=0,outside=0;
 for(const item of items){
  if(!item||item.type!=="service"||item.status!=="published"||typeof item.id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(item.id)||seen.has(item.id)||!Number.isSafeInteger(item.price)||item.price<0)continue;
  seen.add(item.id);const km=greatCircleKm(origin,{lat:item.latitude,lon:item.longitude});
  if(origin&&km===null)unlocated++;
  if(origin&&radius!==null&&(km===null||km>radius)){if(km!==null)outside++;continue}
  rows.push({...item,distanceKm:km});
 }
 const distance=x=>x.distanceKm??Infinity;
 rows.sort((a,b)=>sort==="price"?a.price-b.price||distance(a)-distance(b)||a.id.localeCompare(b.id):distance(a)-distance(b)||a.price-b.price||a.id.localeCompare(b.id));
 return {rows,unlocated,outside};
}
export function directionsToCommunity(lat,lon){
 if(!validPoint(lat,lon))return null;
 const p=new URLSearchParams({api:"1",destination:lat+","+lon,travelmode:"driving"});
 return "https://www.google.com/maps/dir/?"+p.toString();
}
