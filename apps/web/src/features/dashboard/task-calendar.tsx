"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarEvent } from "@uniwork/api-contracts";
import { useAuthenticatedApi } from "./use-api";

const zone = "Asia/Colombo";
const dayKey = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
function tone(event: CalendarEvent) {
  if (event.status === "COMPLETED") return "completed";
  if (event.status === "CANCELLED") return "cancelled";
  if (["STARTED", "ONGOING"].includes(event.status)) return "ongoing";
  if (event.direct) return "direct";
  return "neutral";
}
export function TaskCalendarPage() {
  const api = useAuthenticatedApi();
  const [month, setMonth] = useState(() => new Date(new Date().toLocaleString("en-US", { timeZone: zone })).getMonth());
  const [year, setYear] = useState(() => new Date(new Date().toLocaleString("en-US", { timeZone: zone })).getFullYear());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => { let alive = true; api<CalendarEvent[]>(`/api/v1/poster/calendar?year=${year}&month=${month + 1}`).then((data) => { if (alive) { setEvents(data); setError(""); } }).catch((cause) => { if (alive) setError(cause instanceof Error ? cause.message : "Calendar could not be loaded."); }).finally(() => { if (alive) setLoading(false); }); return () => { alive = false; }; }, [api, month, year]);
  function move(offset: number) { const next = new Date(year, month + offset, 1); setYear(next.getFullYear()); setMonth(next.getMonth()); setLoading(true); }
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, index) => index - first + 1);
  return <div className="dashboard-content-stack task-calendar"><header className="dashboard-page-head"><div><p className="eyebrow">TASK PLANNING</p><h1>Task Calendar</h1><p>Scheduled tasks and direct offers in one monthly view.</p></div></header><section className="dashboard-section"><div className="calendar-toolbar"><h2>{new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(new Date(year, month, 1))}</h2><div><button onClick={() => move(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button><button onClick={() => { const now = new Date(new Date().toLocaleString("en-US", { timeZone: zone })); setYear(now.getFullYear()); setMonth(now.getMonth()); setLoading(true); }}>Today</button><button onClick={() => move(1)} aria-label="Next month"><ChevronRight size={18} /></button></div></div>{error && <p role="alert" className="form-alert">{error}</p>}{loading && <p role="status" className="calendar-loading">Loading calendar…</p>}<div className="calendar-grid">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day) => <strong className="calendar-weekday" key={day}>{day}</strong>)}{cells.map((day, index) => { const date = `${year}-${String(month + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`; const items = day >= 1 && day <= days ? events.filter((item) => dayKey(item.scheduledAt) === date) : []; return <div key={index} className={`calendar-day${day < 1 || day > days ? " outside" : ""}`}><span>{day >= 1 && day <= days ? day : ""}</span>{items.map((item) => <Link key={item.taskId ?? item.directTaskId} data-tone={tone(item)} title={`${item.title} · ${item.status}`} href={item.taskId ? `/dashboard/tasks/${item.taskId}` : `/dashboard/student-categories?quote=${item.directTaskId}#sent-quotes`}>{item.title}</Link>)}</div>; })}</div></section></div>;
}
