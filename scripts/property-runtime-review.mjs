// Local-only Workerd runtime acceptance. Uses ephemeral D1 with fictional fixtures.
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
const dir=mkdtempSync(join(tmpdir(),"property-review-"));
let mf;
try{
 for(const [out,config] of [["front","wrangler.public-review.jsonc"],["api","wrangler.local-api-review.jsonc"]]){
  const result=spawnSync(process.execPath,["node_modules/wrangler/bin/wrangler.js","deploy","--dry-run","--config",config,"--outdir",join(dir,out)],{stdio:"inherit"});
  assert.equal(result.status,0,"Dry-run failed");
 }
 const vars={MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_ENQUIRIES_ENABLED:"false",APP_ORIGIN:"https://properties.domislink.com",ONELINK_ISSUER:"https://sso.domislink.com"};
 mf=new Miniflare(convertV4MiniflareOptions({host:"127.0.0.1",port:0,workers:[
 {name:"frontend",modules:true,script:readFileSync(join(dir,"front","worker.js"),"utf8"),compatibilityDate:"2026-12-01",compatibilityFlags:["nodejs_compat"],bindings:vars,serviceBindings:{MARKETPLACE_API:"api",ASSETS:async()=>new Response(null,{status:404})}},
 {name:"api",modules:true,script:readFileSync(join(dir,"api","worker.js"),"utf8"),compatibilityDate:"2026-12-01",bindings:vars,d1Databases:{DB:"property-local-fixture-only"}}
 ]}));
 const db=await mf.getD1Database("DB","api");
 for(const filename of ["cloudflare/schema.sql","cloudflare/migrations/0007_community_discovery_enquiries.sql"]){
  const sql=readFileSync(filename,"utf8").replace(/^--.*$/gm,"");
  for(const line of sql.split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(line).run();
 }
 await db.prepare("INSERT INTO communities(id,place_id,name,slug,verified) VALUES('verified','fixture1','Synthetic community','verified',1),('hidden','fixture2','Hidden community','hidden',0)").run();
 await db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status) VALUES('visible','private-owner','verified','Synthetic listing','Test area',100,'rent','published'),('hidden','private-owner','hidden','Hidden listing','Test area',100,'rent','published')").run();
 const request=(path,init)=>mf.dispatchFetch("https://properties.domislink.com"+path,{redirect:"manual",...init});
 const root=await request("/");assert.ok([301,302,307,308].includes(root.status));assert.ok(root.headers.get("location")?.includes("/onelink"));
 const home=await request("/onelink");assert.equal(home.status,200);const html=await home.text();assert.match(html,/Find your next place/);assert.match(html,/manifest.webmanifest/);
 assert.equal(JSON.parse(readFileSync(".open-next/assets/manifest.webmanifest","utf8")).display,"standalone");
 for(const file of ["property-192.png","property-512.png","property-offline.html","property-sw.js"])assert.ok(readFileSync(".open-next/assets/"+file).length>0);
 const direct=await (await mf.getWorker("api")).fetch("https://properties.domislink.com/api/listings");assert.equal(direct.status,200,await direct.clone().text());
 const list=await request("/api/onelink/public-listings");assert.equal(list.status,200,await list.clone().text());const data=await list.json();assert.deepEqual(data.items.map(x=>x.id),["visible"]);assert.equal("owner_id" in data.items[0],false);
 const hidden=await request("/api/onelink/public-listings?community=hidden");assert.deepEqual((await hidden.json()).items,[]);
 const communities=await request("/api/onelink/communities");assert.equal(communities.status,200);assert.deepEqual((await communities.json()).items.map(x=>x.slug),["verified"]);
 const enquiry=await request("/api/onelink/enquiries");assert.equal(enquiry.status,503);
 const posted=await request("/api/onelink/enquiries",{method:"POST",headers:{origin:vars.APP_ORIGIN}});assert.ok([403,503].includes(posted.status));
 const payment=await request("/api/onelink/payments/initialize",{method:"POST",headers:{origin:vars.APP_ORIGIN}});assert.equal(payment.status,403);
 const login=await request("/api/onelink/login");assert.equal(login.status,503);
 console.log("PASS: compiled Cloudflare frontend → private API Worker → isolated real D1; 9 route checks plus PWA asset checks.");
}finally{await mf?.dispose();rmSync(dir,{recursive:true,force:true})}
