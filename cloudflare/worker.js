import {propertyWorkspace,decorateListings} from './property-workspace.js';
import {searchListings,getPublicListing} from "./listing-discovery.js";
import {verifyCommunicationsPayment} from "./communications-paystack.js";
import {communicationsBilling} from "./communications-billing.js";
import {sendApprovedVoice} from "./whatsapp-voice-outbound.js";
import {sendApprovedReply} from "./whatsapp-outbound.js";
import {agentInbox,agentDraft,agentDecision} from "./agent-command.js";
import {listReplyDrafts,createReplyDraft,reviewReplyDraft} from "./voice-reviews.js";
import {runVoiceSchedule} from "./voice-scheduler.js";
import {enqueueVoiceJobs,drainVoiceJobs} from "./voice-jobs.js";
import {processVoice,voiceReadiness} from "./voice-processor.js";
import {verifyChallenge,receiveWhatsApp} from "./whatsapp-gateway.js";
import {submitEnquiry,myEnquiries} from "./enquiries.js";
import {communityDetail,nearbyCommunities} from "./community-discovery.js";
import {inspectOneLink} from "./onelink-discovery.js";
import {paystackWebhook} from "./paystack-webhook.js";
import {createDraft,listMyDrafts,updateDraft,renewListing} from "./drafts.js";
import {initializeCheckout,verifyCheckout,paymentStatus,reconcilePayment} from "./payments.js";
import { quote,readQuoteInput } from "./pricing.js";
import { verifyOneLinkToken } from "./one-link-identity.js";
const publicReads=new Set(["/api/health","/api/ready","/api/public-ready","/api/listings","/api/listings/detail","/api/communities","/api/communities/detail","/api/communities/nearby"]);
const enquiryReads=new Set(["/api/me","/api/auth/readiness","/api/enquiries/mine"]);
const json=(data,status=200,origin="")=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","access-control-allow-origin":origin,"vary":"Origin","cache-control":"no-store"}});
export default {async fetch(req,env){
 const url=new URL(req.url),origin=req.headers.get("Origin")||"",allowed=origin===env.APP_ORIGIN?origin:"";
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"access-control-allow-origin":allowed,"access-control-allow-methods":"GET, POST, PATCH, OPTIONS","access-control-allow-headers":"Content-Type, Authorization","vary":"Origin"}});
 if(url.pathname==='/api/property-workspace'){if(req.method!=='GET'&&origin&&!allowed)return json({error:'Origin not allowed'},403,'');return propertyWorkspace(req,env)}
 // Public launch is fail-closed. Commercial and communications routes require a separately reviewed full release.
 if(env.MARKETPLACE_RELEASE_MODE!=="full"){
  const isRead=req.method==="GET";
  const allowedPublic=isRead&&(publicReads.has(url.pathname)||(env.MARKETPLACE_SSO_ENABLED==="true"&&["/api/me","/api/auth/readiness"].includes(url.pathname)));
  const allowedQuote=req.method==="POST"&&url.pathname==="/api/pricing/quote"&&origin===env.APP_ORIGIN&&!!allowed&&env.MARKETPLACE_RELEASE_MODE==="public-browse";
  const allowedEnquiry=env.MARKETPLACE_ENQUIRIES_ENABLED==="true"&&((isRead&&enquiryReads.has(url.pathname))||(req.method==="POST"&&url.pathname==="/api/enquiries"));
  if(!allowedPublic&&!allowedEnquiry&&!allowedQuote)return json({error:"This service is not enabled for the public marketplace release"},403,allowed);
 }
 if(url.pathname==="/api/public-ready"&&req.method==="GET"){
  if(!env.DB)return json({ready:false,reason:"D1 binding missing"},503,allowed);
  try{
   await env.DB.prepare("SELECT l.id,l.title,l.price,l.type,l.status,l.expires_at,l.created_at,l.location_label,c.slug,c.name,c.latitude,c.longitude,c.city_name,c.state_name,c.country_code,c.verified FROM listings l JOIN communities c ON c.id=l.community_id WHERE 1=0").all();
   if(env.MARKETPLACE_ENQUIRIES_ENABLED==="true")await env.DB.prepare("SELECT id,listing_id,sender_subject,status FROM listing_enquiries WHERE 1=0").all();
   return json({ready:true,service:"domislinker-marketplace",release:env.MARKETPLACE_RELEASE_MODE==="full"?"full":"public-browse",enquiries_enabled:env.MARKETPLACE_ENQUIRIES_ENABLED==="true"},200,allowed);
  }catch{return json({ready:false,reason:"Marketplace database schema unavailable"},503,allowed)}
 }
 if(url.pathname==="/api/communications/paystack/verify"&&req.method==="POST")return verifyCommunicationsPayment(req,env);
 if(url.pathname==="/api/communications/billing"&&req.method==="GET")return communicationsBilling(req,env);
 if(url.pathname==="/api/whatsapp/send-approved-voice"&&req.method==="POST")return sendApprovedVoice(req,env);
 if(url.pathname==="/api/whatsapp/send-approved"&&req.method==="POST")return sendApprovedReply(req,env);
 if(url.pathname==="/api/agents/inbox"&&req.method==="GET")return agentInbox(req,env);
 if(url.pathname==="/api/agents/drafts"&&req.method==="POST")return agentDraft(req,env);
 if(url.pathname==="/api/agents/reviews"&&req.method==="POST")return agentDecision(req,env);
 if(url.pathname==="/api/voice/reviews"&&req.method==="GET")return listReplyDrafts(req,env);
 if(url.pathname==="/api/voice/reviews"&&req.method==="POST")return createReplyDraft(req,env);
 if(url.pathname==="/api/voice/reviews/decision"&&req.method==="POST")return reviewReplyDraft(req,env);
 if(url.pathname==="/api/voice/jobs/enqueue"&&req.method==="POST")return enqueueVoiceJobs(req,env);
 if(url.pathname==="/api/voice/jobs/drain"&&req.method==="POST")return drainVoiceJobs(req,env);
 if(url.pathname==="/api/voice/readiness"&&req.method==="GET")return voiceReadiness(env);
 if(url.pathname==="/api/voice/process"&&req.method==="POST")return processVoice(req,env);
 if(url.pathname==="/api/whatsapp/webhook"&&req.method==="GET")return verifyChallenge(req,env);
 if(url.pathname==="/api/whatsapp/webhook"&&req.method==="POST")return receiveWhatsApp(req,env);
 if(url.pathname==="/api/payments/webhook"&&req.method==="POST")return paystackWebhook(req,env);
 if(origin&&!allowed&&req.method!=="GET"&&req.method!=="HEAD"&&req.method!=="OPTIONS")return json({error:"Origin not allowed"},403,"");
 if(url.pathname==="/api/communities/detail"&&req.method==="GET")return communityDetail(req,env);
 if(url.pathname==="/api/communities/nearby"&&req.method==="GET")return nearbyCommunities(req,env);
 if(url.pathname==="/api/enquiries"&&req.method==="POST")return submitEnquiry(req,env);
 if(url.pathname==="/api/enquiries/mine"&&req.method==="GET")return myEnquiries(req,env);
 if(url.pathname==="/api/communities"&&req.method==="GET"){
  const search=(url.searchParams.get("q")||"").trim().slice(0,60);
  try{const r=await env.DB.prepare("SELECT slug,name,city_name,state_name,country_code,latitude,longitude FROM communities WHERE verified=1 AND name LIKE ? ORDER BY name LIMIT 30").bind("%"+search.replace(/[\\%_]/g,"")+"%").all();return json({items:r.results||[]},200,allowed)}catch{return json({error:"Communities unavailable"},503,allowed)}
 }
 if(url.pathname==="/api/listings/drafts"&&req.method==="POST")return createDraft(req,env,allowed);
 if(url.pathname==="/api/listings/drafts"&&req.method==="PATCH")return updateDraft(req,env,allowed);
 if(url.pathname==="/api/listings/renew"&&req.method==="POST")return renewListing(req,env,allowed);
 if(url.pathname==="/api/listings/mine"&&req.method==="GET")return listMyDrafts(req,env,allowed);
 if(url.pathname==="/api/auth/readiness"&&req.method==="GET"){
  const report=await inspectOneLink(env);
  return json({ready:report.configured&&report.pkce_s256_supported===true,issuer:env.ONELINK_ISSUER||null,discovery:report.configured,pkce_s256_supported:report.pkce_s256_supported===true,reason:report.reason||null},200,allowed);
 }
 if(url.pathname==="/api/health"&&req.method==="GET")return json({ok:true,service:"domislinker-marketplace"},200,allowed);
 if(url.pathname==="/api/ready"&&req.method==="GET"){
  if(!env.DB)return json({ready:false,reason:"D1 binding missing"},503,allowed);
  try{
   const tables=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('communities','listings','payments','commission_ledger','payment_adjustments','commission_adjustments','adjustment_reviews')").all();
   const found=new Set((tables.results||[]).map(x=>x.name));
   const missing=["communities","listings","payments","commission_ledger","payment_adjustments","commission_adjustments","adjustment_reviews"].filter(x=>!found.has(x));
   if(missing.length)return json({ready:false,reason:"Database schema incomplete",missing},503,allowed);
   const cols=await env.DB.prepare("PRAGMA table_info(listings)").all();
   if(!(cols.results||[]).some(x=>x.name==="renewal_of_id"))return json({ready:false,reason:"Renewal migration missing"},503,allowed);
   const locationCols=await env.DB.prepare("PRAGMA table_info(communities)").all();
   if(!["country_code","city_name","latitude","longitude","verified"].every(k=>(locationCols.results||[]).some(x=>x.name===k)))return json({ready:false,reason:"Community hierarchy migration missing"},503,allowed);
   const enquiryTables=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='listing_enquiries'").all();
   if(!(enquiryTables.results||[]).length)return json({ready:false,reason:"Enquiry migration missing"},503,allowed);
   const paymentCols=await env.DB.prepare("PRAGMA table_info(payments)").all();
   const paymentFields=new Set((paymentCols.results||[]).map(x=>x.name));
   const missingPaymentFields=["duration_days","featured","fulfilled_at"].filter(x=>!paymentFields.has(x));
   if(missingPaymentFields.length)return json({ready:false,reason:"Payment migration missing",missing:missingPaymentFields},503,allowed);
   const indices=await env.DB.prepare("PRAGMA index_list(payments)").all();
   if(!(indices.results||[]).some(x=>x.name==="uq_listing_outstanding_payment"))return json({ready:false,reason:"Payment uniqueness migration missing"},503,allowed);
   return json({ready:true,service:"domislinker-marketplace",database:"connected"},200,allowed);
  }catch{return json({ready:false,reason:"Database query failed"},503,allowed)}
 }
 if(url.pathname==="/api/payments/reconcile"&&req.method==="POST")return reconcilePayment(req,env,allowed);
 if(url.pathname==="/api/payments/status"&&req.method==="GET")return paymentStatus(req,env,allowed);
 if(url.pathname==="/api/payments/initialize"&&req.method==="POST")return initializeCheckout(req,env,allowed);
 if(url.pathname==="/api/payments/verify"&&req.method==="POST")return verifyCheckout(req,env,allowed);
 if(url.pathname==="/api/pricing/quote"&&req.method==="POST"){
  if(!allowed)return json({error:"Origin not allowed"},403,"");
  const parsed=await readQuoteInput(req);if(parsed.status!==200)return json({error:parsed.error},parsed.status,allowed);
  return json({quote:quote(parsed.input),status:"estimate_only",checkout_enabled:false},200,allowed)
 }
 if(url.pathname==="/api/me"&&req.method==="GET"){
  const auth=req.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer "))return json({error:"Authentication required"},401,allowed);
  if(!env.ONELINK_AUDIENCE||!env.ONELINK_ISSUER)return json({error:"Identity service not configured"},503,allowed);
  try{const identity=await verifyOneLinkToken(auth.slice(7),env);return json({subject:identity.subject,issuer:env.ONELINK_ISSUER},200,allowed)}
  catch{return json({error:"Invalid or expired credentials"},401,allowed)}
 }
 if(url.pathname==="/api/listings"&&req.method==="GET"){
  const result=await searchListings(env.DB,url.searchParams);if(result.status===200&&Array.isArray(result.data.items))result.data.items=await decorateListings(env,result.data.items);return json(result.data,result.status,allowed);
 }
 if(url.pathname==="/api/listings/detail"&&req.method==="GET"){
  const result=await getPublicListing(env.DB,url.searchParams);if(result.status===200&&result.data.listing)[result.data.listing]=await decorateListings(env,[result.data.listing],{detail:true});return json(result.data,result.status,allowed);
 }
 if(req.method==="POST"&&url.pathname==="/api/listings")return json({error:"Paid publication is not yet enabled"},403,allowed);
 return json({error:"Not found"},404,allowed);
},async scheduled(event,env,ctx){if(env.MARKETPLACE_RELEASE_MODE==="full")ctx.waitUntil(runVoiceSchedule(env));}};