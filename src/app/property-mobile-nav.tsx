"use client";
import {usePathname} from "next/navigation";
import {navigationSection} from "../lib/property-guide.mjs";
import "./property-mobile-nav.css";
const entries=[
 {id:"discover",title:"Discover",label:"Discover properties",href:"/onelink",color:"#e4edff",ink:"#2453a4",icon:<><circle cx="10.7" cy="10.7" r="6.2"/><path d="m15.5 15.5 4.5 4.5"/></>},
 {id:"near-me",title:"NearMe",label:"Find nearby services",href:"/onelink/near-me",color:"#dff2ff",ink:"#0672a2",icon:<><path d="M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="9" r="2"/></>},
 {id:"saved",title:"Saved",label:"Saved properties and comparisons",href:"/onelink/saved",color:"#f2e8ff",ink:"#7541af",icon:<path d="M6 4h12v16l-6-4-6 4z"/>},
 {id:"guide",title:"Guide",label:"Property viewing guide",href:"/onelink/guide",color:"#e1f6ef",ink:"#146b55",icon:<><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3h6v4H9zM9 13l2 2 4-4"/></>},
 {id:"apps",title:"OneLink",label:"All DomisLink apps",href:"https://domislink.com/#discover",color:"#fff0db",ink:"#945010",icon:<><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/></>}
];
export default function PropertyMobileNav(){
 const selected=navigationSection(usePathname());if(!selected)return null;
 return <><div className="property-app-nav-spacer" aria-hidden="true"/><nav className="property-app-nav" aria-label="Property app navigation">
 {entries.map(e=><a key={e.id} href={e.href} aria-label={e.label} aria-current={e.id===selected?"page":undefined}><span className="property-app-nav-icon" style={{background:e.color,color:e.ink}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{e.icon}</svg></span><span>{e.title}</span></a>)}
 </nav></>
}
