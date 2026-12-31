"use client";
import {useEffect,useRef,useState} from "react";
import ListingCard from "./ListingCard";
import {CentralAccount,CentralAdvertisement} from "./CentralEcosystem";
import {Listing,publicOnly,enquiriesEnabled} from "../../lib/listing-ui";
import {useSavedListings} from "../../lib/use-saved-listings";
import "./property-market.css";

type Community={slug:string;name:string};
type Filters={q:string;type:string;community:string;min_price:string;max_price:string;sort:string};
const initial:Filters={q:"",type:"",community:"",min_price:"",max_price:"",sort:"recent"};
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
 const saved=useSavedListings();
 const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial),[communityQuery,setCommunityQuery]=useState(""),[communities,setCommunities]=useState<Community[]>([]);
 const [items,setItems]=useState<Listing[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(true),[loadingMore,setLoadingMore]=useState(false),[error,setError]=useState(""),[moreError,setMoreError]=useState(""),[communityError,setCommunityError]=useState(false),[formError,setFormError]=useState("");
 const generation=useRef(0),pageAbort=useRef<AbortController|null>(null);
 useEffect(()=>{
  const gen=++generation.current,controller=new AbortController();pageAbort.current?.abort();pageAbort.current=controller;
  setLoading(true);setLoadingMore(false);setItems([]);setCursor(null);setError("");setMoreError("");
  getPage(filters,undefined,controller.signal).then(data=>{if(gen===generation.current&&!controller.signal.aborted){setItems(data.items);setCursor(data.cursor)}}).catch(e=>{if(!controller.signal.aborted&&gen===generation.current)setError(e instanceof Error?e.message:"Marketplace unavailable")}).finally(()=>{if(gen===generation.current&&!controller.signal.aborted)setLoading(false)});
  return()=>{controller.abort();pageAbort.current?.abort()}
 },[filters]);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(async()=>{setCommunityError(false);try{const r=await fetch("/api/onelink/communities?q="+encodeURIComponent(communityQuery.slice(0,60)),{cache:"no-store",signal:controller.signal});if(!r.ok)throw Error("Community unavailable");const j=await r.json();if(!controller.signal.aborted)setCommunities(Array.isArray(j.items)?j.items:[])}catch{if(!controller.signal.aborted){setCommunities([]);setCommunityError(true)}}},220);
  return()=>{clearTimeout(timer);controller.abort()}
 },[communityQuery]);
 function update(k:keyof Filters,v:string){setDraft(d=>({...d,[k]:v}));setFormError("")}
 function apply(e:React.FormEvent){e.preventDefault();const min=draft.min_price,max=draft.max_price;if([min,max].some(v=>v!==""&&(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))))||(min&&max&&Number(min)>Number(max))){setFormError("Enter valid whole NGN amounts, with maximum at least the minimum.");return}setFormError("");setFilters({...draft,q:draft.q.trim()})}
 function category(type:string){setDraft(d=>({...d,type}));setFilters(f=>({...f,type}))}
 function clear(){setDraft(initial);setFilters({...initial});setCommunityQuery("");setFormError("")}
 async function loadMore(){
  if(!cursor||loadingMore)return;const gen=generation.current,controller=new AbortController();pageAbort.current=controller;setLoadingMore(true);setMoreError("");
  try{const data=await getPage(filters,cursor,controller.signal);if(!controller.signal.aborted&&gen===generation.current){setItems(prev=>[...new Map([...prev,...data.items].map(x=>[x.id,x])).values()]);setCursor(data.cursor)}}catch(e){if(!controller.signal.aborted&&gen===generation.current)setMoreError(e instanceof Error?e.message:"Could not load more")}finally{if(gen===generation.current&&!controller.signal.aborted)setLoadingMore(false)}
 }
 return <main className="property-shell">
  <header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav" aria-label="Marketplace"><a href="https://domislink.com/#discover">All apps</a><a href="/onelink/saved">Saved ({saved.ids.length})</a>{!publicOnly&&<><a href="/onelink/post-ad">Post an ad</a><a href="/onelink/my-ads">My ads</a></>}{enquiriesEnabled&&<><a href="/onelink/enquiries">Enquiries</a></>}<CentralAccount/></nav></header>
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
   {publicOnly&&<p className="property-note">Public discovery release. {enquiriesEnabled?"Sign in to contact advertisers.":"Private enquiries are not activated yet."} Listing payments and agent features will follow.</p>}
   {!saved.persistent&&<p className="property-note">Saved properties cannot currently be retained on this device.</p>}
   <h2>Community marketplace</h2>
   {loading?<p role="status">Loading live listings…</p>:error?<div className="property-error" role="alert">{error} <button className="property-secondary" onClick={()=>setFilters({...filters})}>Retry</button></div>:items.length===0?<div className="property-empty">No matching published listings yet. Try another search or category.</div>:<>
    <p role="status">Showing {items.length} {items.length===1?"listing":"listings"}</p><div className="property-cards">{items.map(x=><ListingCard key={x.id} listing={x} ready={saved.ready} saved={saved.ids.includes(x.id)} toggle={()=>saved.toggle(x.id)}/>)}</div>
    {moreError&&<p className="property-error" role="alert">{moreError}</p>}{cursor&&<div style={{marginTop:20}}><button className="property-primary" disabled={loadingMore} onClick={loadMore}>{loadingMore?"Loading…":"Load more listings"}</button></div>}
   </>}
   <footer className="property-footer">Owned and operated by DomisLink International Services Ltd. <a href="https://studio.domislink.com/">DomisLink AI Studio</a> · <a href="https://domislink.com/#discover">Explore apps</a>. Community verification is not a guarantee of property ownership, title or condition.</footer>
  </section>
 </main>
}
