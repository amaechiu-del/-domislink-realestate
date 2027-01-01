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
 let adMode="valid";const adPlacement="11111111-1111-4111-8111-111111111111",adKey="dlpub_"+"a".repeat(64);
 const adFixture=async request=>{const u=new URL(request.url);assert.equal(u.origin,"https://ads.domislink.com");assert.equal(u.pathname,"/api/publisher/serve");assert.equal(u.searchParams.get("placement"),adPlacement);assert.equal(request.headers.get("x-publisher-key"),adKey);return Response.json({placement:{id:adMode==="wrong-placement"?"22222222-2222-4222-8222-222222222222":adPlacement},ad:{title:"Fictional Digital City advertisement",destination_url:adMode==="private"?"https://properties.domislink.com/%61dmin":"https://cities.domislink.com/"}})};
 const vars={MARKETPLACE_RELEASE_MODE:"public-browse",MARKETPLACE_ENQUIRIES_ENABLED:"false",APP_ORIGIN:"https://properties.domislink.com",ONELINK_ISSUER:"https://sso.domislink.com",PROPERTY_CITY_DISCOVERY_ENABLED:"true"};
 mf=new Miniflare(convertV4MiniflareOptions({host:"127.0.0.1",port:0,workers:[
 {name:"frontend",modules:true,script:readFileSync(join(dir,"front","worker.js"),"utf8"),compatibilityDate:"2026-12-01",compatibilityFlags:["nodejs_compat"],bindings:vars,serviceBindings:{MARKETPLACE_API:"api",ASSETS:async()=>new Response(null,{status:404}),CITY:async request=>{const u=new URL(request.url);assert.equal(request.headers.get("authorization"),null);
 if(u.pathname==="/api/business-discover"){assert.equal(u.searchParams.get("country"),"NG");return Response.json({items:[{path:"/ng/lagos/lagos/remote/fixture",name:"Fictional Registered Repairs",industry:"Repairs",owner:"PRIVATE"}],next:null})}
 if(u.pathname==="/api/address-resolve"){if(u.searchParams.get("path")!=="/ng/lagos/lagos/remote/fixture")return Response.json({error:"Not found"},{status:404});return Response.json({path:"/ng/lagos/lagos/remote/fixture",name:"Fictional Registered Repairs",industry:"Repairs",mode:"virtual",card:{features:["voiceCall"],contact:{phone:"+2348000000000"}},owner:"PRIVATE"})}
 assert.equal(u.pathname,"/api/discover");assert.equal(u.searchParams.get("country"),"NG");assert.equal(u.searchParams.get("city"),"Lagos");return Response.json({items:[{id:"33333333-3333-4333-8333-333333333333",name:"Fictional Digital Community",type:"Residential",countryCode:"NG",cityName:"Lagos",owner:"PRIVATE"}]})}}},
 {name:"front-ad",modules:true,script:readFileSync(join(dir,"front","worker.js"),"utf8"),compatibilityDate:"2026-12-01",compatibilityFlags:["nodejs_compat"],bindings:{...vars,PROPERTY_ADSTUDIO_ENABLED:"true",ADSTUDIO_BASE_URL:"https://ads.domislink.com",PROPERTY_ADSTUDIO_ENV:"production",ADSTUDIO_HOME_PLACEMENT_ID:adPlacement,ADSTUDIO_PUBLISHER_KEY:adKey},serviceBindings:{MARKETPLACE_API:"api",ASSETS:async()=>new Response(null,{status:404}),ADSTUDIO:adFixture}},
 {name:"api",modules:true,script:readFileSync(join(dir,"api","worker-entry.js"),"utf8"),compatibilityDate:"2026-12-01",bindings:vars,d1Databases:{DB:"property-local-fixture-only"}}
 ]}));
 const db=await mf.getD1Database("DB","api");
 for(const filename of ["cloudflare/schema.sql","cloudflare/migrations/0007_community_discovery_enquiries.sql"]){
  const sql=readFileSync(filename,"utf8").replace(/^--.*$/gm,"");
  for(const line of sql.split(";").map(s=>s.trim()).filter(Boolean))await db.prepare(line).run();
 }
 await db.prepare("INSERT INTO communities(id,place_id,name,slug,verified) VALUES('verified','fixture1','Synthetic community','verified',1),('hidden','fixture2','Hidden community','hidden',0)").run();
 await db.prepare("UPDATE communities SET country_code='NG',city_name='Lagos' WHERE id='verified'").run();
 await db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status) VALUES('visible','private-owner','verified','Synthetic listing','Test area',100,'rent','published'),('second','private-owner','verified','Synthetic office','Test area',300,'sale','published'),('hidden','private-owner','hidden','Hidden listing','Test area',100,'rent','published')").run();
 const request=(path,init)=>mf.dispatchFetch("https://properties.domislink.com"+path,{redirect:"manual",...init});
 const root=await request("/");assert.ok([301,302,307,308].includes(root.status));assert.ok(root.headers.get("location")?.includes("/onelink"));
 const home=await request("/onelink");assert.equal(home.status,200);const html=await home.text();assert.match(html,/Find your next place/);assert.match(html,/manifest.webmanifest/);
 assert.equal(JSON.parse(readFileSync(".open-next/assets/manifest.webmanifest","utf8")).display,"standalone");
 for(const file of ["property-192.png","property-512.png","property-offline.html","property-sw.js"])assert.ok(readFileSync(".open-next/assets/"+file).length>0);
 const apiWorker=await mf.getWorker("api");const ready=await apiWorker.fetch("https://properties.domislink.com/api/public-ready");assert.equal(ready.status,200);assert.equal((await ready.json()).ready,true);
 const direct=await apiWorker.fetch("https://properties.domislink.com/api/listings");assert.equal(direct.status,200,await direct.clone().text());
 const list=await request("/api/onelink/public-listings");assert.equal(list.status,200,await list.clone().text());const data=await list.json();assert.deepEqual(data.items.map(x=>x.id),["visible","second"]);assert.equal("owner_id" in data.items[0],false);
 const hidden=await request("/api/onelink/public-listings?community=hidden");assert.deepEqual((await hidden.json()).items,[]);
 const search=await request("/api/onelink/public-listings?q=office&type=sale&min_price=300&max_price=300");assert.equal(search.status,200);assert.deepEqual((await search.json()).items.map(x=>x.id),["second"]);
 const first=await (await request("/api/onelink/public-listings?sort=price-asc&limit=1")).json();assert.deepEqual(first.items.map(x=>x.id),["visible"]);assert.ok(first.next_cursor);
 const second=await (await request("/api/onelink/public-listings?sort=price-asc&limit=1&cursor="+encodeURIComponent(first.next_cursor))).json();assert.deepEqual(second.items.map(x=>x.id),["second"]);assert.equal(second.next_cursor,null);
 assert.equal((await request("/api/onelink/public-listings?q=other&sort=price-asc&cursor="+encodeURIComponent(first.next_cursor))).status,400);
 const detail=await request("/api/onelink/listing-detail?id=visible");assert.equal(detail.status,200);assert.equal((await detail.json()).listing.title,"Synthetic listing");
 assert.equal((await request("/api/onelink/listing-detail?id=hidden")).status,404);
 assert.equal((await request("/onelink/listing/visible")).status,200);
 const saved=await request("/onelink/saved");assert.equal(saved.status,200);assert.match(await saved.text(),/Saved properties/);
 const city=await request("/api/onelink/city-discovery?slug=verified");assert.equal(city.status,200,await city.clone().text());assert.deepEqual((await city.json()).items,[{id:"33333333-3333-4333-8333-333333333333",name:"Fictional Digital Community",type:"Residential"}]);
 assert.equal((await request("/api/onelink/city-discovery?slug=hidden")).status,404);
 assert.equal((await request("/api/onelink/city-discovery?slug=verified&city=other")).status,400);
 const communities=await request("/api/onelink/communities");assert.equal(communities.status,200);assert.deepEqual((await communities.json()).items.map(x=>x.slug),["verified"]);
 const enquiry=await request("/api/onelink/enquiries");assert.equal(enquiry.status,503);
 const posted=await request("/api/onelink/enquiries",{method:"POST",headers:{origin:vars.APP_ORIGIN}});assert.ok([403,503].includes(posted.status));
 const pricingPage=await request("/onelink/pricing");assert.equal(pricingPage.status,200);assert.match(await pricingPage.text(),/provisional estimates/);
 const quoteBody=JSON.stringify({type:"service",days:90,featured:true});
 const estimate=await request("/api/onelink/pricing",{method:"POST",headers:{origin:vars.APP_ORIGIN,"content-type":"application/json"},body:quoteBody});
 assert.equal(estimate.status,200,await estimate.clone().text());assert.deepEqual(await estimate.json(),{quote:{currency:"NGN",type:"service",days:90,featured:true,base_kobo:600000,boost_kobo:120000,total_kobo:720000},status:"estimate_only",checkout_enabled:false,provisional:true});
 assert.match(estimate.headers.get("cache-control")||"",/no-store/);
 assert.equal((await request("/api/onelink/pricing",{method:"POST",headers:{origin:"https://foreign.example","content-type":"application/json"},body:quoteBody})).status,403);
 assert.equal((await request("/api/onelink/pricing",{method:"POST",headers:{origin:vars.APP_ORIGIN,"content-type":"application/json"},body:JSON.stringify({type:"service",days:1})})).status,400);
 console.log("PASS: compiled public fee estimate uses private API binding, exact origin, no charges or publication.");
 const payment=await request("/api/onelink/payments/initialize",{method:"POST",headers:{origin:vars.APP_ORIGIN}});assert.equal(payment.status,403);
 const login=await request("/api/onelink/login");assert.equal(login.status,503);
 const directory=await request("/api/onelink/business-directory?q=Fixture&country=NG");assert.deepEqual((await directory.json()).items,[{path:"/ng/lagos/lagos/remote/fixture",name:"Fictional Registered Repairs",industry:"Repairs",verified:false}]);
 const card=await request("/api/onelink/business-card?path=%2Fng%2Flagos%2Flagos%2Fremote%2Ffixture");assert.equal(card.status,200);assert.equal((await card.json()).card.contact.phone,"+2348000000000");
 assert.equal((await request("/api/onelink/business-card?path=%2Fng%2Flagos%2Flagos%2Fremote%2Fmissing")).status,404);
 await db.prepare("INSERT INTO communities(id,place_id,name,slug,verified,country_code,city_name,latitude,longitude) VALUES('near-a','near-a','Fixture near centre','near-a',1,'NG','Lagos',6.5,3.4),('near-b','near-b','Fixture farther centre','near-b',1,'NG','Lagos',6.5,3.5),('near-c','near-c','Fixture unlocated','near-c',1,'NG','Lagos',NULL,NULL)").run();
 await db.prepare("INSERT INTO listings(id,owner_id,community_id,title,location_label,price,type,status) VALUES('svc-a','private-owner','near-a','Fixture Repairs','Fixture area',4000,'service','published'),('svc-b','private-owner','near-b','Fixture Cleaning','Fixture area',1000,'service','published'),('svc-c','private-owner','near-c','Fixture Unlocated','Fixture area',2000,'service','published'),('svc-hidden','private-owner','hidden','Fixture Hidden Service','Fixture area',1,'service','published')").run();
 const centres=await request("/api/onelink/communities?q=Fixture%20near%20centre");assert.equal(centres.status,200);assert.equal((await centres.json()).items[0].slug,"near-a");
 const near=await request("/api/onelink/public-listings?type=service&country=NG&city=lagos");assert.equal(near.status,200);const nearData=await near.json();assert.equal(nearData.items.length,3);assert.ok(nearData.items.every(x=>x.type==="service"&&x.country_code==="NG"&&x.city_name==="Lagos"));assert.ok(!nearData.items.some(x=>x.id==="svc-hidden"));
 if(process.env.PROPERTY_BROWSER_REVIEW==="true"){const {browserReview}=await import("./property-browser-review.mjs");await browserReview(request)}
 for(const path of ["/login","/register"]){const entry=await request(path);assert.ok([301,302,307,308].includes(entry.status));assert.equal(new URL(entry.headers.get("location")).origin,"https://sso.domislink.com")}
 const nullAd=await request("/api/onelink/advertisement");assert.deepEqual(await nullAd.json(),{ad:null});
 const adFrontend=await mf.getWorker("front-ad");const adUrl="https://properties.domislink.com/api/onelink/advertisement";
 const validAd=await adFrontend.fetch(adUrl);assert.deepEqual(await validAd.json(),{ad:{title:"Fictional Digital City advertisement",destination:"https://cities.domislink.com/"}});assert.match(validAd.headers.get("cache-control")||"",/no-store/);
 for(const mode of ["wrong-placement","private"]){adMode=mode;assert.deepEqual(await(await adFrontend.fetch(adUrl)).json(),{ad:null})}
 console.log("PASS: approved publisher fixture through actual compiled AdStudio route; wrong placement and encoded private destination rejected.");

 const session=await request("/api/onelink/session");assert.deepEqual(await session.json(),{enabled:false,authenticated:false});
 const {ssoRuntimeReview}=await import("./property-sso-runtime-review.mjs");await ssoRuntimeReview(dir);
 const {centralRuntimeReview}=await import("./property-central-runtime-review.mjs");await centralRuntimeReview(dir);
 console.log("PASS: compiled Cloudflare frontend → private API Worker → isolated real D1; existing route and PWA asset checks, plus 4 provisional estimate checks.");
}finally{await mf?.dispose();rmSync(dir,{recursive:true,force:true})}
