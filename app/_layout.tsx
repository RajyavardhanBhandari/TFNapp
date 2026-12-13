import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AuthProvider } from '../src/user/auth';
import { ThemeProvider } from '../src/theme';
Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false})});
function NotificationNavigation(){const router=useRouter();useEffect(()=>{const sub=Notifications.addNotificationResponseReceivedListener((response)=>{const data=response.notification.request.content.data as {deepLink?:unknown;deep_link?:unknown};const link=typeof data.deepLink==='string'?data.deepLink:data.deep_link;router.push(typeof link==='string'&&link.startsWith('/')?link as never:'/notifications');});return()=>sub.remove();},[router]);return null;}
export default function RootLayout(){return <ThemeProvider><AuthProvider><NotificationNavigation/><Stack screenOptions={{headerShown:false}}/></AuthProvider></ThemeProvider>;}
