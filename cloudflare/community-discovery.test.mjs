import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {communityDetail,nearbyCommunities} from "./community-discovery.js";
function db(){
 const database=new DatabaseSync(":memory:");
 database.exec(readFileSync("cloudflare/schema.sql","utf8"));
 for(const name of ["0002_payment_fulfillment","0003_payment_reservations_adjustments","0004_commission_adjustments","0005_adjustment_reviews","0006_listing_renewals","0007_community_discovery_enquiries"])database.exec(readFileSync("cloudflare/migrations/"+name+".sql","utf8"));
 database.exec("INSERT INTO communities(id,place_id,name,slug,country_code,state_name,city_name,latitude,longitude,verified) VALUES('c1','place1','Ikeja','ikeja','NG','Lagos','Ikeja',6.6,3.35,1),('c2','place2','Unverified','unverified','NG','Lagos','Lagos',6.61,3.36,0)");
 return {database,DB:{prepare(sql){const stmt=database.prepare(sql);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)})}}}}}};
}
test("verified community storefront never exposes unverified locations",async()=>{
 const x=db();const ok=await communityDetail(new Request("https://test/api/communities/detail?slug=ikeja"),{DB:x.DB});assert.equal(ok.status,200);
 const missing=await communityDetail(new Request("https://test/api/communities/detail?slug=unverified"),{DB:x.DB});assert.equal(missing.status,404);x.database.close();
});
test("nearby map results contain only verified communities",async()=>{
 const x=db();const r=await nearbyCommunities(new Request("https://test/api/communities/nearby?lat=6.6&lon=3.35"),{DB:x.DB});
 assert.equal(r.status,200);assert.deepEqual((await r.json()).items.map(x=>x.slug),["ikeja"]);x.database.close();
});
test("reject invalid geographic coordinates",async()=>{
 const r=await nearbyCommunities(new Request("https://test/api/communities/nearby?lat=100&lon=3"),{DB:{}});assert.equal(r.status,400);
});

test("nearby input rejects missing, empty, duplicate, and unintended non-decimal coordinates",async()=>{
 const x=db();try{
  for(const q of ["lat=&lon=3","lat=%20&lon=3","lat=0&lon=","lat=0&lat=5&lon=3","lat=0&lon=3&lon=4","lat=0x10&lon=3"]){
   const r=await nearbyCommunities(new Request("https://test/api/communities/nearby?"+q),{DB:x.DB});assert.equal(r.status,400,q);
  }
 }finally{x.database.close()}
});
test("nearby geographic bounds are applied before the result limit",async()=>{
 const x=db();try{
  const add=x.database.prepare("INSERT INTO communities(id,place_id,name,slug,country_code,state_name,city_name,latitude,longitude,verified) VALUES(?,?,?,?,?,?,?,?,?,?)");
  for(let i=0;i<30;i++)add.run("outside"+i,"outplace"+i,"Outside "+i,"outside-"+i,"NG","Lagos","Lagos",6.6,3.9,1);
  add.run("corner","cornerplace","Corner","corner","NG","Lagos","Lagos",7.09,3.84,1);
  const r=await nearbyCommunities(new Request("https://test/api/communities/nearby?lat=6.6&lon=3.35"),{DB:x.DB});
  assert.equal(r.status,200);assert.deepEqual((await r.json()).items.map(x=>x.slug),["ikeja","corner"]);
 }finally{x.database.close()}
});
test("nearby longitude wraps at the antimeridian and remains scoped to verified coordinates",async()=>{
 const x=db();try{
  const add=x.database.prepare("INSERT INTO communities(id,place_id,name,slug,country_code,state_name,city_name,latitude,longitude,verified) VALUES(?,?,?,?,?,?,?,?,?,?)");
  for(const [id,lat,lon,verified] of [["east",0,179.9,1],["west",0,-179.9,1],["far",0,-179,1],["hidden",0,-179.85,0],["north",0.7,-179.9,1]])add.run(id,id+"place",id,id,"NG","Lagos",id,lat,lon,verified);
  const r=await nearbyCommunities(new Request("https://test/api/communities/nearby?lat=0&lon=179.95"),{DB:x.DB});
  assert.equal(r.status,200);assert.deepEqual((await r.json()).items.map(x=>x.slug),["east","west"]);
  const r2=await nearbyCommunities(new Request("https://test/api/communities/nearby?lat=0&lon=-179.95"),{DB:x.DB});
  assert.equal(r2.status,200);assert.deepEqual((await r2.json()).items.map(x=>x.slug),["west","east"]);
 }finally{x.database.close()}
});
