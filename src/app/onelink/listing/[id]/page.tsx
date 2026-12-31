"use client";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {Listing,money,labels,loadListing,listingPath,enquiriesEnabled} from "../../../../lib/listing-ui";
import {useSavedListings} from "../../../../lib/use-saved-listings";
import "../../property-market.css";
import PropertyVisual from "../../PropertyVisual";
import BudgetPlanner from "../../BudgetPlanner";
export default function ListingDetail(){
 const params=useParams(),id=String(params.id||""),saved=useSavedListings();
 const [listing,setListing]=useState<Listing|null>(null),[state,setState]=useState<"loading"|"ready"|"missing"|"error">("loading"),[retry,setRetry]=useState(0),[shareStatus,setShareStatus]=useState("");
 useEffect(()=>{const controller=new AbortController();setListing(null);setState("loading");setShareStatus("");
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(id)){setState("missing");return}
  loadListing(id,controller.signal).then(x=>{if(!controller.signal.aborted){setListing(x);setState(x?"ready":"missing")}}).catch(()=>{if(!controller.signal.aborted)setState("error")});return()=>controller.abort()
 },[id,retry]);
 const shareUrl="https://properties.domislink.com"+listingPath(id);
 async function share(){
  if(!listing)return;setShareStatus("");
  try{if(navigator.share){await navigator.share({title:listing.title,url:shareUrl});return}
   if(navigator.clipboard){await navigator.clipboard.writeText(shareUrl);setShareStatus("Link copied.");return}
  }catch(e){if(e instanceof Error&&e.name==="AbortError")return}
  setShareStatus("Copy this link: "+shareUrl)
 }
 return <main className="property-shell"><header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav"><a href="/onelink">Browse</a><a href="/onelink/saved">Saved ({saved.ids.length})</a></nav></header>
 <section className="property-content">
 {state==="loading"?<p role="status">Loading property details…</p>:state==="missing"?<div className="property-empty"><h1>Property no longer available</h1><p>It may be unpublished, expired or removed.</p><a className="property-primary" href="/onelink">Browse current listings</a></div>:state==="error"?<div className="property-error" role="alert">Property details temporarily unavailable. <button className="property-secondary" onClick={()=>setRetry(x=>x+1)}>Retry</button></div>:listing&&<>
  <article className="property-card" style={{maxWidth:780}}>
   <span className={"property-type type-"+listing.type}>{labels[listing.type]||listing.type}</span><h1 style={{margin:"6px 0",fontSize:"clamp(25px,5vw,40px)"}}>{listing.title}</h1>
   <strong className="property-price">{money(listing.price)}</strong><p className="property-location">{listing.location_label}</p><p>Community: {listing.community_name||listing.community_slug}</p>
   <p className="property-note">This property is listed in a verified community. Ownership, title, availability and physical condition are not independently certified here.</p>
   <h2>Listing information</h2>{listing.presentation?.description&&<p style={{whiteSpace:"pre-wrap"}}>{listing.presentation.description}</p>}<dl><dt>Category</dt><dd>{labels[listing.type]||listing.type}</dd><dt>Advertised location</dt><dd>{listing.location_label}</dd><dt>Community</dt><dd>{listing.community_name||listing.community_slug}</dd></dl>
   <PropertyVisual key={listing.id} kind={listing.presentation?.property_kind} style={listing.presentation?.visual_style} mode={listing.presentation?.visual_mode} title={listing.title} photoSrc={listing.presentation?.photo?"/api/onelink/workspace?action=media&id="+encodeURIComponent(listing.id):undefined}/>
   {listing.presentation?.agency&&<p><a href={"/onelink/agency/"+encodeURIComponent(listing.presentation.agency.slug)}>{listing.presentation.agency.name}</a></p>}
   <div className="property-actions"><button className="property-primary" disabled={!saved.ready} aria-pressed={saved.ids.includes(id)} onClick={()=>saved.toggle(id)}>{saved.ids.includes(id)?"★ Saved":"☆ Save property"}</button><button className="property-secondary" onClick={share}>Share property</button><a className="property-secondary" href={"/onelink/community/"+encodeURIComponent(listing.community_slug)}>View community</a></div>
   {shareStatus&&<p role="status" style={{overflowWrap:"anywhere"}}>{shareStatus}</p>}{enquiriesEnabled?<a className="property-primary" href={"/onelink/enquire?listing_id="+encodeURIComponent(id)}>Contact advertiser</a>:<p className="property-note">Private advertiser enquiries are not yet activated.</p>}
  </article>{["rent","sale"].includes(listing.type)&&<BudgetPlanner advertised={listing.price}/>}<div className="property-actions" style={{marginTop:16}}><a className="property-secondary" href="/onelink/guide">Open viewing checklist</a></div><p className="property-footer">Do not pay a deposit before independently confirming ownership, terms and the property itself.</p>
 </>}
 </section></main>
}
