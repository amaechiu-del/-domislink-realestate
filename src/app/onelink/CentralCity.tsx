"use client";
import {useEffect,useState,useRef} from "react";
type CityItem={id:string;name:string;type:string};
export default function CentralCity({slug,city,country}:{slug:string;city?:string;country?:string}){
 const [state,setState]=useState<"idle"|"loading"|"ready"|"unavailable">("idle"),[items,setItems]=useState<CityItem[]>([]);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{setState("idle");setItems([]);return()=>request.current?.abort()},[slug]);
 async function check(){
  request.current?.abort();const c=new AbortController();request.current=c;setState("loading");setItems([]);
  try{const r=await fetch("/api/onelink/city-discovery?slug="+encodeURIComponent(slug),{signal:c.signal,cache:"no-store"});const data=await r.json();
   if(!r.ok||data.available!==true||!Array.isArray(data.items))throw Error("City unavailable");if(!c.signal.aborted){setItems(data.items);setState("ready")}}
  catch{if(!c.signal.aborted)setState("unavailable")}
 }
 return <section className="property-filter" style={{margin:"16px 0"}} aria-label="Digital City discovery">
 <h2 style={{margin:0}}>Explore DomisLink Digital City</h2><p>Find published digital communities in {city||"this location"}{country?" · "+country:""}, alongside Property listings.</p>
 <div className="property-actions">{city&&country&&<button type="button" className="property-secondary" disabled={state==="loading"} onClick={check}>{state==="loading"?"Checking…":"Find related city communities"}</button>}<a className="property-primary" href="https://cities.domislink.com/">Open Digital City</a></div>
 {state==="unavailable"&&<p role="status">Related city records are not currently connected. You can still open Digital City directly.</p>}
 {state==="ready"&&(items.length===0?<p role="status">No published city communities match this location yet.</p>:<ul style={{paddingLeft:18}}>{items.map(x=><li key={x.id}><strong>{x.name}</strong> · {x.type}</li>)}</ul>)}
 <p className="property-note">This uses public community location only, not your device location or account.</p>
 </section>
}
