"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useAuthenticatedApi } from "@/features/dashboard/use-api";

type Notification = { notificationId: string; type: string; title: string; message: string; resourceType: string | null; resourceId: string | null; createdAt: string; readAt: string | null };
export function DashboardNotifications({ onCancellationCountChange }: { onCancellationCountChange?: (count: number) => void }) {
  const api = useAuthenticatedApi();
  const [items, setItems] = useState<Notification[]>([]);
  const [critical, setCritical] = useState<Notification[]>([]);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"unread" | "history">("unread");
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState("");
  const refreshVersion = useRef(0);
  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const version = ++refreshVersion.current;
    try {
      const [list, pending, unread, cancellations] = await Promise.all([api<Notification[]>("/api/v1/notifications"), api<Notification[]>("/api/v1/notifications/critical"), api<{count: number}>("/api/v1/notifications/unread-count"), api<{count: number}>("/api/v1/notifications/unread-count?type=TASK_CANCELLATION")]);
      if (version !== refreshVersion.current) return;
      setItems(list); setCritical(pending);
      setCount(unread.count);
      onCancellationCountChange?.(cancellations.count);
    } catch { /* Retry on the next poll or visibility change. */ }
  }, [api, onCancellationCountChange]);
  useEffect(() => {
    void Promise.resolve().then(refresh);
    const timer = window.setInterval(() => void refresh(), 30000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh]);
  async function markRead(id: string) { try { await api(`/api/v1/notifications/${id}/read`, { method: "POST" }); await refresh(); } catch { /* Keep the notification. */ } }
  async function acknowledge(id: string) { try { await api(`/api/v1/notifications/${id}/acknowledge`, { method: "POST" }); await refresh(); } catch { /* Keep the alert visible. */ } }
  async function markAllRead() {
    if (markingAll || count === 0) return;
    setMarkingAll(true); setActionError("");
    ++refreshVersion.current;
    try {
      await api<void>("/api/v1/notifications/read-all", { method: "POST" });
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
      setCount(0);
      onCancellationCountChange?.(0);
      await refresh();
    } catch { setActionError("Notifications could not be marked read. Please try again."); }
    finally { setMarkingAll(false); }
  }
  const alert = critical[0];
  const visibleItems = items.filter((item) => view === "unread" ? !item.readAt : Boolean(item.readAt));
  return <div className="dashboard-notifications">
    {alert && <div className="cancellation-alert" role="alertdialog" aria-label="Task cancellation"><strong>{alert.title}</strong><p>{alert.message}</p><div><Link href={`/dashboard/tasks/${alert.resourceId}`} onClick={() => void markRead(alert.notificationId)}>View task</Link><button type="button" onClick={() => void acknowledge(alert.notificationId)}>Acknowledge</button></div></div>}
    <button type="button" className="notification-bell" aria-label={`Notifications${count ? `, ${count} unread` : ""}`} aria-expanded={open} onClick={() => setOpen((value) => !value)}><Bell size={19} />{count > 0 && <span className="notification-count">{count > 99 ? "99+" : count}</span>}</button>
    {open && <section className="notification-panel" aria-label="Notifications"><header><strong>Notifications</strong><button type="button" disabled={markingAll || count === 0} onClick={() => void markAllRead()}><CheckCheck size={15} /> {markingAll ? "Marking…" : "Mark all read"}</button></header><div className="notification-tabs" role="tablist" aria-label="Notification views"><button type="button" role="tab" aria-selected={view === "unread"} onClick={() => setView("unread")}>Unread {count > 0 ? `(${count})` : ""}</button><button type="button" role="tab" aria-selected={view === "history"} onClick={() => setView("history")}>History</button></div>{actionError && <p className="notification-action-error" role="alert">{actionError}</p>}{visibleItems.length ? visibleItems.map((item) => {
      const href = item.resourceType === "TASK_APPLICATION" && item.resourceId ? `/dashboard/tasks?focus=${item.resourceId.split(":")[0]}&application=${item.resourceId.split(":")[1]}#application-${item.resourceId.split(":")[1]}` : item.resourceType === "TASK" && item.resourceId ? `/dashboard/tasks/${item.resourceId}` : item.resourceType === "APPLICATION" ? "/dashboard/applications" : item.resourceType === "PROFILE" ? "/dashboard/profile" : "/dashboard/student-categories";
      return <Link key={item.notificationId} href={href} className={`notification-item${item.readAt ? "" : " unread"}${item.type === "TASK_CANCELLATION" ? " cancellation" : ""}`} onClick={() => { if (!item.readAt) void markRead(item.notificationId); }}><strong>{item.title}</strong><span>{item.message}</span><time>{new Date(item.createdAt).toLocaleString("en-LK")}</time></Link>;
    }) : <p className="notification-empty">{view === "unread" ? "You’re all caught up. Read notifications are in History." : "No read notifications yet."}</p>}</section>}
  </div>;
}
