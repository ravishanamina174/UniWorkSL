"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useAuthenticatedApi } from "@/features/dashboard/use-api";

type Notification = { notificationId: string; type: string; title: string; message: string; resourceType: string | null; resourceId: string | null; createdAt: string; readAt: string | null };
export function DashboardNotifications() {
  const api=useAuthenticatedApi(); const [items,setItems]=useState<Notification[]>([]); const [count,setCount]=useState(0); const [open,setOpen]=useState(false);
  const refresh=useCallback(async()=>{if(document.visibilityState!=="visible")return; try{const [list,unread]=await Promise.all([api<Notification[]>("/api/v1/notifications"),api<{count:number}>("/api/v1/notifications/unread-count")]);setItems(list);setCount(unread.count);}catch{}},[api]);
  useEffect(()=>{void refresh();const timer=window.setInterval(()=>void refresh(),30000);const visible=()=>{if(document.visibilityState==="visible")void refresh();};document.addEventListener("visibilitychange",visible);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",visible);};},[refresh]);
  async function markRead(id:string){try{await api(`/api/v1/notifications/${id}/read`,{method:"POST"});await refresh();}catch{}}
  return <div className="dashboard-notifications"><button type="button" className="notification-bell" aria-label={`Notifications${count?`, ${count} unread`:""}`} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Bell size={19}/>{count>0?<span className="notification-count">{count>99?"99+":count}</span>:null}</button>{open?<section className="notification-panel" aria-label="Notifications"><header><strong>Notifications</strong><button type="button" onClick={async()=>{try{await api("/api/v1/notifications/read-all",{method:"POST"});await refresh();}catch{}}}><CheckCheck size={15}/> Mark all read</button></header>{items.length?items.map(item=>{const href=item.resourceType==="TASK"&&item.resourceId?`/dashboard/tasks/${item.resourceId}`:item.resourceType==="APPLICATION"?"/dashboard/applications":item.resourceType==="PROFILE"?"/dashboard/profile":"/dashboard/student-categories";return <Link key={item.notificationId} href={href} className={`notification-item${item.readAt?"":" unread"}`} onClick={()=>void markRead(item.notificationId)}><strong>{item.title}</strong><span>{item.message}</span><time>{new Date(item.createdAt).toLocaleString("en-LK")}</time></Link>;}):<p className="notification-empty">You’re all caught up.</p>}</section>:null}</div>;
}
