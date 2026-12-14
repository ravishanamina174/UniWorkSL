"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import type {Task} from "@uniwork/api-contracts";
import {TaskForm} from "./task-form";
import {useAuthenticatedApi} from "./use-api";
import {Dialog} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
export function RepublishTask({task}:{task:Task}){
 const api=useAuthenticatedApi();const router=useRouter();const [mode,setMode]=useState<"republish"|"edit"|null>(null);const [eligibility,setEligibility]=useState<{eligible:boolean;republishedTaskId:string|null;reason:string}|null>(null);const [date,setDate]=useState(task.taskDateTime.slice(0,16));const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 useEffect(()=>{let active=true;void api<{eligible:boolean;republishedTaskId:string|null;reason:string}>(`/api/v1/poster/tasks/${task.taskId}/republication`).then(r=>{if(active)setEligibility(r);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[api,task.taskId]);
 async function republish(){setBusy(true);setError("");try{const result=await api<Task>(`/api/v1/poster/tasks/${task.taskId}/republish`,{method:"POST",body:JSON.stringify({title:task.title,description:task.description,amountLkr:task.amountLkr,taskDateTime:date,locationAddress:task.locationAddress,latitude:task.latitude,longitude:task.longitude,requiredSkills:task.requiredSkills,category:task.category})});router.push(`/dashboard/tasks/${result.taskId}`);}catch(e){setError(e instanceof Error?e.message:"Could not publish.");}finally{setBusy(false);}}
 if(!eligibility)return error?<p role="alert">{error}</p>:null;
 if(!eligibility.eligible)return <p>{eligibility.reason} {eligibility.republishedTaskId?<Link href={`/dashboard/tasks/${eligibility.republishedTaskId}`}>View republished task</Link>:<Link href="/dashboard/student-categories">Send a new offer</Link>}</p>;
 return <><div className="form-actions"><Button variant="secondary" onClick={()=>setMode("republish")}>Republish</Button><Button variant="secondary" onClick={()=>setMode("edit")}>Edit &amp; Republish</Button></div><Dialog open={mode!==null} title={mode==="edit"?"Edit & Republish":"Confirm republication"} onClose={()=>setMode(null)}><p>A new task will be published. The cancelled task and its history are preserved.</p>{mode==="edit"?<TaskForm initial={task} republishFrom={task.taskId}/>:<form onSubmit={e=>{e.preventDefault();void republish();}}><h3>{task.title}</h3><p>{task.description}</p><p>LKR {task.amountLkr} · {task.locationAddress} · {task.category}</p><p>Skills: {task.requiredSkills.join(", ")}</p><label>Future schedule (Sri Lanka)<input type="datetime-local" required value={date} onChange={e=>setDate(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<Button type="submit" disabled={busy}>{busy?"Publishing…":"Confirm & publish new task"}</Button></form>}</Dialog></>;
}
