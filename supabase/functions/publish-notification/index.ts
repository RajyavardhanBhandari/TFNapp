import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const categories=["breaking","important","radar","funding","followed_entities","personalized"];
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),url=Deno.env.get("SUPABASE_URL");
 if(!key||!url)return json({error:"Server configuration missing"},500);
 const bearer=req.headers.get("Authorization")?.replace(/^Bearer\s+/i,"");
 if(!bearer||bearer!==key)return json({error:"Unauthorized"},401);
 let input:Record<string,unknown>;try{input=await req.json();}catch{return json({error:"Invalid JSON"},400);}
 const userId=typeof input.user_id==="string"?input.user_id:"";
 const category=typeof input.category==="string"?input.category:"";
 const title=typeof input.title==="string"?input.title.trim():"";
 const body=typeof input.body==="string"?input.body.trim():"";
 const deepLink=input.deep_link;
 if(!/^[0-9a-f-]{36}$/i.test(userId)||!categories.includes(category)||!title||title.length>160||!body||body.length>1000)return json({error:"Invalid notification payload"},400);
 if(deepLink!==undefined&&deepLink!==null&&(typeof deepLink!=="string"||!deepLink.startsWith("/")||deepLink.startsWith("//")))return json({error:"deep_link must be an app-relative path"},400);
 const data=input.data&&typeof input.data==="object"&&!Array.isArray(input.data)?input.data:{};
 if(JSON.stringify(data).length>4000)return json({error:"data payload is too large"},400);
 const admin=createClient(url,key);
 const {data:created,error}=await admin.from("notifications").insert({user_id:userId,category,title,body,data,deep_link:deepLink??"/notifications"}).select("id").single();
 if(error||!created)return json({error:"Could not create notification"},500);
 const dispatch=await fetch(url+"/functions/v1/dispatch-notification",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+key,"apikey":key},body:JSON.stringify({notification_id:created.id})});
 const dispatchResult=await dispatch.json().catch(()=>({}));
 return json({notification_id:created.id,push_dispatch:dispatch.ok?dispatchResult:"queued_or_failed",in_app_created:true},201);
});
