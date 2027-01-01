import {test} from 'node:test';import assert from 'node:assert/strict';
import {BUDGET_PREFS_KEY,budgetTranslator,createBudgetPreferences,formatBudgetAmount,DEFAULT_BUDGET_SELECTION} from '../src/lib/property-budget-preferences.mjs';
import {calculateBudget} from '../src/lib/property-planning.mjs';
test('browser locale resolves reviewed planner labels but does not infer a currency',async()=>{
 const x=createBudgetPreferences(null,['fr-CA','en']);const s=await x.controller.get();
 assert.equal(s.locale,'fr');assert.equal(s.currency,'NGN');assert.equal(budgetTranslator(s.locale)('currency'),'Devise de planification');assert.equal(x.isPersistent(),false);
});
test('explicit choices survive reload and only two non-sensitive preference fields are stored',async()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const x=createBudgetPreferences(storage,['en']);
 await Promise.all([x.controller.set({locale:'es'}),x.controller.set({currency:'EUR'})]);assert.deepEqual(JSON.parse(m.get(BUDGET_PREFS_KEY)),{locale:'es',currency:'EUR'});
 const s=await createBudgetPreferences(storage,['en']).controller.get();assert.equal(s.locale,'es');assert.equal(s.currency,'EUR');assert.match(formatBudgetAmount(1250,s),/EUR/);assert.equal(calculateBudget({agreed:'1000',fees:'250'}).total,1250);
});
test('unsupported storage and currencies are safe and no conversion or payment occurs',async()=>{
 const m=new Map([[BUDGET_PREFS_KEY,JSON.stringify({locale:'fake',currency:'ZZZ',account:'private',budget:'9000'})]]);
 const storage={getItem:k=>m.get(k),setItem:(k,v)=>{throw Error('blocked')}};
 const p=createBudgetPreferences(storage,['es']);assert.equal((await p.controller.get()).currency,'NGN');await assert.rejects(p.controller.set({currency:'ZZZ'}));const s=await p.controller.set({currency:'USD'});assert.equal(s.currency,'USD');assert.equal(p.isPersistent(),false);assert.match(formatBudgetAmount(2000,s),/USD/);assert.throws(()=>formatBudgetAmount(2.5,s));assert.equal(DEFAULT_BUDGET_SELECTION.currency,'NGN');
});
