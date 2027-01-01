"use client";
import {useEffect,useState} from "react";
import {SAVED_KEY,readSavedIds,toggleSavedId} from "./saved-listings.mjs";
export function useSavedListings(){
 const [ids,setIds]=useState<string[]>([]),[ready,setReady]=useState(false),[persistent,setPersistent]=useState(true);
 useEffect(()=>{
  try{setIds(readSavedIds(localStorage.getItem(SAVED_KEY)))}catch{setPersistent(false)}
  setReady(true);
  const onStorage=(e:StorageEvent)=>{if(e.key===SAVED_KEY||e.key===null)setIds(readSavedIds(e.newValue))};
  window.addEventListener("storage",onStorage);return()=>window.removeEventListener("storage",onStorage);
 },[]);
 function update(next:string[]){setIds(next);try{localStorage.setItem(SAVED_KEY,JSON.stringify(next));setPersistent(true)}catch{setPersistent(false)}}
 return {ids,ready,persistent,toggle:(id:string)=>update(toggleSavedId(ids,id)),clear:()=>update([])};
}
