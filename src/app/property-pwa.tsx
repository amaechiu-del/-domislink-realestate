"use client";
import {useEffect} from "react";
export default function PropertyPwa(){
 useEffect(()=>{if("serviceWorker" in navigator)navigator.serviceWorker.register("/property-sw.js",{scope:"/"}).catch(()=>{});},[]);
 return null;
}
