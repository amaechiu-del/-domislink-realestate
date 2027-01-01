"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname} from "next/navigation";
import {createInstallController} from "../../central-sdk/pwa/index.js";
import {getStorageHealth} from "../../central-sdk/pwa/storage-health.js";
type InstallController=ReturnType<typeof createInstallController>;
export default function PropertyPwa(){
 const path=usePathname();
 const controller=useRef<InstallController|null>(null),registration=useRef<ServiceWorkerRegistration|null>(null);
 const [installed,setInstalled]=useState(false),[canInstall,setCanInstall]=useState(false),[online,setOnline]=useState(true),[waiting,setWaiting]=useState(false);
 const [details,setDetails]=useState(false),[notice,setNotice]=useState(""),[storage,setStorage]=useState("");
 useEffect(()=>{
  let disposed=false;
  const media=window.matchMedia("(display-mode: standalone)");
  const onInstall=()=>{setInstalled(true);setCanInstall(false);setNotice("Property is installed on this device.")};
  const onMedia=()=>setInstalled(media.matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
  const onNetwork=()=>setOnline(navigator.onLine);
  const install=createInstallController(window);controller.current=install;
  const onPrompt=()=>{if(!disposed)setCanInstall(install.available)};
  window.addEventListener("beforeinstallprompt",onPrompt);
  window.addEventListener("appinstalled",onInstall);
  window.addEventListener("online",onNetwork);window.addEventListener("offline",onNetwork);
  media.addEventListener?.("change",onMedia);onMedia();onNetwork();
  let reg:ServiceWorkerRegistration|null=null,observed:ServiceWorker|null=null;
  const refreshWaiting=()=>{if(!disposed)setWaiting(Boolean(reg?.waiting))};
  const onUpdate=()=>{observed?.removeEventListener("statechange",refreshWaiting);observed=reg?.installing??null;observed?.addEventListener("statechange",refreshWaiting);refreshWaiting()};
  const onWorkerMessage=(event:MessageEvent)=>{
   if(disposed||!registration.current)return;
   if(event.data?.type==="PROPERTY_UPDATE_DEFERRED"){setWaiting(true);setNotice("Finish other Property tabs before applying the update.")}
   if(event.data?.type==="PROPERTY_UPDATE_READY"){setWaiting(false);setNotice("Update requested. Reload when ready; no automatic reload will occur.")}
  };
  if("serviceWorker" in navigator&&window.isSecureContext){
   navigator.serviceWorker.addEventListener("message",onWorkerMessage);
   navigator.serviceWorker.register("/property-sw.js",{scope:"/"}).then(r=>{
    if(disposed)return;reg=r;registration.current=r;r.addEventListener("updatefound",onUpdate);onUpdate();
   }).catch(()=>{if(!disposed)setNotice("App installation may be unavailable in this browser.")});
  }
  return()=>{disposed=true;install.dispose();controller.current=null;registration.current=null;
   window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstall);
   window.removeEventListener("online",onNetwork);window.removeEventListener("offline",onNetwork);
   if("serviceWorker" in navigator)navigator.serviceWorker.removeEventListener("message",onWorkerMessage);
   media.removeEventListener?.("change",onMedia);reg?.removeEventListener("updatefound",onUpdate);observed?.removeEventListener("statechange",refreshWaiting);
  }
 },[]);
 async function installApp(){
  if(!controller.current?.available){setDetails(true);setNotice("Use your browser menu and choose Install app or Add to Home Screen.");return}
  try{const choice=await controller.current.prompt();setCanInstall(controller.current.available);setNotice(choice?.outcome==="accepted"?"Installation requested. Your browser will finish it.":"You can install later from your browser menu.")}
  catch{setCanInstall(false);setDetails(true);setNotice("Use your browser menu to install Property.")}
 }
 async function showStorage(){
  setDetails(true);
  try{const s=await getStorageHealth(navigator);setStorage(!s.supported?"Storage reporting is unavailable.":s.persisted?"This browser has granted persistent storage.":"This browser may evict offline storage. Offline access is not guaranteed.")}
  catch{setStorage("Storage status is unavailable.")}
 }
 function activateUpdate(){
  const worker=registration.current?.waiting;
  if(!worker){setWaiting(false);return}
  worker.postMessage({type:"PROPERTY_ACTIVATE_UPDATE"});setNotice("Checking whether the update can be applied safely…")
 }
 // Update controls only on browsing screens, never during payment or data-entry flows.
 if(path!=="/onelink"&&path!=="/onelink/saved")return null;
 return <aside aria-label="Property app readiness" style={{background:"#edf1fa",color:"#14224b",padding:"8px 16px",fontFamily:"system-ui",fontSize:13}}>
  <div style={{maxWidth:1100,margin:"auto",display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
   <span role="status">{online?"Online":"Offline · reconnect for live listings"}{installed?" · Installed":""}</span>
   {!installed&&<button type="button" onClick={installApp} style={{border:"1px solid #52618b",borderRadius:10,padding:"7px 12px",background:"white",color:"#14224b",fontWeight:700}}>{canInstall?"Install Property now":"Install Property"}</button>}
   <button type="button" onClick={showStorage} style={{border:0,background:"transparent",textDecoration:"underline",color:"#14224b",padding:"7px 0"}}>Offline storage</button>
   {waiting&&<button type="button" onClick={activateUpdate}>Apply app update</button>}
   {notice&&<span role="status">{notice}</span>}
   {details&&<div style={{flexBasis:"100%"}}><p>{storage||"Install from your browser's menu if no prompt appears."} Only the public offline page is cached; accounts and live listings require a connection.</p><button type="button" onClick={()=>setDetails(false)}>Close</button></div>}
  </div>
 </aside>
}
