"use client";
import {useEffect,useRef,useState} from "react";
import {Listing,money,listingPath} from "../../../lib/listing-ui";
import {validPoint,serviceQuery,rankServices,directionsToCommunity} from "../../../lib/near-me.mjs";
import "../property-market.css";
import BusinessDirectory from "../BusinessDirectory";
type Community={slug:string;name:string;city_name?:string;country_code?:string;latitude:number|null;longitude:number|null};
type Service=Listing&{distanceKm:number|null;country_code?:string;city_name?:string};
type Origin={lat:number;lon:number;label:string};
export default function NearMe(){
 const [q,setQ]=useState(""),[country,setCountry]=useState("NG"),[city,setCity]=useState(""),[communityQuery,setCommunityQuery]=useState(""),[communities,setCommunities]=useState<Community[]>([]),[community,setCommunity]=useState<Community|null>(null),[scopeCommunity,setScopeCommunity]=useState(false);
 const [origin,setOrigin]=useState<Origin|null>(null),[geoNotice,setGeoNotice]=useState(""),[radius,setRadius]=useState("25"),[sort,setSort]=useState("distance"),[rows,setRows]=useState<Listing[]>([]),[selected,setSelected]=useState<string[]>([]),[businessName,setBusinessName]=useState(""),[loading,setLoading]=useState(false),[searched,setSearched]=useState(false),[truncated,setTruncated]=useState(false),[error,setError]=useState("");
 const current=useRef<AbortController|null>(null),geoGeneration=useRef(0);
 useEffect(()=>()=>{current.current?.abort();geoGeneration.current++},[]);
 useEffect(()=>{const slug=new URLSearchParams(window.location.search).get("community");if(!slug||!/^[a-z0-9-]{2,100}$/.test(slug))return;const c=new AbortController();fetch("/api/onelink/community-detail?slug="+encodeURIComponent(slug),{signal:c.signal,cache:"no-store"}).then(async r=>r.ok?(await r.json()).community:null).then(x=>{if(c.signal.aborted||x?.slug!==slug)return;setCommunity(x);setCountry(x.country_code||"");setCity(x.city_name||"");if(validPoint(x.latitude,x.longitude))setOrigin({lat:x.latitude,lon:x.longitude,label:x.name+" centre"})}).catch(()=>{});return()=>c.abort()},[]);
 useEffect(()=>{
  const c=new AbortController();const t=setTimeout(async()=>{try{const r=await fetch("/api/onelink/communities?q="+encodeURIComponent(communityQuery.slice(0,60)),{cache:"no-store",signal:c.signal});const data=await r.json();if(!c.signal.aborted)setCommunities(r.ok&&Array.isArray(data.items)?data.items:[])}catch{if(!c.signal.aborted)setCommunities([])}},250);return()=>{clearTimeout(t);c.abort()}
 },[communityQuery]);
 function useDevice(){
  const gen=++geoGeneration.current;setGeoNotice("Requesting your location…");
  if(!navigator.geolocation){setGeoNotice("Location is unavailable; choose a verified community instead.");return}
  navigator.geolocation.getCurrentPosition(p=>{if(gen!==geoGeneration.current)return;const {latitude:lat,longitude:lon}=p.coords;if(!validPoint(lat,lon)){setGeoNotice("Location unavailable.");return}setSelected([]);setOrigin({lat,lon,label:"Your device location"});setGeoNotice("Location is kept on this page only.");},()=>{if(gen===geoGeneration.current)setGeoNotice("Location was not provided. Choose a community or sort by advertised charge.")},{enableHighAccuracy:false,timeout:12000,maximumAge:60000})
 }
 function useCommunity(){if(!community||!validPoint(community.latitude,community.longitude))return;geoGeneration.current++;setSelected([]);setOrigin({lat:community.latitude!,lon:community.longitude!,label:community.name+" centre"});setGeoNotice("Distances start from the selected community centre.")}
 function clearOrigin(){geoGeneration.current++;setSelected([]);setOrigin(null);setGeoNotice("Location cleared.");setRadius("25")}
 async function search(e:React.FormEvent){e.preventDefault();current.current?.abort();const c=new AbortController();current.current=c;setError("");setRows([]);setSelected([]);setLoading(true);setSearched(true);setTruncated(false);
  try{
   let cursor:string|null=null;const seen=new Set<string>();const target:Listing[]=[];
   for(let i=0;i<4;i++){
    const params=serviceQuery({q,country,city,community:scopeCommunity?community?.slug||"":""},cursor);
    const r=await fetch("/api/onelink/public-listings?"+params,{signal:c.signal,cache:"no-store"});const data=await r.json();
    if(!r.ok||!Array.isArray(data.items))throw Error("Service search unavailable. Check your location filters and retry.");
    target.push(...data.items);
    cursor=typeof data.next_cursor==="string"?data.next_cursor:null;if(!cursor)break;if(seen.has(cursor))throw Error("Service directory returned an invalid page");seen.add(cursor)
   }
   if(!c.signal.aborted){setRows(target);setTruncated(Boolean(cursor))}
  }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:"Service search unavailable.")}finally{if(!c.signal.aborted)setLoading(false)}
 }
 const ranked=rankServices(rows,origin,{radius:radius==="any"?null:Number(radius),sort}),results=ranked.rows as Service[];
 const chosen=results.filter(r=>selected.includes(r.id));
 const distance=(x:Service)=>x.distanceKm===null?"Distance unavailable":x.distanceKm.toFixed(1)+" km to community centre";
 return <main className="property-shell"><header className="property-header"><strong>DomisLink NearMe</strong><nav className="property-nav"><a href="/onelink">Property</a><a href="https://cities.domislink.com/">Digital City</a></nav></header>
 <section className="property-hero"><div className="property-hero-inner"><p className="property-eyebrow">CITY · COMMUNITY · SERVICES</p><h1>Find a service near you</h1><p>Choose a city or verified community, find published service listings and compare advertised charges.</p></div></section>
 <section className="property-content">
 <form className="property-filter" onSubmit={search}>
 <label className="property-field">Service or provider search<input value={q} maxLength={100} onChange={e=>setQ(e.target.value)} placeholder="Electrician, cleaning, repairs…"/></label>
 <div className="property-filter-grid">
 <label className="property-field">Country code<input value={country} maxLength={2} onChange={e=>{setCountry(e.target.value.toUpperCase());setCommunity(null);setScopeCommunity(false)}} placeholder="NG"/></label>
 <label className="property-field">City name<input value={city} maxLength={100} onChange={e=>{setCity(e.target.value);setCommunity(null);setScopeCommunity(false)}} placeholder="Lagos"/></label>
 <label className="property-field">Find a verified community<input value={communityQuery} maxLength={60} onChange={e=>setCommunityQuery(e.target.value)} placeholder="Search by community name"/></label>
 <label className="property-field">Community<select aria-label="Community" value={community?.slug||""} onChange={e=>{const c=communities.find(x=>x.slug===e.target.value)||null;setCommunity(c);setScopeCommunity(false);if(c){setCountry(c.country_code||"");setCity(c.city_name||"")}}}><option value="">Any community</option>{community&&!communities.some(x=>x.slug===community.slug)&&<option value={community.slug}>{community.name}</option>}{communities.map(c=><option value={c.slug} key={c.slug}>{c.name}{c.city_name?" · "+c.city_name:""}</option>)}</select></label>
 </div>
 {community&&<label style={{display:"flex",gap:8,minHeight:44,alignItems:"center"}}><input type="checkbox" checked={scopeCommunity} onChange={e=>setScopeCommunity(e.target.checked)}/>Only search this exact community (otherwise include the selected city)</label>}
 <div className="property-actions"><button className="property-primary" disabled={loading}>{loading?"Searching…":"Find services"}</button><button type="button" className="property-secondary" onClick={useDevice}>Use my location</button>{community&&validPoint(community.latitude,community.longitude)&&<button type="button" className="property-secondary" onClick={useCommunity}>Use community centre</button>}{origin&&<button type="button" className="property-secondary" onClick={clearOrigin}>Clear location</button>}</div>
 <p className="property-note">Optional location is never sent to DomisLink or saved. Distances are approximate straight-line distances to public community centres, not individual provider addresses or driving distances.</p>
 {geoNotice&&<p role="status">{geoNotice}</p>}{origin&&<p>Distance from: <strong>{origin.label}</strong></p>}
 <div className="property-filter-grid"><label className="property-field">Search radius<select disabled={!origin} value={radius} onChange={e=>{setRadius(e.target.value);setSelected([])}}><option value="5">5 km</option><option value="10">10 km</option><option value="25">25 km</option><option value="50">50 km</option><option value="100">100 km</option><option value="any">Any distance including unknown</option></select></label><label className="property-field">Sort services<select value={sort} onChange={e=>setSort(e.target.value)}><option value="distance">Nearest first (when location is known)</option><option value="price">Lowest advertised charge</option></select></label></div>
 </form>
 {error&&<p className="property-error" role="alert">{error}</p>}{searched&&!loading&&!error&&<>
 <h2>{results.length} service listings</h2>{truncated&&<p className="property-note">Search is limited to the first 200 published matches. Narrow your city, community or service to see more relevant results.</p>}
 {origin&&(ranked.unlocated>0||ranked.outside>0)&&<p className="property-note">{ranked.outside} outside selected radius; {ranked.unlocated} without mapped community coordinates. Choose any distance to review unlocated listings.</p>}
 <p className="property-note">Compare up to three advertised charges. Confirm the service scope, travel charges and final price with the provider before committing.</p>
 {chosen.length>1&&<div role="region" aria-label="Service charge comparison" style={{overflowX:"auto",background:"white",borderRadius:16,padding:12}}><table><caption>Compare selected services</caption><thead><tr><th>Service</th><th>Advertised charge</th><th>Distance estimate</th></tr></thead><tbody>{chosen.map(r=><tr key={r.id}><td>{r.title}</td><td>{money(r.price)}</td><td>{distance(r)}</td></tr>)}</tbody></table></div>}
 {results.length===0?<div className="property-empty">No matching published services are available in the selected filters.</div>:<div className="property-cards">{results.map(r=>{const route=directionsToCommunity(r.latitude,r.longitude);return <article className="property-card" key={r.id}><span className="property-type type-service">Service listing</span><a className="property-card-title" href={listingPath(r.id)}>{r.title}</a><span>{r.community_name||r.community_slug}{r.city_name?" · "+r.city_name:""}</span><strong className="property-price">{money(r.price)}</strong><p>Advertised charge · {distance(r)}</p><label style={{display:"flex",gap:8,minHeight:44,alignItems:"center"}}><input type="checkbox" checked={selected.includes(r.id)} disabled={!selected.includes(r.id)&&chosen.length>=3} onChange={e=>setSelected(v=>e.target.checked?[...v,r.id].slice(0,3):v.filter(x=>x!==r.id))}/>Compare {r.title}</label><a className="property-primary" href={listingPath(r.id)}>View service</a><a className="property-secondary" href="#registered-businesses" onClick={()=>setBusinessName(r.title)}>Find registered business card</a>{route&&<a className="property-secondary" href={route} target="_blank" rel="noopener noreferrer">Drive to community centre</a>}</article>})}</div>}
 </>}
 <BusinessDirectory country={country} suggestedName={businessName}/>
 </section></main>
}
