"use client";
import {useEffect,useState} from "react";
import ListingCard from "../ListingCard";
import {Listing,loadListing,labels,money} from "../../../lib/listing-ui";
import {useSavedListings} from "../../../lib/use-saved-listings";
import "../property-market.css";
type Result={id:string;listing:Listing|null;error:boolean};
export default function SavedProperties(){
 const saved=useSavedListings(),[page,setPage]=useState(0),[rows,setRows]=useState<Result[]>([]),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0),[compare,setCompare]=useState<string[]>([]);
 const selected=rows.filter(r=>r.listing&&compare.includes(r.id)).map(r=>r.listing!);
 const last=Math.max(0,Math.ceil(saved.ids.length/12)-1),current=Math.min(page,last),key=saved.ids.slice(current*12,current*12+12).join(",");
 useEffect(()=>{if(!saved.ready)return;const controller=new AbortController();setRows([]);setCompare([]);if(!key){setLoading(false);return}setLoading(true);
  Promise.all(key.split(",").map(async id=>{try{return {id,listing:await loadListing(id,controller.signal),error:false}}catch{return {id,listing:null,error:true}}})).then(data=>{if(!controller.signal.aborted){setRows(data);setLoading(false)}});return()=>controller.abort()
 },[key,retry,saved.ready]);
 return <main className="property-shell"><header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav"><a href="/onelink">Browse marketplace</a></nav></header>
 <section className="property-content"><h1>Saved properties</h1><p className="property-note">Your shortlist stays on this browser. Only listing identifiers are stored; every result is rechecked against public availability.</p>
 {!saved.persistent&&<p role="alert" className="property-error">This browser cannot retain your shortlist.</p>}
 {!saved.ready||loading?<p role="status">Checking saved listings…</p>:saved.ids.length===0?<div className="property-empty"><p>No saved properties yet.</p><a href="/onelink" className="property-primary">Explore properties</a></div>:<>
 <div className="property-actions"><p>{saved.ids.length} saved</p><button className="property-secondary" onClick={()=>setRetry(x=>x+1)}>Refresh availability</button></div>
 <p>Choose up to three available saved listings on this page to compare advertised prices, categories and locations.</p>
 {selected.length>1&&<div role="region" aria-label="Property comparison" tabIndex={0} style={{overflowX:"auto",background:"white",padding:12,borderRadius:14,marginBottom:16}}><table style={{borderCollapse:"collapse",minWidth:Math.max(330,selected.length*145)}}><caption style={{fontWeight:700,textAlign:"left",marginBottom:10}}>Compare {selected.length} properties</caption><thead><tr><th scope="col">Field</th>{selected.map(x=><th scope="col" key={x.id} style={{padding:8,textAlign:"left"}}>{x.title}</th>)}</tr></thead><tbody>{[["Advertised price",(x:Listing)=>money(x.price)],["Category",(x:Listing)=>labels[x.type]||x.type],["Location",(x:Listing)=>x.location_label],["Community",(x:Listing)=>x.community_name||x.community_slug]].map(([name,fn])=><tr key={String(name)}><th scope="row" style={{padding:8,textAlign:"left"}}>{String(name)}</th>{selected.map((x)=><td key={x.id} style={{padding:8,borderTop:"1px solid #e3e7ee"}}>{(fn as (x:Listing)=>string)(x)}</td>)}</tr>)}</tbody></table><p className="property-note">Advertised amounts may represent different categories or rental periods. Confirm terms with the advertiser before making comparisons.</p></div>}
 <div className="property-cards">{rows.map(r=>r.listing?<div key={r.id}><ListingCard listing={r.listing} saved ready={saved.ready} toggle={()=>saved.toggle(r.id)}/><label style={{display:"flex",gap:8,alignItems:"center",minHeight:44,padding:"0 8px"}}><input type="checkbox" checked={compare.includes(r.id)} disabled={!compare.includes(r.id)&&selected.length>=3} onChange={e=>setCompare(v=>e.target.checked?[...v,r.id].slice(0,3):v.filter(id=>id!==r.id))}/>Compare {r.listing.title}</label></div>:<article className="property-card" key={r.id}><strong>{r.error?"Could not check this property":"Property is no longer public"}</strong><p>{r.error?"Try refreshing when service is restored.":"The listing may have expired or been withdrawn."}</p><button className="property-secondary" onClick={()=>saved.toggle(r.id)}>Remove from shortlist</button></article>)}</div>
 {last>0&&<div className="property-actions" style={{marginTop:18}}><button className="property-secondary" disabled={current===0} onClick={()=>setPage(current-1)}>Previous</button><span>Page {current+1} of {last+1}</span><button className="property-secondary" disabled={current===last} onClick={()=>setPage(current+1)}>Next</button></div>}
 </>}
 </section></main>
}
