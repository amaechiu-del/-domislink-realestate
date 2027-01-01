import assert from "node:assert/strict";
import {test} from "node:test";
import {inspectPrivateEcosystem,approvedEmailConsent} from "../cloudflare/property-central-operations.js";
const token="fixture.jwt.token",client="property-client";
function fixture({registryStatus=200,commStatus=200,registryRecord={}}={}){
 const calls=[];
 const env={PROPERTY_PRIVATE_ECOSYSTEM_ENABLED:"true",CENTRAL_REGISTRY_ENABLED:"true",CENTRAL_REGISTRY_SERVICE_ID:"domislink-property",CENTRAL_COMMUNICATIONS_ENABLED:"true",CENTRAL_COMMUNICATIONS_APP_ID:"domislink-property",CENTRAL_COMMUNICATIONS_AUDIENCE:"approved",MARKETPLACE_SSO_ENABLED:"true",ONELINK_ISSUER:"https://sso.domislink.com",ONELINK_AUDIENCE:client,CENTRAL_PAY_ENABLED:"false",
 REGISTRY:{fetch:async r=>{calls.push(r);assert.equal(r.method,"GET");assert.equal(new URL(r.url).pathname,"/v1/services/domislink-property");assert.equal(r.headers.get("Authorization"),"Bearer "+token);return Response.json({service:{id:"domislink-property",repository:"amaechiu-del/-domislink-realestate",base_url:"https://properties.domislink.com",lifecycle:"ready",environment:"production",...registryRecord}}, {status:registryStatus})}},
 COMMUNICATIONS:{fetch:async r=>{calls.push(r);assert.equal(new URL(r.url).pathname,"/v1/email/consent/preflight");assert.equal(r.method,"POST");assert.deepEqual(await r.json(),{app:"domislink-property",channel:"email",audience:"approved"});return Response.json({app:"domislink-property",audience:"approved",total:3,eligible:2,unsubscribed:1,addresses:["private"]},{status:commStatus})}},
 PAY:{fetch:()=>{throw Error("no payment call")}}
 };return {env,calls};
}
test("private operations default off and cannot touch central services", async()=>{
 const {env,calls}=fixture();env.PROPERTY_PRIVATE_ECOSYSTEM_ENABLED="false";assert.deepEqual(await inspectPrivateEcosystem(env,token),{enabled:false});assert.equal((await approvedEmailConsent(env,token)).verified,false);assert.equal(calls.length,0)
});
test("existing Registry record verification, no identity/payment or communications claim",async()=>{
 const {env,calls}=fixture();const report=await inspectPrivateEcosystem(env,token);
 assert.deepEqual(report.registry,{configured:true,verified:true});assert.deepEqual(report.identity,{configured:true,verified:false});assert.deepEqual(report.communications,{configured:true,verified:false});assert.deepEqual(report.payments,{configured:false,verified:false});assert.equal(calls.length,1);assert.equal(report.authenticatedLoginVerified,false);assert.doesNotMatch(JSON.stringify(report),/property-client|fixture.jwt.token|approved/)
});
test("reject opaque or failed Registry credential before Communications",async()=>{
 for(const registryStatus of [401,403,503]){
  const {env,calls}=fixture({registryStatus});assert.equal((await approvedEmailConsent(env,token)).verified,false);assert.equal(calls.length,1);
 }
 const {env,calls}=fixture();assert.equal((await approvedEmailConsent(env,"A".repeat(43))).verified,false);assert.equal(calls.length,0);
});
test("wrong Registry record is not ready",async()=>{
 const {env,calls}=fixture({registryRecord:{base_url:"https://other.example"}});assert.equal((await approvedEmailConsent(env,token)).verified,false);assert.equal(calls.length,1);
});
test("approved fixed audience preflight returns only boolean, no addresses or counts",async()=>{
 const {env,calls}=fixture();assert.deepEqual(await approvedEmailConsent(env,token),{verified:true});assert.equal(calls.length,2);
 const e=fixture({commStatus:403});assert.deepEqual(await approvedEmailConsent(e.env,token),{verified:false,reason:"communications_unverified"});
});
