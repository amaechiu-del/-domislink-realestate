"use client";
import {useEffect,useState} from "react";
import {SEARCH_KEY,readSearches,addSearch,filtersQuery} from "./property-search.mjs";
export type PropertyFilters={q:string;type:string;community:string;min_price:string;max_price:string;sort:string};
export function usePropertySearches(){
 const [rows,setRows]=useState<PropertyFilters[]>([]),[ready,setReady]=useState(false),[persistent,setPersistent]=useState(true);
 useEffect(()=>{
  try{setRows(readSearches(localStorage.getItem(SEARCH_KEY)))}catch{setPersistent(false)}
  setReady(true);
  const listener=(e:StorageEvent)=>{if(e.key===SEARCH_KEY||e.key===null)setRows(readSearches(e.key===null?null:e.newValue))};
  window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener);
 },[]);
 function write(next:PropertyFilters[]){setRows(next);try{localStorage.setItem(SEARCH_KEY,JSON.stringify(next));setPersistent(true);return true}catch{setPersistent(false);return false}}
 return {rows,ready,persistent,save:(filters:PropertyFilters)=>write(addSearch(rows,filters)),remove:(filters:PropertyFilters)=>write(rows.filter(x=>filtersQuery(x)!==filtersQuery(filters))),clear:()=>write([])};
}
