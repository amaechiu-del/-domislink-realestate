/**
 * DomisLink AdStudio server-side publisher client.
 * Cloudflare Workers / TypeScript. NEVER import into browser code.
 * No dependencies. All requests fail closed.
 */
export interface PublisherClientConfig {
  baseUrl: string;
  publisherKey: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}
export interface Placement {
  id: string;
  name: string;
  slug: string;
  format: 'banner'|'native'|'sidebar'|'interstitial';
}
export interface PublisherPlacements {
  publisher: {id:string;name:string};
  items: Placement[];
}
export interface ServedAd {
  placement: {id:string;format:string};
  ad: null | {id:string;title:string;destination_url:string;creative_url:string|null};
}
export class AdStudioPublisherError extends Error {
  constructor(public readonly status:number, public readonly code:string) {
    super('AdStudio publisher request failed: '+code);
    this.name='AdStudioPublisherError';
  }
}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY=/^dlpub_[a-f0-9]{64}$/;
export class AdStudioPublisherClient {
  private readonly base:string;
  private readonly key:string;
  private readonly fetcher:typeof fetch;
  private readonly timeout:number;
  constructor(config:PublisherClientConfig){
    const url=new URL(config.baseUrl);
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||
       (url.hostname!=='domislink.com'&&!url.hostname.endsWith('.domislink.com')&&!url.hostname.endsWith('.workers.dev'))){
      throw new Error('Invalid AdStudio service origin');
    }
    if(!KEY.test(config.publisherKey))throw new Error('Invalid publisher key format');
    this.base=url.origin;
    this.key=config.publisherKey;
    this.fetcher=config.fetcher||fetch;
    this.timeout=Math.min(15000,Math.max(1000,config.timeoutMs||5000));
  }
  private async get<T>(path:string):Promise<T>{
    let response:Response;
    try{
      response=await this.fetcher(this.base+path,{
        method:'GET',headers:{'x-publisher-key':this.key,'accept':'application/json'},
        redirect:'error',signal:AbortSignal.timeout(this.timeout)
      });
    }catch{throw new AdStudioPublisherError(0,'network_unavailable');}
    if(!response.ok){
      // Avoid reflecting response bodies that could include untrusted content.
      throw new AdStudioPublisherError(response.status,response.status===401?'unauthorized':response.status===404?'not_found':'upstream_error');
    }
    const body=await response.json().catch(()=>null);
    if(!body||typeof body!=='object')throw new AdStudioPublisherError(502,'invalid_response');
    return body as T;
  }
  listPlacements():Promise<PublisherPlacements>{
    return this.get('/api/publisher/placements');
  }
  serve(placementId:string):Promise<ServedAd>{
    if(!UUID.test(placementId))throw new Error('Invalid placement UUID');
    return this.get('/api/publisher/serve?placement='+encodeURIComponent(placementId));
  }
}
