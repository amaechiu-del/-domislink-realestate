"use client";
import {useEffect,useState} from "react";
import {Listing,loadListing,listingPath} from "../../../lib/listing-ui";
import {comparisonFromQuery,comparisonPath} from "../../../lib/property-planning.mjs";
import ComparisonTable from "../ComparisonTable";
import "../property-market.css";
type Row={id:string;listing:Listing|null;error:boolean};
export default function SharedComparison(){
 const [ids,setIds]=useState<string[]|null|undefined>(undefined),[rows,setRows]=useState<Row[]>([]),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0),[notice,setNotice]=useState(""),[link,setLink]=useState("");
 useEffect(()=>{const read=()=>{setIds(comparisonFromQuery(window.location.search));setNotice("");setLink("")};read();window.addEventListener("popstate",read);return()=>window.removeEventListener("popstate",read)},[]);
 useEffect(()=>{if(!ids){setRows([]);setLoading(false);return}const c=new AbortController();setLoading(true);setRows([]);
  Promise.all(ids.map(async id=>{try{return {id,listing:await loadListing(id,c.signal),error:false}}catch{return {id,listing:null,error:true}}})).then(result=>{if(!c.signal.aborted){setRows(result);setLoading(false)}});return()=>c.abort()
 },[ids,retry]);
 const listings=rows.flatMap(r=>r.listing?[r.listing]:[]);
 async function share(){
  if(!ids)return;const url="https://properties.domislink.com"+comparisonPath(ids);setNotice("");setLink("");
  try{if(navigator.share){await navigator.share({title:"DomisLink property comparison",url});return}if(navigator.clipboard){await navigator.clipboard.writeText(url);setNotice("Comparison link copied.");return}}catch(e){if(e instanceof Error&&e.name==="AbortError")return}
  setLink(url)
 }
 return <main className="property-shell"><header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav"><a href="/onelink">Browse marketplace</a><a href="/onelink/saved">Saved properties</a></nav></header>
 <section className="property-content"><h1>Shared property comparison</h1><p className="property-note">This link contains public listing identifiers only. Prices and availability are checked live; no shortlist is written to your device.</p>
 {ids===undefined||loading?<p role="status">Checking current properties…</p>:!ids?<div className="property-empty"><p>This comparison link is invalid. Select two or three distinct listings from your shortlist.</p><a className="property-primary" href="/onelink/saved">Choose saved properties</a></div>:<>
 {rows.some(r=>!r.listing)&&<div className="property-error" role="alert">{rows.filter(r=>!r.listing).length} of {ids.length} properties could not be displayed. {rows.some(r=>r.error)?"Some checks failed; try again.":"Some listings are no longer public."} No private listing details were disclosed.</div>}
 <ComparisonTable listings={listings}/>
 {listings.length===1&&<article className="property-card"><a href={listingPath(listings[0].id)}>{listings[0].title}</a><p>Only one current listing is available; a comparison requires at least two.</p></article>}
 <div className="property-actions"><button className="property-secondary" type="button" onClick={()=>setRetry(n=>n+1)}>Refresh availability</button><button className="property-primary" type="button" onClick={share}>Share comparison</button><a href="/onelink/saved">Choose another comparison</a></div>
 {notice&&<p role="status">{notice}</p>}{link&&<label className="property-field">Copy comparison link<input readOnly value={link} onFocus={e=>e.target.select()}/></label>}
 </>}
 </section></main>
}
