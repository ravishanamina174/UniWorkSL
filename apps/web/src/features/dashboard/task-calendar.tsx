"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CalendarEvent } from "@uniwork/api-contracts";
import { useAuthenticatedApi } from "./use-api";

const zone = "Asia/Colombo";
const dateFormat = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });
function dayKey(date: Date) {
  const parts = Object.fromEntries(dateFormat.formatToParts(date).map(part => [part.type, part.value]));
  return [parts.year, parts.month, parts.day].join("-");
}

const legend = { neutral: "Scheduled", direct: "Direct offer", ongoing: "Ongoing", completed: "Completed", cancelled: "Cancelled" };
function tone(event: CalendarEvent) {
  if (event.status === "COMPLETED") return "completed";
  if (event.status === "CANCELLED") return "cancelled";
  if (["STARTED", "ONGOING"].includes(event.status)) return "ongoing";
  if (event.direct) return "direct";
  return "neutral";
}
export function TaskCalendarPage() {
  const api = useAuthenticatedApi();
  const [today, setToday] = useState(() => dayKey(new Date()));
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const monthKey = chosenMonth ?? today.slice(0, 7);
  const [year, month] = monthKey.split("-").map(Number);
  const [result, setResult] = useState<{ month: string; events: CalendarEvent[]; error?: string }>();

  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      const key = dayKey(now);
      setToday(key);
      // Colombo midnight falls at 18:30 UTC on the preceding day.
      timer = window.setTimeout(refresh, Date.parse(key + "T00:00:00+05:30") + 86400000 - now.getTime());
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", refresh); };
  }, []);

  useEffect(() => {
    let active = true;
    api<CalendarEvent[]>(`/api/v1/poster/calendar?year=${year}&month=${month}`)
      .then(events => { if (active) setResult({ month: monthKey, events }); })
      .catch(cause => {
        if (active) setResult({ month: monthKey, events: [], error: cause instanceof Error ? cause.message : "Calendar could not be loaded." });
      });
    return () => { active = false; };
  }, [api, month, year, monthKey]);

  function move(offset: number) {
    setSelectedDay(null);
    setChosenMonth(new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7));
  }
  const current = result?.month === monthKey ? result : undefined;
  const byDate = new Map<string, CalendarEvent[]>();
  for (const event of current?.events ?? []) {
    const key = dayKey(new Date(event.scheduledAt));
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key)!.push(event);
  }
  const start = new Date(Date.UTC(year, month - 1, 1));
  const first = start.getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const focusDate = selectedDay ?? (today.startsWith(monthKey) ? today : [...byDate.keys()].sort()[0] ?? monthKey + "-01");
  return <div className="dashboard-content-stack task-calendar">
    <header className="dashboard-page-head"><div><p className="eyebrow">TASK PLANNING</p><h1>Task Calendar</h1>
      <p>Scheduled tasks and direct offers in one monthly view.</p></div></header>
    <section className="dashboard-section">
      <div className="calendar-toolbar">
        <h2 aria-live="polite">{start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
        <div>
          <button disabled={monthKey === "2000-01"} onClick={() => move(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <button onClick={() => { setToday(dayKey(new Date())); setChosenMonth(null); setSelectedDay(null); }}>Today</button>
          <button disabled={monthKey === "2100-12"} onClick={() => move(1)} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="calendar-legend">{Object.entries(legend).map(([key, label]) =>
        <span key={key} data-tone={key}>{label}</span>)}<small>Sri Lanka time</small></div>
      {current?.error && <p role="alert" className="form-alert">{current.error}</p>}
      {!current && <p role="status" className="calendar-loading">Loading calendar…</p>}
      {current && !current.error && !current.events.length && <p className="calendar-loading">No tasks scheduled this month.</p>}
      <div className="month-picker" role="group" aria-label="Select a day">
        {weekdays.map(day => <span key={day}>{day}</span>)}
        {Array.from({ length: days }, (_, i) => {
          const date = monthKey + "-" + String(i + 1).padStart(2, "0");
          const events = byDate.get(date) ?? [];
          return <button key={date} style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
            aria-label={`${date}, ${events.length} tasks${date === today ? ", today" : ""}`}
            aria-pressed={date === focusDate} data-today={date === today} onClick={() => setSelectedDay(date)}>
            {i + 1}<span>{[...new Set(events.map(tone))].map(color => <i key={color} data-tone={color} />)}</span>
          </button>;
        })}
      </div>
      <div className="calendar-grid">
        {weekdays.map(day => <strong className="calendar-weekday" key={day}>{day}</strong>)}
        {Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, index) => {
          const day = index - first + 1;
          if (day < 1 || day > days) return <div key={index} className="calendar-day outside" />;
          const date = monthKey + "-" + String(day).padStart(2, "0");
          const items = byDate.get(date) ?? [];
          const isToday = date === today;
          return <div key={date} data-selected={date === focusDate} className={`calendar-day${isToday ? " today" : ""}${items.length ? "" : " empty"}`}>
            <time dateTime={date} aria-current={isToday ? "date" : undefined}>
              <b>{day}</b><span>{weekdays[index % 7]}</span>{isToday && <em>Today</em>}
            </time>
            {current && !current.error && current.events.length > 0 && !items.length && date === focusDate &&
              <p className="day-empty">No tasks scheduled for this day.</p>}
            {items.map(item => {
              const time = timeFormat.format(new Date(item.scheduledAt));
              return <Link key={item.taskId ?? item.directTaskId} data-tone={tone(item)}
                title={`${item.title} · ${time} · ${item.status}`}
                href={item.taskId ? `/dashboard/tasks/${item.taskId}` : `/dashboard/student-categories?quote=${item.directTaskId}#sent-quotes`}>
                <small aria-hidden="true">{time}</small><span>{item.title}</span>
              </Link>;
            })}
          </div>;
        })}
      </div>
    </section>
  </div>;
}
