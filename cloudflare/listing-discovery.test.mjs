import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "./worker.js";
import {readSavedIds,toggleSavedId} from "../src/lib/saved-listings.mjs";
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec(readFileSync("cloudflare/schema.sql","utf8"));db.exec(readFileSync("cloudflare/migrations/0007_community_discovery_enquiries.sql","utf8"));
 db.prepare("INSERT INTO communities(id,place_id,name,slug,verified,city_name,country_code) VALUES('c','c','Verified Lagos','lagos',1,'Ikeja','NG'),('h','h','Private area','hidden',0,'Ikeja','NG')").run();
 const insert=db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status,expires_at,created_at) VALUES(?,'private-owner',?,?,'Test location',?,?,?,?,?)");
 for(const x of [
  ["a","c","Apartment 100%",100,"rent","published",null,"2026-11-01 00:00:00"],
  ["b","c","Apartment 100x",100,"rent","published",null,"2026-11-01 00:00:00"],
  ["c","c","Commercial office",300,"sale","published",null,"2026-11-03 00:00:00"],
  ["d","c","Free service",0,"service","published",null,"2026-11-04 00:00:00"],
  ["hidden","h","Hidden property",200,"rent","published",null,"2026-11-06 00:00:00"],
  ["draft","c","Draft property",200,"rent","draft",null,"2026-11-06 00:00:00"],
  ["expired","c","Expired property",200,"rent","published","2000-01-01","2026-11-06 00:00:00"],
  ["expirediso","c","Expired ISO property",200,"rent","published",new Date(Date.now()-120000).toISOString(),"2026-11-06 00:00:00"],
  ["badexpiry","c","Malformed expiry property",200,"rent","published","not-a-date","2026-11-06 00:00:00"]
 ])insert.run(...x);
 const adapter={prepare(sql){const st=db.prepare(sql);return {bind(...args){return {all:async()=>({results:st.all(...args)}),first:async()=>st.get(...args)}}}}};
 const req=async(path)=>{const r=await worker.fetch(new Request("https://properties.domislink.com"+path),{DB:adapter,APP_ORIGIN:"https://properties.domislink.com",MARKETPLACE_RELEASE_MODE:"public-browse"});return {status:r.status,headers:r.headers,data:await r.json()}};
 return {db,req};
}
async function run(fn){const {db,req}=fixture();try{await fn(req)}finally{db.close()}}
const ids=r=>r.data.items.map(x=>x.id);
test("search and filters are server-side and exclude hidden/expired/draft data",()=>run(async r=>{
 assert.deepEqual(ids(await r("/api/listings?type=rent&q=apartment")),["b","a"]);
 assert.deepEqual(ids(await r("/api/listings?q=Ikeja&min_price=100&max_price=100")),["b","a"]);
 assert.deepEqual(ids(await r("/api/listings?min_price=0&max_price=0")),["d"]);
 assert.deepEqual(ids(await r("/api/listings?type=service&country=NG&city=ikeja")),["d"]);
 assert.deepEqual(ids(await r("/api/listings?type=service&country=GB&city=ikeja")),[]);
 assert.equal((await r("/api/listings?city=Ikeja")).status,400);
 assert.deepEqual(ids(await r("/api/listings?community=hidden")),[]);
 assert.deepEqual(ids(await r("/api/listings?q=100%25")),["a"]);
 assert.deepEqual(ids(await r("/api/listings?q=%25")),["a"]);
}));
test("price and recent keyset pagination have stable tie-breaking and no duplicates",()=>run(async r=>{
 for(const [sort,expected] of [["recent",["d","c","b","a"]],["price-asc",["d","a","b","c"]],["price-desc",["c","b","a","d"]]]){
  let cursor=null,seen=[];
  do{const query="?sort="+sort+"&limit=1"+(cursor?"&cursor="+encodeURIComponent(cursor):"");const response=await r("/api/listings"+query);assert.equal(response.status,200);seen.push(...ids(response));cursor=response.data.next_cursor;assert.ok(seen.length<=4)}while(cursor);
  assert.deepEqual(seen,expected)
 }
}));
test("cursor cannot cross search, sort, community or price scope",()=>run(async r=>{
 const a=await r("/api/listings?limit=1&q=apartment");
 assert.ok(a.data.next_cursor);
 for(const query of ["q=office","q=apartment&sort=price-asc","q=apartment&min_price=100","q=apartment&community=lagos","q=apartment&country=NG&city=Ikeja"]){
  assert.equal((await r("/api/listings?"+query+"&cursor="+encodeURIComponent(a.data.next_cursor))).status,400)
 }
}));
test("untrusted search and numeric parameters fail safely",()=>run(async r=>{
 for(const q of ["limit=0","limit=51","min_price=-1","min_price=1.2","max_price=9007199254740992","min_price=300&max_price=100","sort=sql","type=rent&type=sale","community=../hidden","cursor=garbage","q="+"x".repeat(101)])assert.equal((await r("/api/listings?"+q)).status,400,q);
 assert.deepEqual(ids(await r("/api/listings?q="+encodeURIComponent("%' OR 1=1 --"))),[])
}));
test("listing detail exposes only published verified unexpired data, without owner identity",()=>run(async r=>{
 const a=await r("/api/listings/detail?id=a");assert.equal(a.status,200);assert.equal(a.data.listing.id,"a");assert.equal(a.data.listing.community_name,"Verified Lagos");assert.equal("owner_id" in a.data.listing,false);assert.equal(a.headers.get("cache-control"),"no-store");
 for(const id of ["hidden","expired","expirediso","badexpiry","draft","missing"])assert.equal((await r("/api/listings/detail?id="+id)).status,404);
 assert.equal((await r("/api/listings/detail?id=bad/id")).status,400);
 assert.equal((await r("/api/listings/detail?id=a&id=b")).status,400);
}));
test("shortlist stores validated unique IDs, bounded in size and toggles safely",()=>{
 assert.deepEqual(readSavedIds('["a","a","b","../x",5,{}]'),["a","b"]);
 assert.deepEqual(readSavedIds("malformed"),[]);assert.deepEqual(readSavedIds("{}"),[]);
 assert.deepEqual(toggleSavedId(["a","b"],"a"),["b"]);assert.deepEqual(toggleSavedId(["a"],"b"),["b","a"]);assert.deepEqual(toggleSavedId(["a"],"bad/id"),["a"]);
 assert.equal(readSavedIds(JSON.stringify(Array.from({length:80},(_,i)=>"id"+i))).length,50);
});
