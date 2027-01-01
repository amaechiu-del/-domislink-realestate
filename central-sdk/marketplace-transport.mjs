// Reuse the existing bounded central transport for Property's private API.
// Browser callers never receive an upstream URL or follow redirects.
import {centralResponse,boundCentralResponse} from './transport.mjs';
const methods=new Map([
 ['/api/listings',['GET']],['/api/listings/detail',['GET']],['/api/me',['GET']],
 ['/api/communities',['GET']],['/api/communities/detail',['GET']],
 ['/api/enquiries',['POST']],['/api/enquiries/mine',['GET']],
 ['/api/property-workspace',['GET','POST']],['/api/pricing/quote',['POST']]
]);
const restrictedHosts=/^(?:sso|onelink|pay|central-pay|sec|security|registry|verify|ads|studio|cities|communications|admin)(?:[-.]|$)/;
const frontOrigin='https://properties.domislink.com';
function fallbackOrigin(value,approved){
 if(typeof value!=='string'||typeof approved!=='string'||!value||!approved)throw Error('Marketplace API binding or approved origin required');
 const url=new URL(value), expected=new URL(approved);
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash||
    expected.origin!==url.origin||expected.href!==url.origin+'/'||![url.origin,url.origin+'/'].includes(value)||![url.origin,url.origin+'/'].includes(approved)||
    (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.domislink\.com$/.test(url.hostname)||restrictedHosts.test(url.hostname)))throw Error('Marketplace API origin invalid');
 return url.origin;
}
export async function marketplaceResponse({binding=null,origin='',approvedOrigin='',path,params={},init={},fetcher=fetch,timeoutMs=10000,maxBytes=1048576}){
 const method=(init.method||'GET').toUpperCase();
 if(!methods.get(path)?.includes(method))throw Error('Invalid marketplace path or method');
 const url=new URL(path,binding?frontOrigin:fallbackOrigin(origin,approvedOrigin));
 for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
 const headers=new Headers(init.headers);headers.set('accept',path==='/api/property-workspace'&&params.action==='media'?'image/png':'application/json');
 // Callers pass only explicit per-route headers; never forward browser cookies.
 headers.delete('cookie');headers.delete('proxy-authorization');
 const media=path==='/api/property-workspace'&&params.action==='media'&&method==='GET';
 const options={timeoutMs,maxBytes,requireJson:!media};
 const response=binding?await boundCentralResponse(binding,url,{...init,method,headers},options):
  await centralResponse(signal=>fetcher(url,{...init,method,headers,signal,redirect:'manual',cache:'no-store'}),options);
 if(media&&response.ok){
  if(response.headers.get('content-type')!=='image/png')throw Error('Invalid photo response');
 }else{
  if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))throw Error('Marketplace API unavailable');
  try{await response.clone().json()}catch{throw Error('Marketplace API unavailable')}
 }
 return response;
}
