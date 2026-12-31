"use client";
import {useState} from "react";
import {calculateBudget} from "../../lib/property-planning.mjs";
import {money} from "../../lib/listing-ui";
const empty={agreed:"",deposit:"",fees:"",moving:"",reserve:"",available:""};
const fields:[keyof typeof empty,string][]=[["agreed","Agreed price or rent due now"],["deposit","Additional refundable deposit"],["fees","Other agreed fees"],["moving","Moving or setup costs"],["reserve","Extra reserve"],["available","My available budget (optional)"]];
export default function BudgetPlanner({advertised}:{advertised:number}){
 const [form,setForm]=useState(empty),[show,setShow]=useState(false);
 const budget=calculateBudget(form);
 return <section className="property-filter" style={{marginTop:16}} aria-label="Property budget planner"><h2>Plan your move or purchase</h2><p className="property-note">Advertised price: {money(advertised)}. Enter actual amounts agreed for your own plans; rental periods and fees are not assumed. Do not count a cost twice. Nothing is paid or saved.</p>
 {!show?<button className="property-secondary" type="button" onClick={()=>setShow(true)}>Open budget planner</button>:<>
 <div className="property-filter-grid">{fields.map(([key,label])=><label className="property-field" key={key}>{label} (NGN)<input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={16} value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder="0"/></label>)}</div>
 {budget?<div role="status"><p><strong>Estimated amount required: {money(budget.total)}</strong></p>{budget.remaining!==null&&<p>{budget.remaining>=0?"Budget remaining: "+money(budget.remaining):"Budget shortfall: "+money(-budget.remaining)}</p>}</div>:<p role="status">Enter a whole NGN agreed amount to calculate; use non-negative whole amounts.</p>}
 <div className="property-actions"><button type="button" className="property-secondary" onClick={()=>setForm(empty)}>Reset budget</button><button type="button" className="property-secondary" onClick={()=>{setForm(empty);setShow(false)}}>Close planner</button></div>
 </>}
 </section>
}
