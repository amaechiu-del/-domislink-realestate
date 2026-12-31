"use client";
import { useEffect, useState } from "react";
type Community = {slug:string;name:string};
type Listing = { id:string; title:string; location_label:string; community_slug:string; price:number; type:string; status:string };
const money = (n:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(n);
export default function OneLinkMarketplace(){
 const publicOnly=process.env.NEXT_PUBLIC_MARKETPLACE_RELEASE_MODE!=="full";
 const enquiriesEnabled=!publicOnly||process.env.NEXT_PUBLIC_MARKETPLACE_ENQUIRIES_ENABLED==="true";
 const [listings,setListings]=useState<Listing[]>([]);
 const [search,setSearch]=useState("");
 const [category,setCategory]=useState("all");
 const [community,setCommunity]=useState("");
 const [communities,setCommunities]=useState<Community[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{let active=true;async function load(){
 try{const r=await fetch("/api/onelink/public-listings"+(community?"?community="+encodeURIComponent(community):""),{cache:"no-store"});if(!r.ok)throw new Error("Marketplace temporarily unavailable");const j=await r.json();if(active)setListings(j.items||[]);}catch(e){if(active)setError(e instanceof Error?e.message:"Unable to load");}finally{if(active)setLoading(false);}}load();return()=>{active=false};},[community]);
 useEffect(()=>{let active=true;const controller=new AbortController();const timeout=setTimeout(async()=>{try{const r=await fetch("/api/onelink/communities?q="+encodeURIComponent(search.slice(0,60)),{signal:controller.signal});if(!r.ok)throw Error("Community search unavailable");const data=await r.json();if(active)setCommunities(Array.isArray(data.items)?data.items:[])}catch{if(active)setCommunities([])}},250);return()=>{active=false;controller.abort();clearTimeout(timeout)}},[search]);
 const shown=listings.filter(x=>(category==="all"||x.type===category)&&[x.title,x.location_label,x.community_slug].join(" ").toLowerCase().includes(search.toLowerCase()));
 return <main style={{minHeight:"100vh",background:"#f7f8fc",color:"#15203b",fontFamily:"system-ui,sans-serif"}}>
 <header style={{background:"#14224b",color:"white",padding:"20px max(20px,5vw)",display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
 <strong style={{fontSize:24}}>DomisLink Property <small style={{fontSize:12,color:"#ffd34d"}}>THE DIGITAL EMPIRE</small></strong>
 <nav style={{display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}><a href="https://domislink.com" style={{color:"white"}}>All apps</a>{!publicOnly&&<><a href="/onelink/post-ad" style={{color:"#ffd34d"}}>Post an ad</a><a href="/onelink/my-ads" style={{color:"white"}}>My ads</a></>}{enquiriesEnabled&&<><a href="/onelink/enquiries" style={{color:"white"}}>Enquiries</a><a href="/api/onelink/login" style={{color:"white"}}>Sign in</a></>}</nav></header>
 <section style={{background:"linear-gradient(120deg,#182b64,#6c38b9)",color:"white",padding:"55px max(20px,8vw)"}}>
 <div style={{maxWidth:950,margin:"auto"}}><p style={{color:"#ffe175"}}>GLOBAL COMMUNITIES · PROPERTY · LOCAL SERVICES</p><h1 style={{fontSize:"clamp(30px,5vw,56px)",margin:"12px 0"}}>Find your next place. Discover your community.</h1>
 <p>Explore rentals, homes for sale, local professionals and tenant requests in one place.</p>
 <input aria-label="Search communities or listings" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search community, city or property…" style={{width:"100%",maxWidth:650,padding:17,borderRadius:12,border:0,fontSize:16,boxSizing:"border-box"}} /></div></section>
 <section style={{maxWidth:1050,margin:"auto",padding:"30px 20px"}}>
 <div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",marginBottom:20}}><label htmlFor="community-filter">Community</label><select id="community-filter" value={community} onChange={e=>{setCommunity(e.target.value);setLoading(true);setError("");}} style={{padding:12,borderRadius:10,minWidth:220}}><option value="">All communities</option>{communities.map(x=><option key={x.slug} value={x.slug}>{x.name}</option>)}{community&&!communities.some(x=>x.slug===community)&&<option value={community}>{community}</option>}</select>{community&&<a href={"/onelink/community/"+encodeURIComponent(community)}>Explore community map and storefront</a>}{community&&<button type="button" onClick={()=>{setCommunity("");setLoading(true);setError("");}}>Clear location</button>}</div>
 <div style={{display:"flex",gap:9,flexWrap:"wrap",marginBottom:25}}>{[["all","All"],["rent","Rent"],["sale","For sale"],["service","Professionals"],["tenant","Tenant requests"]].map(([key,label])=><button key={key} onClick={()=>setCategory(key)} style={{padding:"11px 18px",borderRadius:24,border:"1px solid #ddd",background:category===key?"#182b64":"white",color:category===key?"white":"#15203b",cursor:"pointer"}}>{label}</button>)}</div>
 {publicOnly&&<p role="status" style={{background:"#e8efff",padding:12,borderRadius:12}}>Public discovery release. {enquiriesEnabled?"Sign in to contact advertisers.":"Private enquiries are not activated yet."} Listing payments and agent features will follow.</p>}
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:16,marginBottom:30}}>
 {[["🏘️","Explore communities","Search recognizable local areas"],["🛠️","Find professionals","Plumbers, electricians, movers and more"],...(!publicOnly?[["📣","Become an agent","Share referrals and earn on attributed sales"],["✨","AI ad studio","Create attractive listing copy and cards"]]:[])].map(([icon,title,desc])=><article key={title} style={{background:"white",padding:22,borderRadius:16,border:"1px solid #e5e8f0"}}><div style={{fontSize:30}}>{icon}</div><h3>{title}</h3><p style={{color:"#58647b"}}>{desc}</p></article>)}</div>
 <h2>Community marketplace</h2>{loading?<p>Loading live listings…</p>:error?<p role="status">{error} Connect the Worker API to display real listings.</p>:shown.length===0?<p>No matching published listings yet. Try another search or category.</p>:<div style={{display:"grid",gap:14}}>{shown.map(x=><article key={x.id} style={{background:"white",border:"1px solid #e5e8f0",borderRadius:15,padding:22,borderLeft:"6px solid #f6c743"}}><span style={{color:"#6933a5",fontSize:13,textTransform:"uppercase"}}>{x.type}</span><h3>{x.title}</h3><p>📍 {x.location_label}</p><strong>{money(x.price)}</strong><p>{enquiriesEnabled&&<><a href={"/onelink/enquire?listing_id="+encodeURIComponent(x.id)}>Contact advertiser</a> · </>}<a href={"/onelink/community/"+encodeURIComponent(x.community_slug)}>View community</a></p></article>)}</div>}
 <p style={{marginTop:32,fontSize:13,color:"#69758a"}}>Owned and operated by DomisLink International Services Ltd. OneLink integration uses shared identity and separate marketplace permissions.</p>
 </section></main>;
}