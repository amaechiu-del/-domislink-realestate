"use client";
import {useEffect,useRef,useState} from "react";
import {businessCardPath} from "../../lib/business-card-path.mjs";
type Business={path:string;name:string;industry:string};
export default function BusinessDirectory({country,suggestedName}:{country:string;suggestedName:string}){
 const [q,setQ]=useState(""),[items,setItems]=useState<Business[]>([]),[state,setState]=useState<"idle"|"loading"|"ready"|"unavailable">("idle"),[more,setMore]=useState(false);
 const req=useRef<AbortController|null>(null);
 useEffect(()=>()=>req.current?.abort(),[]);
 useEffect(()=>{if(suggestedName){req.current?.abort();setQ(suggestedName.slice(0,100));setItems([]);setState("idle");setMore(false)}},[suggestedName]);
 async function search(e:React.FormEvent){e.preventDefault();req.current?.abort();const c=new AbortController();req.current=c;setItems([]);setState("loading");setMore(false);
  try{const r=await fetch("/api/onelink/business-directory?"+new URLSearchParams({q:q.trim(),country:country.trim().toUpperCase()}),{signal:c.signal,cache:"no-store"});const j=await r.json();if(!r.ok||j.available!==true||!Array.isArray(j.items))throw Error();if(!c.signal.aborted){setItems(j.items);setMore(j.more===true);setState("ready")}}catch{if(!c.signal.aborted)setState("unavailable")}
 }
 return <section id="registered-businesses" className="property-filter" style={{marginTop:24}} aria-label="Registered business directory"><h2>Digital City Business Arena</h2><p>Search existing published business cards and virtual addresses. These are separate from Property service listings; no distance or charge is inferred for an unlinked business.</p>
 <form onSubmit={search}><label className="property-field">Registered business name<input value={q} maxLength={100} onChange={e=>setQ(e.target.value)} placeholder="Search registered business cards"/></label><div className="property-actions" style={{marginTop:8}}><button className="property-primary" disabled={state==="loading"}>{state==="loading"?"Searching…":"Find registered businesses"}</button><a className="property-secondary" href="https://cities.domislink.com/">Open Digital City directory</a></div></form>
 {state==="unavailable"&&<p role="status">Business Arena data is not connected in this deployment. Open Digital City directly.</p>}
 {state==="ready"&&(items.length?<div className="property-cards">{items.map(x=><article className="property-card" key={x.path}><span className="property-type">Published business</span><strong>{x.name}</strong><span>{x.industry}</span><p>{x.path}</p><a className="property-primary" href={businessCardPath(x.path)}>Open business card</a></article>)}</div>:<p role="status">No published business matches.</p>)}{more&&<p className="property-note">More records may exist. Narrow the business name.</p>}
 </section>
}
