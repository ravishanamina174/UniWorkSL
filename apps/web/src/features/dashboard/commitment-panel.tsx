"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuthenticatedApi } from "./use-api";
import { Button } from "@/components/ui/button";
export type Evidence = { completionDecisions: {outcome:string;reason:string;created_at:string}[]; commitment: Record<string, unknown>[]; cancellation: Record<string, unknown>[]; review: {responsibility:string;revision:number;review_requested:boolean}[]; statements: {author_role:string;explanation:string;kind:string;created_at:string}[]; decisions: {responsibility:string;reason:string;revision:number;created_at:string}[]; completion: {evidence_state:string;student_reported_at:string;poster_response:string|null;poster_responded_at:string|null}[] };
export function CommitmentPanel({ taskId }: { taskId: string }) {
 const api=useAuthenticatedApi(); const [data,setData]=useState<Evidence|null>(null); const [text,setText]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
 const load=useCallback(()=>api<Evidence>(`/api/v1/tasks/${taskId}/evidence`).then(setData).catch(e=>setError(e.message)),[api,taskId]);
 useEffect(()=>{void load();},[load]);
 async function submit(path:string,body:unknown){setBusy(true);setError("");try{await api(path,{method:"POST",body:JSON.stringify(body)});setText("");await load();}catch(e){setError(e instanceof Error?e.message:"Could not save.");}finally{setBusy(false);}}
 if(!data)return error?<p role="alert">{error}</p>:null;
 const completion=data.completion[0];
 return <section className="form-section"><h2>Commitment evidence</h2>{error&&<p role="alert">{error}</p>}
 {data.commitment.length>0&&<p>Acceptance: {data.commitment[0].accepted_at?String(data.commitment[0].accepted_at):"Historical acceptance time unavailable"}</p>}
 {completion&&<><p>Work completion: {completion.evidence_state.replaceAll("_"," ")}</p><p>Student reported: {completion.student_reported_at}</p>{!completion.poster_response&&<><p>Confirm the work or explain a disagreement. Payment is recorded separately.</p><textarea className="ui-input" aria-label="Completion explanation" maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/><Button disabled={busy} onClick={()=>void submit(`/api/v1/poster/tasks/${taskId}/completion-confirmation`,{confirmed:true,explanation:text})}>Confirm work completed</Button><Button disabled={busy||!text.trim()} variant="secondary" onClick={()=>void submit(`/api/v1/poster/tasks/${taskId}/completion-confirmation`,{confirmed:false,explanation:text})}>Raise completion disagreement</Button></>}</>}
 {data.cancellation.length>0&&<><p>Cancellation: {String(data.cancellation[0].category||"Historical category unavailable")} · {String(data.cancellation[0].reason)}</p><p>Responsibility: {data.review[0]?.responsibility.replaceAll("_"," ")||"UNRESOLVED"}</p><p>Cancellation reasons do not determine responsibility. Explanations are private to participants and administrators.</p><textarea className="ui-input" aria-label="Your explanation" maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/><Button disabled={busy||!text.trim()} onClick={()=>void submit(`/api/v1/tasks/${taskId}/evidence/statements`,{explanation:text,requestReview:false})}>Add explanation</Button><Button disabled={busy||!text.trim()} variant="secondary" onClick={()=>void submit(`/api/v1/tasks/${taskId}/evidence/statements`,{explanation:text,requestReview:true})}>Disagree / request review</Button></>}
 {data.completionDecisions?.map((d,i)=><p key={i}>Completion review: {d.outcome} · {d.reason}</p>)}
 {data.statements.map((s,i)=><p key={i}>{s.author_role} · {s.kind.replaceAll("_"," ")}: {s.explanation} · {s.created_at}</p>)}{data.decisions.map(d=><p key={d.revision}>Decision {d.revision}: {d.responsibility} · {d.reason} · {d.created_at}</p>)}
 </section>;
}
