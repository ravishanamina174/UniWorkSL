import { useCallback, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppButton, Card, EmptyState, ErrorState, LoadingState, Screen, ScreenHeader } from '@/components/ui';
import { useUniWorkApi } from '@/lib/use-api';
import type { AppNotification } from '@/lib/api';
import { useTheme } from '@/theme';

export default function NotificationsScreen() {
  const { api, error: configError } = useUniWorkApi(); const theme=useTheme(); const router=useRouter();
  const [items,setItems]=useState<AppNotification[]>([]); const [loading,setLoading]=useState(true); const [error,setError]=useState(configError||'');
  const load=useCallback(async()=>{if(!api){setError(configError||'API is not configured.');setLoading(false);return;}try{setItems(await api.listNotifications());setError('');}catch(cause){setError(cause instanceof Error?cause.message:'Notifications could not be loaded.');}finally{setLoading(false);}},[api,configError]);
  useFocusEffect(useCallback(()=>{void load();const timer=setInterval(()=>{if(AppState.currentState==='active')void load();},30000);const sub=AppState.addEventListener('change',state=>{if(state==='active')void load();});return()=>{clearInterval(timer);sub.remove();};},[load]));
  async function open(item:AppNotification){if(api&&!item.readAt){try{await api.markNotificationRead(item.notificationId);}catch{}}if(item.resourceType==='TASK'&&item.resourceId)router.push({pathname:'/(student)/task/[taskId]',params:{taskId:item.resourceId}});else if(item.resourceType==='DIRECT_TASK')router.push('/(student)/(tabs)/direct-tasks');else if(item.resourceType==='APPLICATION')router.push('/(student)/(tabs)/applied');else router.push('/(student)/(tabs)/profile');}
  return <Screen floatingTabs refreshing={loading} onRefresh={()=>void load()}><ScreenHeader title="Notifications" subtitle="Updates about your tasks, offers and profile." trailing={<AppButton title="Mark all read" size="small" variant="secondary" onPress={async()=>{if(api){await api.markAllNotificationsRead();await load();}}}/>} />{loading?<LoadingState label="Loading notifications…"/>:error?<ErrorState message={error} onRetry={()=>void load()}/>:items.length===0?<EmptyState title="You’re all caught up" detail="Important updates will appear here."/>:items.map(item=><Pressable key={item.notificationId} accessibilityRole="button" onPress={()=>void open(item)}><Card style={{gap:5,borderColor:item.readAt?theme.border:theme.accent,borderLeftWidth:item.readAt?1:3}}><View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><Text style={{flex:1,color:theme.text,fontSize:15,fontWeight:'700'}}>{item.title}</Text>{!item.readAt?<View style={{width:8,height:8,borderRadius:4,backgroundColor:theme.accent,marginTop:5}}/>:null}</View><Text style={{color:theme.muted,fontSize:13,lineHeight:19}}>{item.message}</Text><Text style={{color:theme.muted,fontSize:11}}>{new Date(item.createdAt).toLocaleString()}</Text></Card></Pressable>)}</Screen>;
}
