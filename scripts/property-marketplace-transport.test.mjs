import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marketplaceResponse} from '../central-sdk/marketplace-transport.mjs';
const base='https://api-property.domislink.com',json=x=>Response.json(x);
test('same private binding is preferred and receives bounded request with no cookies',async()=>{
 let external=0;
 const result=await marketplaceResponse({binding:{fetch:req=>{
   assert.equal(new URL(req.url).origin,'https://properties.domislink.com');
   assert.equal(new URL(req.url).searchParams.get('q'),'Lagos');
   assert.equal(req.headers.get('cookie'),null);assert.equal(req.headers.get('authorization'),'Bearer fixture');
   assert.equal(req.redirect,'manual');return json({items:[]});
 }},path:'/api/listings',params:{q:'Lagos'},init:{headers:{cookie:'secret',authorization:'Bearer fixture'}},origin:'https://bad.example',fetcher:async()=>{external++;throw Error()}});
 assert.deepEqual(await result.json(),{items:[]});assert.equal(external,0);
});
test('fallback must be explicitly approved exact HTTPS DomisLink origin; never follows redirects',async()=>{
 let fetched=0;const fetcher=async(url,init)=>{fetched++;assert.equal(url.origin,base);assert.equal(init.redirect,'manual');return json({items:[]})};
 assert.deepEqual(await(await marketplaceResponse({origin:base,approvedOrigin:base,path:'/api/listings',fetcher})).json(),{items:[]});
 for(const [origin,approvedOrigin] of [[base,''],[base,'https://other.domislink.com'],['https://evil.example','https://evil.example'],[base+'/private',base+'/private'],['https://user@api-property.domislink.com','https://user@api-property.domislink.com'],[base+':8443',base+':8443'],[base+'.evil.example',base+'.evil.example'],['https://pay.domislink.com','https://pay.domislink.com'],['https://sso-staging.domislink.com','https://sso-staging.domislink.com']]){
  await assert.rejects(()=>marketplaceResponse({origin,approvedOrigin,path:'/api/me',init:{headers:{authorization:'Bearer fixture'}},fetcher}),/origin|binding/i);
 }
 assert.equal(fetched,1);
 await assert.rejects(()=>marketplaceResponse({origin:base,approvedOrigin:base,path:'/api/listings',fetcher:async()=>Response.redirect('https://other.domislink.com')}),/redirect/);
});
test('bounded service response rejects hanging binding, HTML, oversized and false JSON',async()=>{
 const request=opts=>marketplaceResponse({path:'/api/listings',timeoutMs:12,...opts});
 let signal;await assert.rejects(()=>request({binding:{fetch:req=>{signal=req.signal;return new Promise(()=>{})}}}),/deadline/);assert.equal(signal.aborted,true);
 await assert.rejects(()=>request({binding:{fetch:async()=>new Response('<html>')}}),/JSON/);
 await assert.rejects(()=>request({binding:{fetch:async()=>new Response('not-json',{headers:{'content-type':'application/json'}})}}),/unavailable/);
 await assert.rejects(()=>request({maxBytes:24,binding:{fetch:async()=>json({x:'a'.repeat(100)})}}),/large/);
 await assert.rejects(()=>request({path:'/api/payments/initialize',init:{method:'POST'},binding:{fetch:async()=>{throw Error('must not call')}}}),/path or method/);
 await assert.rejects(()=>request({init:{method:'POST'},binding:{fetch:async()=>{throw Error('must not call')}}}),/path or method/);
});
test('public photo is bounded PNG only; JSON error survives',async()=>{
 const req=fetch=>marketplaceResponse({path:'/api/property-workspace',params:{action:'media'},binding:{fetch}});
 assert.equal((await req(async()=>new Response(new Uint8Array([137,80,78,71]),{headers:{'content-type':'image/png'}}))).headers.get('content-type'),'image/png');
 assert.equal((await req(async()=>Response.json({error:'Not found'},{status:404}))).status,404);
 await assert.rejects(()=>req(async()=>new Response('<svg>',{headers:{'content-type':'image/svg+xml'}})),/photo/);
});
