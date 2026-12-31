"use client";
import {useEffect,useState} from "react";
import "../property-market.css";
type Card={path:string;name:string;industry:string;mode:string;contact:{phone?:string;whatsapp?:string};catalogue:boolean};
export default function BusinessCard(){
 const [card,setCard]=useState<Card|null>(null),[loading,setLoading]=useState(true),[notice,setNotice]=useState("");
 useEffect(()=>{const c=new AbortController(),path=new URLSearchParams(window.location.search).get("path");if(!path){setLoading(false);return}
 fetch("/api/onelink/business-card?"+new URLSearchParams({path}),{signal:c.signal,cache:"no-store"}).then(async r=>{const j=await r.json();if(!r.ok||j.available!==true||!j.card)throw Error();if(!c.signal.aborted)setCard(j.card)}).catch(()=>{if(!c.signal.aborted)setNotice("The published business card is unavailable or has been withdrawn.")}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()
 },[]);
 return <main className="property-shell"><header className="property-header"><strong>DomisLink Business Card</strong><nav className="property-nav"><a href="/onelink/near-me">NearMe directory</a><a href="https://cities.domislink.com/">Digital City</a></nav></header><section className="property-content">
 {loading?<p role="status">Checking registered business card…</p>:card?<article className="property-card"><span className="property-type type-service">Published business card</span><h1>{card.name}</h1><p>{card.industry} · {card.mode} business</p><p>{card.path}</p><p className="property-note">Published by the existing Digital City directory. This does not independently verify identity, physical premises or service quality.</p><div className="property-actions">{card.contact.phone&&<a className="property-primary" href={"tel:"+card.contact.phone}>Call business</a>}{card.contact.whatsapp&&<a className="property-primary" href={"https://wa.me/"+card.contact.whatsapp.slice(1)}>WhatsApp business</a>}<a className="property-secondary" href="https://cities.domislink.com/">Open virtual directory</a></div>{card.catalogue&&<p>A catalogue is registered in Digital City; open the existing directory to view its available features.</p>}</article>:<p className="property-note">{notice||"Choose a published business from NearMe."}</p>}
 </section></main>
}
