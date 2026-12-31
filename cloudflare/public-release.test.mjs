import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import worker from "./worker.js";
const get=(path,method="GET")=>new Request("https://properties.domislink.com"+path,{method});
const env={APP_ORIGIN:"https://properties.domislink.com",MARKETPLACE_RELEASE_MODE:"public-browse"};
test("public release blocks payment, admin, listing writes and Meta routes before any binding or provider call",async()=>{
 for(const [path,method] of [["/api/payments/initialize","POST"],["/api/payments/webhook","POST"],["/api/payments/verify","POST"],["/api/listings/drafts","POST"],["/api/listings/renew","POST"],["/api/agents/inbox","GET"],["/api/whatsapp/webhook","POST"],["/api/voice/jobs/drain","POST"],["/api/enquiries","POST"],["/api/enquiries/mine","GET"]]){
  assert.equal((await worker.fetch(get(path,method),env)).status,403,path);
 }
 assert.equal((await worker.fetch(get("/api/payments/initialize","POST"),{})).status,403);
 assert.equal((await worker.fetch(get("/api/payments/initialize","POST"),{...env,MARKETPLACE_RELEASE_MODE:"unexpected"})).status,403);
});
test("enquiries still require authenticated identity when enabled",async()=>{
 assert.equal((await worker.fetch(get("/api/enquiries","POST"),{...env,MARKETPLACE_ENQUIRIES_ENABLED:"true"})).status,401)
});
test("public readiness fails when D1 is missing, not when ancillary payment features are inactive",async()=>{
 assert.equal((await worker.fetch(get("/api/public-ready"),env)).status,503)
});
test("real SQLite public browsing excludes draft and expired listings, unverified communities, and private owner data",async()=>{
 const db=new DatabaseSync(":memory:");
 try{
  db.exec(readFileSync("cloudflare/schema.sql","utf8"));
  db.exec(readFileSync("cloudflare/migrations/0007_community_discovery_enquiries.sql","utf8"));
  db.prepare("INSERT INTO communities(id,place_id,name,slug,verified) VALUES(?,?,?,?,?)").run("c","p","Verified","verified",1);
  db.prepare("INSERT INTO communities(id,place_id,name,slug,verified) VALUES(?,?,?,?,?)").run("u","q","Unverified","unverified",0);
  const insert=db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status,expires_at) VALUES(?,?,?,?,?,100,'rent',?,?)");
  for(const [id,c,status,expiry] of [["ok","c","published",null],["hidden","u","published",null],["draft","c","draft",null],["expired","c","published","2000-01-01"]])insert.run(id,"private-owner",c,id,"Lagos",status,expiry);
  const adapter={prepare(sql){const stmt=db.prepare(sql);return {all:async()=>({results:stmt.all()}),bind(...args){return {all:async()=>({results:stmt.all(...args)})}}}}};
  const e={...env,DB:adapter};
  assert.equal((await worker.fetch(get("/api/public-ready"),e)).status,200);
  const result=await(await worker.fetch(get("/api/listings"),e)).json();
  assert.deepEqual(result.items.map(x=>x.id),["ok"]);
  assert.equal("owner_id" in result.items[0],false);
  assert.deepEqual((await(await worker.fetch(get("/api/listings?community=unverified"),e)).json()).items,[]);
 }finally{db.close()}
});
test("scheduled voice jobs are not started in public mode",async()=>{
 await worker.scheduled({},env,{waitUntil(){throw Error("unexpected job")}})
});
