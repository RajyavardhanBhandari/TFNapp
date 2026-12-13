import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const categories=["breaking","important","radar","funding","followed_entities","personalized"];
const MAX_PUSH_PER_DAY=5;
const MAX_PUSH_PER_HOUR=2;
const MAX_SAME_CATEGORY_PER_DAY=3;
const RELEVANCE_THRESHOLD=25;

type Metadata={
  topics?:string[]; sectors?:string[]; entity_keys?:string[]; audience_roles?:string[];
  industry?:string; content_id?:number; event_id?:string;
};
function normalize(value:string){return value.toLowerCase().replace(/&/g," and ").replace(/[_-]+/g," ").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();}
function matchesAny(values:string[], targets:string[]){const normalized=values.map(normalize).filter(Boolean);return targets.some((target)=>{const needle=normalize(target);return needle&&normalized.some((value)=>value===needle||value.includes(needle)||needle.includes(value)&&value.length>3);});}
function validStringArray(value:unknown):string[]|null {
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>30||value.some(x=>typeof x!=="string"||x.trim().length===0||x.length>100))return null;
  return [...new Set(value.map(x=>(x as string).trim()))];
}
function scoreRelevance(metadata:Metadata,profile:any,interests:any[],follows:any[],hasPositiveSignal:boolean){
  let score=10;const reasons:string[]=[];
  const topics=[...(metadata.topics??[]),...(metadata.sectors??[])];
  const interestKeys=interests.map(x=>x.interest_key);
  if(topics.length&&matchesAny(interestKeys,topics)){score+=25;reasons.push("matched_explicit_interest");}
  const followedKeys=follows.flatMap(x=>[x.entity_key,x.display_name]);
  const followedTargets=[...(metadata.entity_keys??[]),...(metadata.topics??[]),...(metadata.sectors??[])];
  if(followedTargets.length&&matchesAny(followedKeys,followedTargets)){score+=30;reasons.push("matched_radar_follow");}
  const roles=metadata.audience_roles??[];
  if(roles.length&&profile?.role&&matchesAny([String(profile.role)],roles)){score+=20;reasons.push("matched_user_role");}
  if(metadata.industry&&profile?.industry&&matchesAny([String(profile.industry)],[metadata.industry])){score+=10;reasons.push("matched_industry");}
  if(hasPositiveSignal){score+=10;reasons.push("positive_content_engagement");}
  return {score:Math.max(0,Math.min(100,score)),reasons};
}

Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),url=Deno.env.get("SUPABASE_URL");
 if(!key||!url)return json({error:"Server configuration missing"},500);
 const bearer=req.headers.get("Authorization")?.replace(/^Bearer\\s+/i,"");
 if(!bearer||bearer!==key)return json({error:"Unauthorized"},401);
 let input:Record<string,unknown>;try{input=await req.json();}catch{return json({error:"Invalid JSON"},400);}
 const userId=typeof input.user_id==="string"?input.user_id:"";
 const category=typeof input.category==="string"?input.category:"";
 const title=typeof input.title==="string"?input.title.trim():"";
 const body=typeof input.body==="string"?input.body.trim():"";
 if(!/^[0-9a-f-]{36}$/i.test(userId)||!categories.includes(category)||!title||title.length>160||!body||body.length>1000)return json({error:"Invalid notification payload"},400);
 const deepLink=input.deep_link;
 if(deepLink!==undefined&&deepLink!==null&&(typeof deepLink!=="string"||!deepLink.startsWith("/")||deepLink.startsWith("//")))return json({error:"deep_link must be an app-relative path"},400);
 const raw=input.data&&typeof input.data==="object"&&!Array.isArray(input.data)?input.data as Record<string,unknown>:{};
 if(JSON.stringify(raw).length>4000)return json({error:"data payload is too large"},400);
 const topics=validStringArray(raw.topics),sectors=validStringArray(raw.sectors),entityKeys=validStringArray(raw.entity_keys),audienceRoles=validStringArray(raw.audience_roles);
 if(!topics||!sectors||!entityKeys||!audienceRoles)return json({error:"Invalid event metadata arrays"},400);
 const contentId=typeof raw.content_id==="number"&&Number.isSafeInteger(raw.content_id)&&raw.content_id>0?raw.content_id:undefined;
 const metadata:Metadata={topics,sectors,entity_keys:entityKeys,audience_roles:audienceRoles,industry:typeof raw.industry==="string"?raw.industry:undefined,content_id:contentId,event_id:typeof raw.event_id==="string"?raw.event_id:undefined};
 const dedupeInput=typeof input.dedupe_key==="string"?input.dedupe_key.trim():"";
 const dedupeKey=(dedupeInput||metadata.event_id||(contentId?category+":content:"+contentId:"")).slice(0,160)||null;
 const importance=input.importance==="breaking"||category==="breaking"?"breaking":input.importance==="high"||category==="important"?"high":"normal";
 const admin=createClient(url,key);

 if(dedupeKey){
   const {data:existing}=await admin.from("notifications").select("id,delivery_decision").eq("user_id",userId).eq("dedupe_key",dedupeKey).maybeSingle();
   if(existing)return json({duplicate:true,notification_id:existing.id,delivery_decision:existing.delivery_decision},200);
 }
 const [{data:profile},{data:interests},{data:follows},{data:preference}] = await Promise.all([
   admin.from("profiles").select("role,industry,personalization_consent").eq("id",userId).maybeSingle(),
   admin.from("user_interests").select("interest_type,interest_key").eq("user_id",userId),
   admin.from("user_radar_follows").select("entity_type,entity_key,display_name").eq("user_id",userId),
   admin.from("notification_preferences").select("in_app_enabled,push_enabled").eq("user_id",userId).eq("category",category).maybeSingle()
 ]);
 let hasPositiveSignal=false;
 if(profile?.personalization_consent===true&&contentId){
   const {data:signals}=await admin.from("user_content_signals").select("signal_type,created_at").eq("user_id",userId).eq("content_id",contentId).eq("is_active",true).in("signal_type",["right_swipe","article_opened"]).order("created_at",{ascending:false}).limit(1);
   hasPositiveSignal=Boolean(signals?.length);
 }
 const relevance=scoreRelevance(metadata,profile,interests??[],follows??[],hasPositiveSignal);
 const targeted=Boolean(topics.length||sectors.length||entityKeys.length||audienceRoles.length||metadata.industry);
 const inAppEnabled=preference?.in_app_enabled!==false,pushEnabled=preference?.push_enabled!==false;
 let decision:"send_now"|"push_only"|"in_app_only"|"suppressed"="send_now";
 let decisionReason="eligible";
 if(!inAppEnabled&&!pushEnabled){decision="suppressed";decisionReason="both_channels_disabled";}
 else if(targeted&&importance!=="breaking"&&relevance.score<RELEVANCE_THRESHOLD){decision="suppressed";decisionReason="below_relevance_threshold";}
 else {
   const now=Date.now(),day=new Date(now-24*60*60*1000).toISOString(),hour=new Date(now-60*60*1000).toISOString();
   const [daily,hourly,sameCategory]=await Promise.all([
     admin.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",userId).gte("created_at",day).in("delivery_decision",["send_now","push_only"]),
     admin.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",userId).gte("created_at",hour).in("delivery_decision",["send_now","push_only"]),
     admin.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",userId).eq("category",category).gte("created_at",day).in("delivery_decision",["send_now","push_only"])
   ]);
   const capped=importance!=="breaking"&&((daily.count??0)>=MAX_PUSH_PER_DAY||(hourly.count??0)>=MAX_PUSH_PER_HOUR||(sameCategory.count??0)>=MAX_SAME_CATEGORY_PER_DAY);
   if(capped){decision=inAppEnabled?"in_app_only":"suppressed";decisionReason="frequency_or_category_cap";}
   else if(!pushEnabled){decision="in_app_only";decisionReason="push_disabled_by_preference";}
   else if(!inAppEnabled){decision="push_only";decisionReason="in_app_disabled_by_preference";}
 }
 const {data:created,error}=await admin.from("notifications").insert({
   user_id:userId,category,title,body,data:raw,deep_link:deepLink??"/notifications",importance,
   relevance_score:relevance.score,relevance_reasons:relevance.reasons,dedupe_key:dedupeKey,
   delivery_decision:decision,decision_reason:decisionReason,
   push_status:decision==="send_now"||decision==="push_only"?"pending":"skipped"
 }).select("id").single();
 if(error?.code==="23505"&&dedupeKey)return json({duplicate:true,delivery_decision:"suppressed"},200);
 if(error||!created)return json({error:"Could not create notification"},500);
 let pushDispatch:unknown=null;
 if(decision==="send_now"||decision==="push_only"){
   const dispatch=await fetch(url+"/functions/v1/dispatch-notification",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+key,"apikey":key},body:JSON.stringify({notification_id:created.id})});
   pushDispatch=await dispatch.json().catch(()=>({status:"unknown"}));
 }
 return json({notification_id:created.id,in_app_created:decision==="send_now"||decision==="in_app_only",push_dispatch:pushDispatch,importance,relevance_score:relevance.score,relevance_reasons:relevance.reasons,delivery_decision:decision,decision_reason:decisionReason},201);
});
