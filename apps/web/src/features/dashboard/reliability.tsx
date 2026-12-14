"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {reliabilityLabel,reliabilityNote,reliabilityGuide,type ReliabilityDetail,type ReliabilitySummary} from "@uniwork/api-contracts";
import {useAuthenticatedApi} from "./use-api";

export function useStudents(ids:string[]){
  const api=useAuthenticatedApi();
  const key=[...new Set(ids)].sort().join(",");
  const [rows,setRows]=useState<Record<string,ReliabilitySummary>>({});
  useEffect(()=>{
    if(!key)return;
    let active=true;
    const list=key.split(",");
    async function refresh(){
      const values:Record<string,ReliabilitySummary>={};
      for(let i=0;i<list.length && active;i+=200){
        const body=JSON.stringify({scope:"STUDENT",ids:list.slice(i,i+200)});
        Object.assign(values,await api("/api/v1/reliability/summaries",{method:"POST",body}).catch(()=>({})));
      }
      if(active)setRows(values);
    }
    void refresh();
    const timer=setInterval(()=>{if(!document.hidden)void refresh();},30000);
    return ()=>{active=false;clearInterval(timer);};
  },[key,api]);
  return rows;
}

export function Reliability({value,expanded=false}:{value?:ReliabilitySummary;expanded?:boolean}){
  if(value?.status==="DISABLED")return null;
  return <span style={{display:"grid",gap:6,fontSize:13,lineHeight:1.5,textAlign:"left"}} title={reliabilityNote}>
    <strong>{reliabilityLabel(value)}</strong>
    {value?.status==="RANGE"&&value.low!=null&&value.high!=null&&<span aria-hidden style={{display:"block",height:5,background:"var(--border)"}}>
      <span style={{display:"block",height:5,marginLeft:value.low+"%",width:(value.high-value.low)+"%",minWidth:2,background:"currentColor"}}/>
    </span>}
    {expanded&&<><span>{reliabilityGuide}</span><span>{reliabilityNote}</span></>}
  </span>;
}

export function ReliabilityProfile({adminId,role}:{adminId?:string;role?:string}){
  const api=useAuthenticatedApi();
  const [page,setPage]=useState(0);
  const [data,setData]=useState<ReliabilityDetail>();
  useEffect(()=>{
    let active=true;
    const url=adminId?"/api/v1/admin/reliability/"+adminId:"/api/v1/reliability/me";
    async function refresh(){
      const value=await api<ReliabilityDetail>(url+"?page="+page).catch(()=>undefined);
      if(active)setData(value);
    }
    void refresh();
    const timer=setInterval(()=>{if(!document.hidden)void refresh();},15000);
    return ()=>{active=false;clearInterval(timer);};
  },[api,adminId,page]);
  if(data?.summary.status==="DISABLED")return null;
  return <section className="form-section" style={{display:"grid",gap:12,overflowWrap:"anywhere"}}>
    <h2>{role?role+" reliability":"My Reliability"}</h2>
    <Reliability value={data?.summary} expanded/>
    {data&&data.summary.status!=="UPDATING"&&<>
      <p>{data.completed} confirmed completions · {data.attributable} attributable cancellations · {data.unresolved} unresolved cancellations</p>
      <small>{data.version} · {data.calculated?new Date(data.calculated).toLocaleString():"No assessment yet"}</small>
      <details><summary>Evidence changes and revisions</summary>
        {data.changes.map(c=><p key={c.task+c.revision}>
          {adminId?c.task:<Link href={"/dashboard/tasks/"+c.task}>View task and review</Link>} · {c.reason.replaceAll("_"," ").toLowerCase()} · {new Date(c.changed).toLocaleString()} · revision {c.revision}
          {adminId&&<small> · S {c.s} / F {c.f} / U {c.u} · {c.version} · decision {c.source||"none"}</small>}
        </p>)}
        {adminId&&data.assessments.map(a=>(
          <p key={a.calculated}>{new Date(a.calculated).toLocaleString()} · {a.version} · S {a.s} / F {a.f} / U {a.u} · {reliabilityLabel(a.summary)}</p>
        ))}
        {!data.changes.length&&<p>No further evidence changes.</p>}
        {page>0&&<button onClick={()=>setPage(page-1)}>Newer</button>}
        {Math.max(data.changes.length,data.assessments.length)===20&&<button onClick={()=>setPage(page+1)}>Older</button>}
      </details>
    </>}
  </section>;
}
