"use client";
import {useEffect,useState} from "react";
type Account={enabled:boolean;authenticated:boolean;unavailable?:boolean};
export function CentralAccount(){
 const [account,setAccount]=useState<Account|null>(null),[notice,setNotice]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{if(new URLSearchParams(window.location.search).get("auth")==="failed")setNotice("OneLink sign-in could not complete. Please try again.")},[]);
 useEffect(()=>{const c=new AbortController();fetch("/api/onelink/session",{cache:"no-store",signal:c.signal}).then(async r=>{const x=await r.json();if(!r.ok||typeof x.enabled!=="boolean"||typeof x.authenticated!=="boolean")throw Error("Session unavailable");return x}).then(x=>{if(!c.signal.aborted)setAccount(x)}).catch(()=>{if(!c.signal.aborted)setAccount({enabled:false,authenticated:false,unavailable:true})});return()=>c.abort()},[retry]);
 async function logout(){
  setNotice("");try{const r=await fetch("/api/onelink/logout",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});if(!r.ok)throw Error();const x=await r.json();if(x.signedOut){setAccount({enabled:true,authenticated:false});setNotice(x.revoked?"Signed out of Property.":"Signed out locally; central revocation could not be confirmed.")}}catch{setNotice("Could not sign out. Try again.")}
 }
 return <>{account?.unavailable?<><a href="https://sso.domislink.com/">OneLink account</a><button className="property-secondary" onClick={()=>setRetry(x=>x+1)}>Retry sign-in status</button><span role="status">Sign-in status unavailable.</span></>:account?.authenticated?<><span>OneLink signed in</span><button className="property-secondary" onClick={logout}>Sign out</button></>:account?.enabled?<a href="/api/onelink/login">Sign in with OneLink</a>:<a href="https://sso.domislink.com/">OneLink account</a>}{notice&&<span role="status">{notice}</span>}</>
}
export function CentralAdvertisement(){
 const [ad,setAd]=useState<{title:string;destination:string}|null>(null);
 useEffect(()=>{const c=new AbortController();fetch("/api/onelink/advertisement",{cache:"no-store",signal:c.signal}).then(r=>r.json()).then(x=>{if(!c.signal.aborted&&x.ad?.title&&x.ad?.destination)setAd(x.ad)}).catch(()=>{});return()=>c.abort()},[]);
 return ad?<aside className="property-note" aria-label="Sponsored advertisement"><strong>Sponsored · </strong><a href={ad.destination} rel="sponsored noopener">{ad.title}</a></aside>:null
}
