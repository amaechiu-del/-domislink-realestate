"use client";
import {useEffect,useRef,useState} from "react";
import {calculateBudget} from "../../lib/property-planning.mjs";
import {money} from "../../lib/listing-ui";
import {budgetTranslator,createBudgetPreferences,DEFAULT_BUDGET_SELECTION,formatBudgetAmount,LANGUAGES,CURRENCIES} from "../../lib/property-budget-preferences.mjs";
const empty={agreed:"",deposit:"",fees:"",moving:"",reserve:"",available:""};
const fields=Object.keys(empty) as (keyof typeof empty)[];
type Selection=typeof DEFAULT_BUDGET_SELECTION;
function checkedSelection(value:unknown):Selection{
 if(!value||typeof value!=="object"||!("locale" in value)||!("currency" in value)||!LANGUAGES.some(x=>x.id===value.locale)||!CURRENCIES.includes(String(value.currency)))throw Error("Unavailable planner preferences");
 return value as Selection;
}
export default function BudgetPlanner({advertised}:{advertised:number}){
 const [form,setForm]=useState(empty),[show,setShow]=useState(false),[selection,setSelection]=useState(DEFAULT_BUDGET_SELECTION),[persistent,setPersistent]=useState(false),[ready,setReady]=useState(false);
 const pref=useRef<ReturnType<typeof createBudgetPreferences>|null>(null);
 useEffect(()=>{let live=true;let storage:Storage|undefined;try{storage=window.localStorage}catch{}
  const instance=createBudgetPreferences(storage,[...(navigator.languages||[navigator.language])]);pref.current=instance;instance.controller.get().then(value=>{if(live){setSelection(checkedSelection(value));setPersistent(instance.isPersistent());setReady(true)}}).catch(()=>{if(live)setReady(true)});
  return()=>{live=false;pref.current=null};
 },[]);
 const t=budgetTranslator(selection.locale),budget=calculateBudget(form),hasAmounts=fields.some(key=>form[key]!==''),[changing,setChanging]=useState(false);
 async function change(patch:{locale?:string;currency?:string}){const current=pref.current;if(!current||changing||patch.currency&&hasAmounts)return;setChanging(true);try{setSelection(checkedSelection(await current.controller.set(patch)));setPersistent(current.isPersistent())}catch{setPersistent(false)}finally{setChanging(false)}}
 return <section className="property-filter" style={{marginTop:16}} aria-label={t("title")} lang={selection.locale} dir={selection.direction}>
 <h2>{t("title")}</h2><p className="property-note">{t("advertised",{amount:money(advertised)})} {t("intro")}</p>
 <div className="property-filter-grid">
 <label className="property-field">{t("language")}<select value={selection.locale} disabled={!ready||changing} onChange={e=>void change({locale:e.target.value})}>{LANGUAGES.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label className="property-field">{t("currency")}<select value={selection.currency} disabled={!ready||changing||hasAmounts} onChange={e=>void change({currency:e.target.value})}>{CURRENCIES.map(code=><option key={code} value={code}>{code}</option>)}</select></label>
 </div><p className="property-note">{t("currencyNote")} {ready&&t(persistent?"saved":"session")}</p>
 {!show?<button className="property-secondary" type="button" onClick={()=>setShow(true)}>{t("open")}</button>:<>
 <div className="property-filter-grid">{fields.map(key=><label className="property-field" key={key}>{t(key)} ({selection.currency})<input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={16} value={form[key]} disabled={!ready||changing} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder="0"/></label>)}</div>
 {budget?<div role="status"><p><strong>{t("required",{amount:formatBudgetAmount(budget.total,selection)})}</strong></p>{budget.remaining!==null&&<p>{t(budget.remaining>=0?"remaining":"shortfall",{amount:formatBudgetAmount(Math.abs(budget.remaining),selection)})}</p>}</div>:<p role="status">{t("invalid")}</p>}
 <div className="property-actions"><button type="button" className="property-secondary" onClick={()=>setForm(empty)}>{t("reset")}</button><button type="button" className="property-secondary" onClick={()=>{setForm(empty);setShow(false)}}>{t("close")}</button></div>
 </>}
 </section>
}
