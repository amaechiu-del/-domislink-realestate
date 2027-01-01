import {test} from "node:test";
import assert from "node:assert/strict";
import {comparisonPath,comparisonFromQuery,compareIds,calculateBudget} from "../src/lib/property-planning.mjs";
test("comparison links contain only two or three distinct public identifiers",()=>{
 const path=comparisonPath(["visible","second"]);assert.equal(path,"/onelink/compare?id=visible&id=second");assert.deepEqual(comparisonFromQuery(new URL(path,"https://properties.domislink.com").search),["visible","second"]);
 for(const ids of [[],["a"],["a","a"],["a","b","c","d"],["a","../../private"],["a","x?secret"]]){assert.equal(compareIds(ids),null);assert.throws(()=>comparisonPath(ids))}
 assert.equal(comparisonFromQuery("id=a&id=b&token=secret"),null);
});
test("buyer-entered budget and costs calculated exactly; blank available is not zero",()=>{
 const input={agreed:"100000",deposit:"20000",fees:"3500",moving:"1000",reserve:"500",available:"150000"};
 assert.deepEqual(calculateBudget(input),{total:125000,available:150000,remaining:25000});
 assert.equal(calculateBudget({...input,available:"100000"}).remaining,-25000);
 assert.deepEqual(calculateBudget({...input,available:""}),{total:125000,available:null,remaining:null});
 assert.deepEqual(calculateBudget({agreed:"0",available:"0"}),{total:0,available:0,remaining:0});
});
test("invalid, negative, fractional, unsafe or blank agreed amounts rejected",()=>{
 for(const input of [{agreed:""},{agreed:"1.2"},{agreed:"10",fees:"-5"},{agreed:"9007199254740991",fees:"1"},{agreed:"0",moving:"x"},{agreed:"0",available:5}])assert.equal(calculateBudget(input),null);
});
