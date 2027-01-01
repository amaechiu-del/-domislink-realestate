"use client";
import {useEffect,useRef,useState} from "react";
import ListingCard from "./ListingCard";
import {CentralAccount,CentralAdvertisement} from "./CentralEcosystem";
import {Listing,publicOnly,enquiriesEnabled} from "../../lib/listing-ui";
import {useSavedListings} from "../../lib/use-saved-listings";
import {usePropertySearches,PropertyFilters as Filters} from "../../lib/use-property-searches";
import {DEFAULT_FILTERS,normalizeFilters,filtersFromQuery,filtersQuery,searchLabel,searchUrl} from "../../lib/property-search.mjs";
import "./property-market.css";

type Community={slug:string;name:string};
const initial:Filters={...DEFAULT_FILTERS};
const categories=[["","All"],["rent","Rent"],["sale","For sale"],["service","Professionals"],["tenant","Tenant requests"]];
function params(filters:Filters,cursor?:string){const p=new URLSearchParams({limit:"18"});for(const [k,v] of Object.entries(filters))if(v)p.set(k,v);if(cursor)p.set("cursor",cursor);return p}
async function getPage(f:Filters,cursor?:string,signal?:AbortSignal){
 const r=await fetch("/api/onelink/public-listings?"+params(f,cursor),{signal,cache:"no-store"});
 const data=await r.json();
 if(!r.ok)throw Error(typeof data.error==="string"?data.error:"Marketplace temporarily unavailable");
 if(!Array.isArray(data.items))throw Error("Invalid marketplace response");
 return {items:data.items as Listing[],cursor:typeof data.next_cursor==="string"?data.next_cursor:null}
}
export default function OneLinkMarketplace(){
 const saved=useSavedListings(),savedSearches=usePropertySearches();
 const [filtersReady,setFiltersReady]=useState(false),[searchNotice,setSearchNotice]=useState(""),[shareText,setShareText]=useState("");
 const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial),[communityQuery,setCommunityQuery]=useState(""),[communities,setCommunities]=useState<Community[]>([]);
 const [items,setItems]=useState<Listing[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(true),[loadingMore,setLoadingMore]=useState(false),[error,setError]=useState(""),[moreError,setMoreError]=useState(""),[communityError,setCommunityError]=useState(false),[formError,setFormError]=useState("");
 const generation=useRef(0),pageAbort=useRef<AbortController|null>(null);
 useEffect(()=>{
  const restore=()=>{const f=filtersFromQuery(window.location.search);if(!f){setDraft({...initial});setFilters({...initial});setFormError("This search link contains invalid filters. Showing all current properties.")}else{setDraft(f);setFilters(f);setFormError("")}setFiltersReady(true)};
  restore();window.addEventListener("popstate",restore);return()=>window.removeEventListener("popstate",restore);
 },[]);
 useEffect(()=>{
  if(!filtersReady)return;
  const gen=++generation.current,controller=new AbortController();pageAbort.current?.abort();pageAbort.current=controller;
  setLoading(true);setLoadingMore(false);setItems([]);setCursor(null);setError("");setMoreError("");
  getPage(filters,undefined,controller.signal).then(data=>{if(gen===generation.current&&!controller.signal.aborted){setItems(data.items);setCursor(data.cursor)}}).catch(e=>{if(!controller.signal.aborted&&gen===generation.current)setError(e instanceof Error?e.message:"Marketplace unavailable")}).finally(()=>{if(gen===generation.current&&!controller.signal.aborted)setLoading(false)});
  return()=>{controller.abort();pageAbort.current?.abort()}
 },[filters,filtersReady]);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(async()=>{setCommunityError(false);try{const r=await fetch("/api/onelink/communities?q="+encodeURIComponent(communityQuery.slice(0,60)),{cache:"no-store",signal:controller.signal});if(!r.ok)throw Error("Community unavailable");const j=await r.json();if(!controller.signal.aborted)setCommunities(Array.isArray(j.items)?j.items:[])}catch{if(!controller.signal.aborted){setCommunities([]);setCommunityError(true)}}},220);
  return()=>{clearTimeout(timer);controller.abort()}
 },[communityQuery]);
 function update(k:keyof Filters,v:string){setDraft(d=>({...d,[k]:v}));setFormError("")}
 function commitFilters(candidate:Filters){
  const f=normalizeFilters(candidate);if(!f){setFormError("Enter valid search criteria and whole NGN amounts, with maximum at least the minimum.");return false}
  setFormError("");setFilters(f);setSearchNotice("");setShareText("");
  const q=filtersQuery(f);try{window.history.replaceState(window.history.state,"","/onelink"+(q?"?"+q:""))}catch{}
  return true
 }
 function apply(e:React.FormEvent){e.preventDefault();if(commitFilters(draft))setDraft(normalizeFilters(draft)!)}
 function category(type:string){setDraft(d=>({...d,type}));commitFilters({...filters,type})}
 function clear(){setDraft({...initial});commitFilters({...initial});setCommunityQuery("")}
 function restoreSearch(f:Filters){setDraft({...f});setCommunityQuery("");commitFilters(f)}
 async function shareSearch(){
  const url=searchUrl(filters);setShareText("");setSearchNotice("");
  try{if(navigator.share){await navigator.share({title:"DomisLink Property search",url});return}
   if(navigator.clipboard){await navigator.clipboard.writeText(url);setSearchNotice("Search link copied.");return}
  }catch(e){if(e instanceof Error&&e.name==="AbortError")return}
  setShareText(url)
 }
 async function loadMore(){
  if(!cursor||loadingMore)return;const gen=generation.current,controller=new AbortController();pageAbort.current=controller;setLoadingMore(true);setMoreError("");
  try{const data=await getPage(filters,cursor,controller.signal);if(!controller.signal.aborted&&gen===generation.current){setItems(prev=>[...new Map([...prev,...data.items].map(x=>[x.id,x])).values()]);setCursor(data.cursor)}}catch(e){if(!controller.signal.aborted&&gen===generation.current)setMoreError(e instanceof Error?e.message:"Could not load more")}finally{if(gen===generation.current&&!controller.signal.aborted)setLoadingMore(false)}
 }
 return <main className="property-shell">
  <header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav" aria-label="Marketplace"><a href="https://domislink.com/#discover">All apps</a><a href="/onelink/saved">Saved ({saved.ids.length})</a>{!publicOnly&&<><a href="/onelink/post-ad">Post an ad</a><a href="/onelink/my-ads">My ads</a></>}{enquiriesEnabled&&<><a href="/onelink/enquiries">Enquiries</a></>}<a href="/onelink/workspace">List or request a property</a><a href="/onelink/near-me">NearMe services</a><a href="/onelink/guide">Viewing guide</a><a href="/onelink/pricing">Estimate listing fee</a><CentralAccount/></nav></header>
  <section className="property-hero"><div className="property-hero-inner"><p className="property-eyebrow">GLOBAL COMMUNITIES · PROPERTY · LOCAL SERVICES</p><h1>Find your next place. Discover your community.</h1><p>Browse homes, rentals, local professionals and tenant requests from verified communities.</p></div></section>
  <section className="property-content"><CentralAdvertisement/>
   <div className="property-categories" aria-label="Listing categories">{categories.map(([type,label])=><button className="property-tab" key={type} type="button" aria-pressed={filters.type===type} onClick={()=>category(type)}>{label}</button>)}</div>
   <form className="property-filter" onSubmit={apply} style={{marginTop:14}}>
    <label className="property-field">Search properties<input type="search" maxLength={100} placeholder="Apartment, Lagos, electrician…" value={draft.q} onChange={e=>update("q",e.target.value)}/></label>
    <div className="property-filter-grid">
     <label className="property-field">Find community<input type="search" placeholder="Search community name" maxLength={60} value={communityQuery} onChange={e=>setCommunityQuery(e.target.value)}/></label>
     <label className="property-field">Community<select value={draft.community} onChange={e=>update("community",e.target.value)}><option value="">All communities</option>{communities.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}{draft.community&&!communities.some(c=>c.slug===draft.community)&&<option value={draft.community}>{draft.community}</option>}</select></label>
     <label className="property-field">Minimum price (NGN)<input inputMode="numeric" type="number" min="0" step="1" value={draft.min_price} onChange={e=>update("min_price",e.target.value)}/></label>
     <label className="property-field">Maximum price (NGN)<input inputMode="numeric" type="number" min="0" step="1" value={draft.max_price} onChange={e=>update("max_price",e.target.value)}/></label>
     <label className="property-field">Sort listings<select value={draft.sort} onChange={e=>update("sort",e.target.value)}><option value="recent">Newest first</option><option value="price-asc">Lowest price first</option><option value="price-desc">Highest price first</option></select></label>
    </div>
    {communityError&&<p role="status">Community suggestions are temporarily unavailable; property search remains available.</p>}{formError&&<p className="property-error" role="alert">{formError}</p>}
    <div className="property-actions"><button className="property-primary">Apply filters</button><button className="property-secondary" type="button" onClick={clear}>Reset filters</button>{filters.community&&<a href={"/onelink/community/"+encodeURIComponent(filters.community)}>Explore community</a>}</div>
   </form>
   <section aria-label="Reusable searches" className="property-filter" style={{marginTop:14}}>
    <h2 style={{fontSize:"1.15rem",margin:"0 0 8px"}}>Save time on your next search</h2>
    <p className="property-note">Current search: {searchLabel(filters)}. Save criteria on this browser or share a link to current results; listings are always checked live.</p>
    <div className="property-actions">
     <button type="button" className="property-secondary" disabled={!filtersReady||!savedSearches.ready} onClick={()=>setSearchNotice(savedSearches.save(filters)?"Search saved on this device.":"Search saved for this session only.")}>Save current search</button>
     <button type="button" className="property-secondary" disabled={!filtersReady} onClick={shareSearch}>Share search</button>
    </div>
    {searchNotice&&<p role="status">{searchNotice}</p>}{shareText&&<label className="property-field">Copy search link<input readOnly value={shareText} onFocus={e=>e.target.select()}/></label>}
    {!savedSearches.persistent&&<p className="property-note">Browser storage is unavailable; search criteria may not survive reload.</p>}
    {savedSearches.rows.length>0&&<ul style={{paddingLeft:0,listStyle:"none"}}>{savedSearches.rows.map(f=><li key={filtersQuery(f)} style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginTop:8}}><button type="button" className="property-primary" onClick={()=>restoreSearch(f)}>{searchLabel(f)}</button><button type="button" className="property-secondary" aria-label={"Remove saved search "+searchLabel(f)} onClick={()=>savedSearches.remove(f)}>Remove</button></li>)}</ul>}
   </section>
   {publicOnly&&<p className="property-note">Public discovery release. {enquiriesEnabled?"Sign in to contact advertisers.":"Private enquiries are not activated yet."} Listing payments and agent features will follow.</p>}
   {!saved.persistent&&<p className="property-note">Saved properties cannot currently be retained on this device.</p>}
   <h2>Community marketplace</h2>
   {loading?<p role="status">Loading live listings…</p>:error?<div className="property-error" role="alert">{error} <button className="property-secondary" onClick={()=>setFilters({...filters})}>Retry</button></div>:items.length===0?<div className="property-empty">No matching published listings yet. Try another search or category. <a href="/onelink/workspace">Submit your own property requirement or listing</a>.</div>:<>
    <p role="status">Showing {items.length} {items.length===1?"listing":"listings"}</p><div className="property-cards">{items.map(x=><ListingCard key={x.id} listing={x} ready={saved.ready} saved={saved.ids.includes(x.id)} toggle={()=>saved.toggle(x.id)}/>)}</div>
    {moreError&&<p className="property-error" role="alert">{moreError}</p>}{cursor&&<div style={{marginTop:20}}><button className="property-primary" disabled={loadingMore} onClick={loadMore}>{loadingMore?"Loading…":"Load more listings"}</button></div>}
   </>}
   <footer className="property-footer">Owned and operated by DomisLink International Services Ltd. <a href="https://studio.domislink.com/">DomisLink AI Studio</a> · <a href="https://domislink.com/#discover">Explore apps</a>. Community verification is not a guarantee of property ownership, title or condition.</footer>
  </section>
 </main>
}
