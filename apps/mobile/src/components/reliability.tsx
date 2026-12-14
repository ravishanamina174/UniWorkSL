import {useCallback,useState} from 'react';
import {Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {reliabilityLabel,reliabilityNote,reliabilityGuide,type ReliabilitySummary,type ReliabilityDetail} from '@uniwork/api-contracts';
import {useUniWorkApi} from '@/lib/use-api';
import {useTheme} from '@/theme';
import {AppButton,Card} from './ui';

export function usePosters(scope:'TASK'|'OFFER',ids:string[]){
 const {api}=useUniWorkApi();
 const key=ids.join(',');
 const [values,setValues]=useState<Record<string,ReliabilitySummary>>({});
 useFocusEffect(useCallback(()=>{
   if(!key||!api)return;
   let active=true;
   const list=key.split(',');
   const refresh=async()=>{
     const result:Record<string,ReliabilitySummary>={};
     for(let i=0;i<list.length&&active;i+=200){
       const body=JSON.stringify({scope,ids:list.slice(i,i+200)});
       Object.assign(result,await api.request('/api/v1/reliability/summaries',{method:'POST',body}).catch(()=>({})));
     }
     if(active)setValues(result);
   };
   void refresh();
   const timer=setInterval(refresh,30000);
   return ()=>{active=false;clearInterval(timer);};
 },[api,key,scope]));
 return values;
}

export function Reliability({value,expanded=false}:{value?:ReliabilitySummary;expanded?:boolean}){
 const theme=useTheme();
 if(value?.status==='DISABLED')return null;
 return <View style={{gap:6}}>
   <Text style={{color:theme.text,fontWeight:'600'}}>{reliabilityLabel(value)}</Text>
   {value?.status==='RANGE'&&value.low!=null&&value.high!=null&&<View style={{height:5,backgroundColor:theme.border}}>
     <View style={{height:5,backgroundColor:theme.accent,marginLeft:`${value.low}%`,width:`${value.high-value.low}%`,minWidth:2}}/>
   </View>}
   {expanded&&<Text style={{color:theme.muted,lineHeight:19}}>{reliabilityGuide} {reliabilityNote}</Text>}
 </View>;
}

export function MyReliability(){
 const {api}=useUniWorkApi();
 const theme=useTheme();
 const router=useRouter();
 const [page,setPage]=useState(0);
 const [open,setOpen]=useState(false);
 const [data,setData]=useState<ReliabilityDetail>();
 useFocusEffect(useCallback(()=>{
   if(!api)return;
   let active=true;
   const load=async()=>{
     const next=await api.request<ReliabilityDetail>('/api/v1/reliability/me?page='+page).catch(()=>undefined);
     if(active)setData(next);
   };
   void load();
   const timer=setInterval(load,15000);
   return ()=>{active=false;clearInterval(timer);};
 },[api,page]));
 if(data?.summary.status==='DISABLED')return null;
 return <Card style={{gap:10}}>
   <Text style={{color:theme.text,fontSize:16,fontWeight:'700'}}>My Reliability</Text>
   <Reliability value={data?.summary} expanded/>
   {data&&data.summary.status!=='UPDATING'&&<>
     <Text style={{color:theme.text}}>{data.completed} confirmed completions · {data.attributable} attributable cancellations · {data.unresolved} unresolved cancellations</Text>
     <AppButton title={open?'Hide changes':'Review evidence changes'} variant="secondary" onPress={()=>setOpen(!open)}/>
     {open&&<>
       {!data.changes.length&&<Text style={{color:theme.muted}}>No further changes.</Text>}
       {data.changes.map(c=><AppButton key={c.task+c.revision} variant="secondary" title={c.reason.replaceAll('_',' ').toLowerCase()+' · '+new Date(c.changed).toLocaleDateString()+' ›'} onPress={()=>router.push({pathname:'/(student)/task/[taskId]',params:{taskId:c.task}})}/>)}
       {page>0&&<AppButton title="Newer" onPress={()=>setPage(page-1)}/>}
       {data.changes.length===20&&<AppButton title="Older" onPress={()=>setPage(page+1)}/>}
     </>}
   </>}
 </Card>;
}
