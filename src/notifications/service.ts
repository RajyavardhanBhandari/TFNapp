import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { supabase } from '../lib/supabase';

export const NOTIFICATION_CATEGORIES = [
 {key:'breaking',label:'Breaking news',description:'Major startup and business developments.'},
 {key:'important',label:'Important stories',description:'TFN editorial picks and important coverage.'},
 {key:'radar',label:'Radar updates',description:'Updates related to topics and sectors you follow.'},
 {key:'funding',label:'Funding',description:'Funding rounds and investor activity.'},
 {key:'followed_entities',label:'Followed entities',description:'Updates about companies, founders and investors you follow.'},
 {key:'personalized',label:'Personalized picks',description:'Stories selected from your reading preferences.'},
] as const;
export type NotificationCategory=typeof NOTIFICATION_CATEGORIES[number]['key'];
export type NotificationItem={id:string;category:NotificationCategory;title:string;body:string;data:Record<string,unknown>;deep_link:string|null;created_at:string;read_at:string|null};
export type NotificationPreference={category:NotificationCategory;in_app_enabled:boolean;push_enabled:boolean};
function db(){if(!supabase)throw new Error('Account services are not configured.');return supabase;}
async function currentUser(){const {data,error}=await db().auth.getUser();if(error)throw error;if(!data.user)throw new Error('Sign in to manage notifications.');return data.user;}
export async function getNotifications():Promise<NotificationItem[]>{const user=await currentUser();const {data,error}=await db().from('notifications').select('id,category,title,body,data,deep_link,created_at,read_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(50);if(error)throw error;return (data??[]) as NotificationItem[];}
export async function markNotificationRead(id:string){const user=await currentUser();const {error}=await db().from('notifications').update({read_at:new Date().toISOString()}).eq('id',id).eq('user_id',user.id).is('read_at',null);if(error)throw error;}
export async function markAllNotificationsRead(){const user=await currentUser();const {error}=await db().from('notifications').update({read_at:new Date().toISOString()}).eq('user_id',user.id).is('read_at',null);if(error)throw error;}
export async function getNotificationPreferences():Promise<NotificationPreference[]>{const user=await currentUser();const {data,error}=await db().from('notification_preferences').select('category,in_app_enabled,push_enabled').eq('user_id',user.id);if(error)throw error;const saved=new Map((data??[]).map((row)=>[row.category,row]));return NOTIFICATION_CATEGORIES.map(({key})=>{const row=saved.get(key);return {category:key,in_app_enabled:row?.in_app_enabled??true,push_enabled:row?.push_enabled??true};});}
export async function saveNotificationPreference(pref:NotificationPreference){const user=await currentUser();const {error}=await db().from('notification_preferences').upsert({user_id:user.id,...pref,updated_at:new Date().toISOString()},{onConflict:'user_id,category'});if(error)throw error;}
export async function registerPushDevice():Promise<{status:'registered'|'unsupported'|'permission-denied'|'missing-project-id';message:string}>{const user=await currentUser();if(Platform.OS==='web'||!Device.isDevice)return {status:'unsupported',message:'Push notifications require a supported iOS or Android device.'};let permission=(await Notifications.getPermissionsAsync()).status;if(permission!=='granted')permission=(await Notifications.requestPermissionsAsync()).status;if(permission!=='granted')return {status:'permission-denied',message:'Permission was not granted. You can enable notifications in device settings.'};const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;if(!projectId)return {status:'missing-project-id',message:'Permission is enabled, but EAS project configuration is not set up yet.'};if(Platform.OS==='android')await Notifications.setNotificationChannelAsync('default',{name:'TFN updates',importance:Notifications.AndroidImportance.DEFAULT});const token=(await Notifications.getExpoPushTokenAsync({projectId})).data;const {error}=await db().from('push_devices').upsert({user_id:user.id,expo_push_token:token,platform:Platform.OS,device_label:Device.modelName??null,last_seen_at:new Date().toISOString(),disabled_at:null},{onConflict:'expo_push_token'});if(error)throw error;return {status:'registered',message:'This device is registered for TFN push notifications.'};}
export async function unregisterPushDevice(){const user=await currentUser();if(Platform.OS==='web'||!Device.isDevice)return;const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;if(!projectId||(await Notifications.getPermissionsAsync()).status!=='granted')return;const token=(await Notifications.getExpoPushTokenAsync({projectId})).data;const {error}=await db().from('push_devices').update({disabled_at:new Date().toISOString()}).eq('user_id',user.id).eq('expo_push_token',token);if(error)throw error;}
