"use client";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import ListingCard from "../../ListingCard";
import {Listing} from "../../../../lib/listing-ui";
import {useSavedListings} from "../../../../lib/use-saved-listings";
import "../../property-market.css";
export default function AgencyPage(){
 const {slug}=useParams(),saved=useSavedListings(),[data,setData]=useState<{agency:{name:string;theme:string};items:Listing[]}|null>(null),[status,setStatus]=useState("Loading agency…");
 useEffect(()=>{const controller=new AbortController();setData(null);setStatus("Loading agency…");fetch("/api/onelink/workspace?action=agency-public&slug="+encodeURIComponent(String(slug)),{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("Agency unavailable or not published.");const d=await r.json();if(!controller.signal.aborted){setData(d);setStatus("")}}).catch(e=>{if(!controller.signal.aborted)setStatus(e.message)});return()=>controller.abort()},[slug]);
 const colors:Record<string,string>={navy:"#243b74",teal:"#087e7b",plum:"#7953a6",gold:"#8e6500"};
 return <main className="property-shell"><header className="property-header" style={{background:data?colors[data.agency.theme]||colors.navy:colors.navy,color:"white"}}><strong>{data?.agency.name||"DomisLink Agencies"}</strong><nav className="property-nav"><a href="/onelink">All properties</a></nav></header><section className="property-content">{status&&<p role="status">{status}</p>}{data&&<><h1>{data.agency.name}</h1><p>Agency-branded marketplace · Powered by DomisLink. Listing and agency claims are not independently verified.</p>{data.items?.length?<div className="property-cards">{data.items.map(l=><ListingCard key={l.id} listing={l} ready={saved.ready} saved={saved.ids.includes(l.id)} toggle={()=>saved.toggle(l.id)}/>)}</div>:<div className="property-empty"><h2>No published properties yet</h2><p>Browse the wider marketplace while this agency prepares listings.</p><a href="/onelink">Explore current properties</a></div>}</>}</section></main>
}
