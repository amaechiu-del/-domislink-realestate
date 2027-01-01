const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
export async function communityDetail(req,env){
 const slug=new URL(req.url).searchParams.get("slug")||"";
 if(!/^[a-z0-9-]{2,100}$/.test(slug))return json({error:"Invalid community"},400);
 try{
  const community=await env.DB.prepare("SELECT slug,name,country_code,state_name,city_name,district_name,neighborhood_name,latitude,longitude FROM communities WHERE slug=? AND verified=1").bind(slug).first();
  if(!community)return json({error:"Community not found"},404);
  return json({community});
 }catch{return json({error:"Community details unavailable"},503)}
}
export async function nearbyCommunities(req,env){
 const params=new URL(req.url).searchParams;
 const coordinate=(key,limit)=>{
  const values=params.getAll(key);if(values.length!==1||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(values[0]))return null;
  const n=Number(values[0]);return Number.isFinite(n)&&Math.abs(n)<=limit?n:null;
 };
 const lat=coordinate("lat",90),lon=coordinate("lon",180);
 if(lat===null||lon===null)return json({error:"Valid latitude and longitude required"},400);
 try{
  // Existing approximate 0.5-degree neighbourhood. Apply both bounds before
  // LIMIT; wrapped longitude handles communities on either side of ±180.
  // This is angular proximity, not a route distance or individual address.
  const delta=0.5,lower=Math.max(-90,lat-delta),upper=Math.min(90,lat+delta);
  const rows=await env.DB.prepare("SELECT slug,name,latitude,longitude,city_name,state_name FROM communities WHERE verified=1 AND latitude BETWEEN ? AND ? AND longitude BETWEEN -180 AND 180 AND MIN(ABS(longitude-?),360-ABS(longitude-?))<=? ORDER BY ABS(latitude-?)+MIN(ABS(longitude-?),360-ABS(longitude-?)),slug LIMIT 30").bind(lower,upper,lon,lon,delta,lat,lon,lon).all();
  return json({items:rows.results||[]});
 }catch{return json({error:"Nearby communities unavailable"},503)}
}
