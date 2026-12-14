"use client";
import {Reliability,useStudents} from "./reliability";
import {useEffect,useState} from "react";
import Link from "next/link";
import type {TaskApplication} from "@uniwork/api-contracts";
import {useAuthenticatedApi} from "./use-api";
export function WithdrawnApplication({id}:{id:string}){
 const api=useAuthenticatedApi();const [application,setApplication]=useState<TaskApplication|null>(null);const [error,setError]=useState("");const [withdrawals,setWithdrawals]=useState<{withdrawn_at:string}[]>([]);
 useEffect(()=>{let active=true;void api<TaskApplication>(`/api/v1/poster/applications/${id}`).then(a=>{if(active)setApplication(a);}).catch(e=>{if(active)setError(e.message);});void api<{withdrawn_at:string}[]>(`/api/v1/applications/${id}/withdrawals`).then(rows=>{if(active)setWithdrawals(rows);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api,id]);
 const scores=useStudents(application?[application.studentId]:[]);
 return <section id={`application-${id}`} className="form-section notification-target" aria-label="Application notification"><h2>Application update</h2>{error&&<p role="alert">{error}</p>}{application&&<><strong>{application.studentName} · {application.status}</strong><Reliability value={scores[application.studentId]} expanded/><p>{application.taskTitle}</p><Link href={`/dashboard/tasks/${application.taskId}`}>Open relevant task</Link><p>Application reference: {id}</p>{withdrawals.map((w,i)=><p key={i}>Withdrawn: {new Date(w.withdrawn_at).toLocaleString("en-LK")}</p>)}</>}</section>;
}
