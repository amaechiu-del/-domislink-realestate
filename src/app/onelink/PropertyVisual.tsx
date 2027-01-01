"use client";
import {useState} from "react";
type Props={kind?:string;style?:string;mode?:string;photoSrc?:string;title?:string;approved?:boolean};
export default function PropertyVisual({kind="other",style="neutral",mode,photoSrc,title,approved=true}:Props){
 const [failed,setFailed]=useState(false);
 const photo=photoSrc&&!failed;
 const chosen=style==="neutral"?kind:style,accent=mode==="curated"?"#8b5cf6":mode==="crafted"?"#0891b2":"#5274e6";
 return <figure className="property-visual" style={{margin:0,borderRadius:16,overflow:"hidden",background:"#edf2ff",color:"#152c56"}}>
  {photo?<img src={photoSrc} onError={()=>setFailed(true)} alt={"Advertiser-supplied photo: "+(title||"property")} style={{display:"block",width:"100%",height:180,objectFit:"cover"}}/>:
  <svg role="img" aria-label="Illustrative property image, not a photograph" viewBox="0 0 320 150" style={{display:"block",width:"100%",height:150}}>
   <rect width="320" height="150" fill="#e7edfb"/><circle cx="268" cy="35" r="22" fill="#fff3b0"/><rect y="116" width="320" height="34" fill="#cbdcde"/>
   {chosen==="land"?<><path d="M40 116 L124 68 218 68 285 116 Z" fill="#a2cbb2" stroke="#13806d" strokeWidth="3"/><path d="M124 68V109M218 68V109M40 116H285" stroke="#fff" strokeDasharray="6 5" strokeWidth="3"/></>:
   chosen==="commercial"?<><rect x="65" y="43" width="190" height="73" rx="5" fill={accent}/><rect x="58" y="38" width="204" height="16" rx="5" fill="#263966"/><rect x="80" y="70" width="54" height="34" fill="#b9e3f3"/><rect x="145" y="65" width="40" height="51" fill="#eff6ff"/><rect x="196" y="70" width="43" height="34" fill="#b9e3f3"/></>:
   chosen==="apartment"?<><rect x="91" y="18" width="138" height="98" rx="5" fill={accent}/>{[31,59,87].map(y=><g key={y}><rect x="108" y={y} width="23" height="18" fill="#dcecff"/><rect x="148" y={y} width="23" height="18" fill="#dcecff"/><rect x="188" y={y} width="23" height="18" fill="#dcecff"/></g>)}</>:
   <><path d="M69 62L160 20l91 42" stroke="#233963" strokeWidth="12" strokeLinejoin="round" fill="none"/><rect x="82" y="59" width="156" height="57" fill={accent}/><rect x="105" y="73" width="31" height="24" fill="#e7f6ff"/><rect x="149" y="72" width="28" height="44" fill="#fff"/><rect x="191" y="73" width="31" height="24" fill="#e7f6ff"/></>}
  </svg>}
  <figcaption style={{fontSize:12,padding:"7px 12px",fontWeight:600}}>{photo?"Advertiser-supplied photo · independently unverified":mode&&mode!=="own"?(approved?"Approved illustration · not an actual property photo":"Illustration preview · approve before saving"):"Category illustration · no property photo supplied"}</figcaption>
 </figure>
}
