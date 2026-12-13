import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),url=Deno.env.get("SUPABASE_URL");
 if(!key||!url)return json({error:"Server configuration missing"},500);
 const bearer=req.headers.get("Authorization")?.replace(/^Bearer\\s+/i,"");
 if(!bearer||bearer!==key)return json({error:"Unauthorized"},401);
 let body:{notification_id?:string};try{body=await req.json();}catch{return json({error:"Invalid JSON"},400);}
 if(!body.notification_id||!/^[0-9a-f-]{36}$/i.test(body.notification_id))return json({error:"notification_id is required"},400);
 const admin=createClient(url,key);
 const {data:n,error}=await admin.from("notifications").select("id,user_id,category,title,body,data,deep_link,push_status,delivery_decision").eq("id",body.notification_id).maybeSingle();
 if(error||!n)return json({error:"Notification not found"},404);
 if(n.push_status==="sent")return json({status:"already_sent"});
 if(n.delivery_decision!=="send_now"&&n.delivery_decision!=="push_only")return json({status:"skipped_by_intelligence",delivery_decision:n.delivery_decision});
 const {data:p}=await admin.from("notification_preferences").select("push_enabled").eq("user_id",n.user_id).eq("category",n.category).maybeSingle();
 if(p?.push_enabled===false){await admin.from("notifications").update({push_status:"skipped",push_error:null}).eq("id",n.id);return json({status:"skipped_by_preference"});}
 const {data:devices,error:dError}=await admin.from("push_devices").select("id,expo_push_token").eq("user_id",n.user_id).is("disabled_at",null);
 if(dError)return json({error:"Unable to load devices"},500);
 if(!devices?.length){await admin.from("notifications").update({push_status:"skipped",push_error:null}).eq("id",n.id);return json({status:"no_active_devices"});}
 const messages=devices.map((d)=>({to:d.expo_push_token,sound:"default",title:n.title,body:n.body,data:{...(n.data??{}),deepLink:n.deep_link??"/notifications",notificationId:n.id},channelId:"default"}));
 const expoToken=Deno.env.get("EXPO_ACCESS_TOKEN");let ok=true;const errors:string[]=[];
 for(let i=0;i<messages.length;i+=100){const res=await fetch("https://exp.host/--/api/v2/push/send",{method:"POST",headers:{"Content-Type":"application/json",...(expoToken?{Authorization:`Bearer ${expoToken}`}:{})},body:JSON.stringify(messages.slice(i,i+100))});if(!res.ok){ok=false;errors.push(`Expo HTTP ${res.status}`);continue;}const result=await res.json();for(const ticket of result.data??[]){if(ticket.status!=="ok"){ok=false;errors.push(ticket.message??ticket.details?.error??"Push rejected");}}}
 const {error:uError}=await admin.from("notifications").update({push_status:ok?"sent":"failed",push_sent_at:ok?new Date().toISOString():null,push_error:ok?null:errors.slice(0,3).join("; ").slice(0,500)}).eq("id",n.id);
 if(uError)return json({error:"Push dispatched but status update failed"},500);
 return json({status:ok?"sent":"failed",devices:devices.length,errors:errors.slice(0,3)},ok?200:502);
});