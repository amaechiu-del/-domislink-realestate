import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {propertyWorkspace,decorateListings,validatePropertyPng,validateListing} from './property-workspace.js';
import worker from './worker.js';
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X5b8AAAAASUVORK5CYII=','base64'));
const template={author_role:'landlord',type:'rent',agency_id:null,title:'Two bedroom apartment',location_label:'Ikeja public area',community_slug:'ikeja',description:'Two bedrooms, inspection by appointment.',property_kind:'apartment',bedrooms:2,price:100000,visual_mode:'template',visual_style:'apartment',visual_approved:true};
function setup(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const f of ['./schema.sql','./migrations/0007_community_discovery_enquiries.sql','./migrations/0015_property_agency_presentation.sql'])db.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 db.exec("INSERT INTO communities(id,place_id,name,slug,verified) VALUES('a','p','Ikeja','ikeja',1),('b','q','Private','private',0)");
 const DB={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})}}}},async batch(statements){db.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}};
 const objects=new Map();const PROPERTY_MEDIA={async put(k,b,o){objects.set(k,{body:b,size:b.length,httpMetadata:o.httpMetadata})},async get(k){return objects.get(k)},async delete(k){objects.delete(k)}};
 const env={DB,PROPERTY_MEDIA,PROPERTY_WORKSPACE_ENABLED:'true',MARKETPLACE_RELEASE_MODE:'full'};
 const req=async(action,{subject='alice',data,params={}}={})=>{const r=await propertyWorkspace(new Request('https://properties.domislink.com/api/property-workspace?'+new URLSearchParams({action,...params}),{method:data?'POST':'GET',headers:{...(subject?{authorization:'Bearer '+subject}:{}),...(data?{'content-type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})}),env,async t=>({subject:t}));return {status:r.status,data:r.headers.get('content-type')==='image/png'?new Uint8Array(await r.arrayBuffer()):r.headers.get('content-type')?.includes('json')? await r.json():null}};
 return {env,db,objects,req};
}
test('four visual formats require approval, tenant and agency choices validated',()=>{for(const visual_mode of ['own','template','crafted','curated'])assert.doesNotThrow(()=>validateListing({...template,visual_mode}));assert.throws(()=>validateListing({...template,visual_approved:false}));assert.throws(()=>validateListing({...template,author_role:'tenant'}));assert.doesNotThrow(()=>validateListing({...template,author_role:'tenant',type:'tenant'}));assert.throws(()=>validateListing({...template,agency_id:'x'}))});
test('separate owned agencies, self-service requirements, public branding and listing visibility',async()=>{
 const {req,db,env}=setup();const agency=await req('create-agency',{data:{name:'Alice Realty',slug:'alice-realty',theme:'teal',brand_public:true}});assert.equal(agency.status,201);const id=agency.data.id;
 assert.equal((await req('create-agency',{subject:'bob',data:{name:'Bob Realty',slug:'alice-realty',theme:'navy',brand_public:true}})).status,409);
 assert.equal((await req('create-listing',{subject:'bob',data:{...template,author_role:'agency',agency_id:id}})).status,409);
 assert.equal((await req('create-listing',{data:{...template,community_slug:'private'}})).status,409);
 const tenant=await req('create-listing',{subject:'bob',data:{...template,author_role:'tenant',type:'tenant',visual_mode:'crafted'}});assert.equal(tenant.status,201);
 const l=await req('create-listing',{data:{...template,author_role:'agency',agency_id:id,visual_mode:'curated'}});assert.equal(l.status,201);assert.equal(db.prepare('SELECT COUNT(*) n FROM listings').get().n,2);
 assert.equal((await req('mine',{subject:'bob'})).data.agencies.length,0);assert.equal((await req('mine',{subject:'bob'})).data.listings.length,1);
 assert.equal((await req('agency-public',{subject:null,params:{slug:'alice-realty'}})).data.items.length,0);
 assert.equal((await req('presentation',{subject:null,params:{id:l.data.id}})).data.presentation,null);
 db.prepare("UPDATE listings SET status='published' WHERE id=?").run(l.data.id);
 const publicResult=await req('agency-public',{subject:null,params:{slug:'alice-realty'}});assert.equal(publicResult.data.items[0].id,l.data.id);assert.equal(publicResult.data.agency.name,'Alice Realty');assert.equal(publicResult.data.items[0].presentation.visual_mode,'curated');
 assert.equal((await decorateListings(env,[{id:l.data.id}],{detail:true}))[0].presentation.description,template.description);
 db.prepare("UPDATE listings SET expires_at='2000-01-01' WHERE id=?").run(l.data.id);assert.equal((await req('agency-public',{subject:null,params:{slug:'alice-realty'}})).data.items.length,0);
});
test('approved normalized image stored privately, no cross-account upload, only published listing photo served',async()=>{
 assert.equal(validatePropertyPng(png),true);assert.equal(validatePropertyPng(new Uint8Array([1,2,3])),false);
 const {req,db,objects}=setup();const l=await req('create-listing',{data:{...template,visual_mode:'own'}});const id=l.data.id,body={id,png:Buffer.from(png).toString('base64'),approved:true};
 assert.equal((await req('photo',{subject:'bob',data:body})).status,409);
 assert.equal((await req('photo',{data:{...body,approved:false}})).status,400);
 assert.equal((await req('photo',{data:body})).status,201);assert.equal(objects.size,1);assert.equal((await req('photo',{data:body})).status,409);
 assert.equal((await req('media',{subject:null,params:{id}})).status,404);
 db.prepare("UPDATE listings SET status='published' WHERE id=?").run(id);
 const p=await req('media',{subject:null,params:{id}});assert.equal(p.status,200);assert.deepEqual(p.data,png);
 assert.equal((await req('presentation',{subject:null,params:{id}})).data.presentation.photo,true);
 db.prepare("UPDATE listings SET status='removed' WHERE id=?").run(id);assert.equal((await req('media',{subject:null,params:{id}})).status,404);
});
test('feature flag and public mode protect workspace through actual Worker entry',async()=>{
 const {env}=setup();const req=new Request('https://properties.domislink.com/api/property-workspace?action=mine');
 assert.equal((await worker.fetch(req,{...env,PROPERTY_WORKSPACE_ENABLED:'false'})).status,404);
 assert.equal((await worker.fetch(req,{...env,MARKETPLACE_RELEASE_MODE:'public-browse'})).status,403);
 assert.equal((await worker.fetch(req,env)).status,401);
});
