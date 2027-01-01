"use client";
import {useEffect,useState} from "react";
import {checklist,GUIDE_KEY,readCompleted,toggleCompleted,clearGuideMode,progressFor} from "../../../lib/property-guide.mjs";
import "../property-market.css";
export default function PropertyGuide(){
 const [mode,setMode]=useState<"rent"|"sale">("rent"),[completed,setCompleted]=useState<string[]>([]),[ready,setReady]=useState(false),[persistent,setPersistent]=useState(true);
 useEffect(()=>{try{setCompleted(readCompleted(localStorage.getItem(GUIDE_KEY)))}catch{setPersistent(false)}setReady(true);const listener=(e:StorageEvent)=>{if(e.key===GUIDE_KEY||e.key===null)setCompleted(readCompleted(e.key===null?null:e.newValue))};window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener)},[]);
 const p=progressFor(completed,mode);
 function update(next:string[]){setCompleted(next);try{localStorage.setItem(GUIDE_KEY,JSON.stringify(next));setPersistent(true)}catch{setPersistent(false)}}
 return <main className="property-shell"><header className="property-header"><strong>DomisLink Property</strong><nav className="property-nav"><a href="/onelink">Browse marketplace</a><a href="/onelink/saved">Saved properties</a></nav></header>
 <section className="property-content"><h1>View before you commit</h1><p className="property-note">A practical checklist to plan your rental or purchase. Check boxes only as personal reminders; completion does not certify ownership or safety and is not professional advice. Nothing is shared, and no payment is made.</p>
 <div className="property-categories" aria-label="Guide type"><button className="property-tab" aria-pressed={mode==="rent"} onClick={()=>setMode("rent")}>Renting</button><button className="property-tab" aria-pressed={mode==="sale"} onClick={()=>setMode("sale")}>Buying</button></div>
 <section className="property-filter" style={{marginTop:16}}><h2 style={{margin:0}}>{mode==="rent"?"Rental viewing checklist":"Purchase viewing checklist"}</h2>
 <div aria-label="Checklist progress" role="status">{p.completed} of {p.total} completed</div><progress aria-label="Checklist progress" value={p.completed} max={p.total} style={{width:"100%",height:14,accentColor:"#146b55"}}/>
 <div style={{display:"grid",gap:8}}>{checklist[mode].map(([id,label])=><label key={id} style={{display:"flex",gap:12,alignItems:"center",minHeight:52,padding:"10px 12px",border:"1px solid #d9e3ed",borderRadius:14,background:completed.includes(id)?"#e6f7ef":"#f7f9ff",boxSizing:"border-box"}}><input type="checkbox" disabled={!ready} checked={completed.includes(id)} onChange={()=>update(toggleCompleted(completed,id))} style={{width:22,height:22,flexShrink:0,accentColor:"#146b55"}}/><span>{label}</span></label>)}</div>
 <p className="property-note">{persistent?"Only check marks are saved on this device.":"The browser could not save your checklist; check marks may be lost when reloaded."}</p>
 <div className="property-actions"><button className="property-secondary" disabled={!ready} onClick={()=>update(clearGuideMode(completed,mode))}>Reset this checklist</button><a className="property-primary" href="/onelink">Find properties</a></div></section>
 <p className="property-footer">Avoid rushed deposits and verify claims independently. DomisLink’s community verification is not proof of an individual property’s title, condition or availability.</p></section></main>
}
