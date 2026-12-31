"use client";
import {useEffect,useState} from "react";
type Account={enabled:boolean;authenticated:boolean;unavailable?:boolean};
export function CentralAccount(){
 const [account,setAccount]=useState<Account|null>(null),[notice,setNotice]=useState("");
 useEffect(()=>{const c=new AbortController();fetch("/api/onelink/session",{cache:"no-store",signal:c.signal}).then(r=>r.json()).then(x=>{if(!c.signal.aborted&&typeof x.enabled==="boolean")setAccount(x)}).catch(()=>{});return()=>c.abort()},[]);
 async function logout(){
  setNotice("");try{const r=await fetch("/api/onelink/logout",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});if(!r.ok)throw Error();const x=await r.json();if(x.signedOut){setAccount({enabled:true,authenticated:false});setNotice(x.revoked?"Signed out of Property.":"Signed out locally; central revocation could not be confirmed.")}}catch{setNotice("Could not sign out. Try again.")}
 }
 return <>{account?.authenticated?<><span>OneLink signed in</span><button className="property-secondary" onClick={logout}>Sign out</button></>:account?.enabled?<a href="/api/onelink/login">Sign in with OneLink</a>:<a href="https://sso.domislink.com/">OneLink account</a>}{notice&&<span role="status">{notice}</span>}</>
}
export function CentralAdvertisement(){
 const [ad,setAd]=useState<{title:string;destination:string}|null>(null);
 useEffect(()=>{const c=new AbortController();fetch("/api/onelink/advertisement",{cache:"no-store",signal:c.signal}).then(r=>r.json()).then(x=>{if(!c.signal.aborted&&x.ad?.title&&x.ad?.destination)setAd(x.ad)}).catch(()=>{});return()=>c.abort()},[]);
 return ad?<aside className="property-note" aria-label="Sponsored advertisement"><strong>Sponsored · </strong><a href={ad.destination} rel="sponsored noopener">{ad.title}</a></aside>:null
}
