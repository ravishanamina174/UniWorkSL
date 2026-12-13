"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Search, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { PageResponse } from "@uniwork/api-contracts";
import { useAuthenticatedApi } from "@/features/dashboard/use-api";
import { AdminTaskMap, type MapTask } from "./admin-map";
import { AdminOverview, AdminPriority, type Overview } from "./admin-overview";

type Section = "dashboard" | "tasks" | "watchlist" | "disputes" | "cases" | "audit-logs";
type ActiveTask = MapTask & { startedAt: string; posterName: string; posterUserId: string; studentName: string; studentUserId: string; safeTaskStatus: string };
type Watch = { posterUserId: string; posterName: string; status: string; flaggedAt: string; lastSignalAt: string; decisionReason: string | null; averageRating: number; totalReviews: number; oneStarReviews: number; twoStarReviews: number; seriousReports: number; completedTasks: number; paymentDisputes: number };
type Dispute = { disputeId: string; taskId: string; taskTitle: string; studentName: string; posterName: string; agreedAmountLkr: number; actualAmountLkr: number | null; reason: string; studentStatement: string; posterResponse: string | null; posterSaysPaid: boolean | null; status: string; outcome: string | null; createdAt: string; respondedAt: string | null };
type Case = { reportId: string; taskId: string; taskTitle: string; category: string; description: string; status: string; createdAt: string; reporterName: string; posterName: string };
type Audit = { auditId: string; adminClerkId: string; action: string; targetType: string; targetId: string; beforeState: string | null; afterState: string | null; reason: string; createdAt: string };
type Note = { noteId: string; adminClerkId: string; note: string; createdAt: string };
type Detail = { item: Watch | Dispute | Case; notes: Note[]; signals?: { sourceId: string; taskTitle: string; sourceType: string; rating: number | null; detail: string | null; createdAt: string }[] };
type Row = ActiveTask | Watch | Dispute | Case | Audit;

const sections: Record<Section, { eyebrow: string; title: string; description: string; path: string }> = {
  dashboard: { eyebrow: "SAFETY WORKSPACE", title: "Safety overview", description: "A live view of task activity and cases requiring attention.", path: "/overview" },
  tasks: { eyebrow: "ACTIVE TASK MONITORING", title: "Ongoing tasks", description: "Agreed task locations and operational status. Student live location is never displayed here.", path: "/tasks" },
  watchlist: { eyebrow: "REVIEW SIGNALS", title: "Safety watchlist", description: "Low ratings and repeated serious reports prompt a review, not a finding of misconduct.", path: "/watchlist" },
  disputes: { eyebrow: "DIRECT PAYMENT CASES", title: "Payment disputes", description: "Record statements and reasoned outcomes. UniWork does not verify or process direct payments.", path: "/disputes" },
  cases: { eyebrow: "SAFETY INVESTIGATIONS", title: "Safety reports", description: "Review student reports and document case decisions.", path: "/cases" },
  "audit-logs": { eyebrow: "ACCOUNTABILITY", title: "Audit history", description: "Append-only records of administrator decisions and actions.", path: "/audit-logs" },
};
const labels = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/^./, (first) => first.toUpperCase());
const date = (value?: string | null) => value ? new Date(value).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" }) : "Not recorded";
const lkr = (value: number) => `LKR ${Number(value).toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;

function Status({ value }: { value: string }) { return <span className={`admin-status ${/RESOLVED|COMPLETED|ACTIVE/.test(value) ? "resolved" : /STARTED|ONGOING/.test(value) ? "info" : /OPEN|FLAGGED|AWAITING/.test(value) ? "pending" : /INSUFFICIENT|DISMISSED|STOPPED/.test(value) ? "muted" : "review"}`}>{labels(value)}</span>; }
function Heading({ section }: { section: Section }) { const info = sections[section]; return <header className="admin-heading"><p>{info.eyebrow}</p><h1>{info.title}</h1><span>{info.description}</span></header>; }
function Empty({ children }: { children: ReactNode }) { return <div className="admin-empty"><ShieldAlert size={23} /><strong>Nothing to show yet</strong><p>{children}</p></div>; }

function RecordTable({ section, records, onSelect }: { section: Exclude<Section, "dashboard">; records: Row[]; onSelect: (id: string) => void }) {
  const headings: Record<Exclude<Section, "dashboard">, string[]> = {
    tasks: ["Task", "Participants", "Started", "Safety", "Status"],
    watchlist: ["Task Poster", "Review signals", "Last flagged", "Status", "Action"],
    disputes: ["Task", "Participants", "Amount / reason", "Filed", "Status", "Action"],
    cases: ["Task / category", "People involved", "Filed", "Status", "Action"],
    "audit-logs": ["Action", "Target", "Change", "Recorded", "Reason"],
  };
  return <div className="admin-table-scroll"><table className="admin-table"><thead><tr>{headings[section].map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead><tbody>{records.map((item) => {
    if (section === "tasks") { const row = item as ActiveTask; return <tr id={`task-${row.taskId}`} key={row.taskId}><td data-label="Task"><strong>{row.title}</strong><small>{row.locationAddress}</small><small>Task {row.taskId}</small></td><td data-label="Participants"><span>{row.posterName}</span><small>Student: {row.studentName}</small></td><td data-label="Started">{date(row.startedAt)}</td><td data-label="Safety"><Status value={row.safeTaskStatus} /></td><td data-label="Status"><Status value={row.status} /></td></tr>; }
    if (section === "watchlist") { const row = item as Watch; return <tr key={row.posterUserId}><td data-label="Task Poster"><strong>{row.posterName}</strong><small>{row.totalReviews} reviews · {row.averageRating.toFixed(1)} / 5 average</small><small>{row.posterUserId}</small></td><td data-label="Review signals"><strong>{row.seriousReports} serious reports</strong><small>{row.oneStarReviews} one-star · {row.twoStarReviews} two-star</small></td><td data-label="Last flagged">{date(row.lastSignalAt)}</td><td data-label="Status"><Status value={row.status} /></td><td data-label="Action"><button className="admin-row-action" onClick={() => onSelect(row.posterUserId)}>Review <ArrowRight size={14} /></button></td></tr>; }
    if (section === "disputes") { const row = item as Dispute; return <tr key={row.disputeId}><td data-label="Task"><strong>{row.taskTitle}</strong><small>Case {row.disputeId}</small></td><td data-label="Participants">{row.studentName}<small>Poster: {row.posterName}</small></td><td data-label="Amount / reason"><strong>{lkr(row.agreedAmountLkr)}</strong><small>{labels(row.reason)}</small></td><td data-label="Filed">{date(row.createdAt)}</td><td data-label="Status"><Status value={row.status} /></td><td data-label="Action"><button className="admin-row-action" onClick={() => onSelect(row.disputeId)}>Review <ArrowRight size={14} /></button></td></tr>; }
    if (section === "cases") { const row = item as Case; return <tr key={row.reportId}><td data-label="Task / category"><strong>{row.taskTitle}</strong><small>{labels(row.category)} · Report {row.reportId}</small></td><td data-label="People involved">{row.reporterName}<small>Poster: {row.posterName}</small></td><td data-label="Filed">{date(row.createdAt)}</td><td data-label="Status"><Status value={row.status} /></td><td data-label="Action"><button className="admin-row-action" onClick={() => onSelect(row.reportId)}>Investigate <ArrowRight size={14} /></button></td></tr>; }
    const row = item as Audit; return <tr key={row.auditId}><td data-label="Action"><strong>{labels(row.action)}</strong><small>{row.adminClerkId}</small></td><td data-label="Target">{row.targetType}<small>{row.targetId}</small></td><td data-label="Change"><span>{row.beforeState || "—"} → {row.afterState || "—"}</span></td><td data-label="Recorded">{date(row.createdAt)}</td><td data-label="Reason"><span>{row.reason}</span></td></tr>;
  })}</tbody></table></div>;
}

export function AdminPage({ section }: { section: Section }) {
  const api = useAuthenticatedApi();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [result, setResult] = useState<PageResponse<Row> | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [startedAfter, setStartedAfter] = useState("");
  const [sortDirection, setSortDirection] = useState<"newest" | "oldest">("newest");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [expiry, setExpiry] = useState("");
  const [pendingAction, setPendingAction] = useState<{ path: string; body: unknown; method: string } | null>(null);
  const closeDetail = useRef<HTMLButtonElement>(null);
  const cancelAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!selected) return;
    closeDetail.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { if (pendingAction) setPendingAction(null); else { setSelected(null); setDetail(null); } } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, detail, pendingAction]);
  useEffect(() => { if (pendingAction) cancelAction.current?.focus(); }, [pendingAction]);

  useEffect(() => {
    let active = true;
    const failure = (cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "The safety workspace could not be loaded."); };
    if (section === "dashboard") void api<Overview>("/api/v1/admin/overview").then((data) => { if (active) { setOverview(data); setError(""); } }).catch(failure);
    else {
      const params = new URLSearchParams({ page: String(page), size: "20" });
      if (status) params.set("status", status);
      if (section === "tasks") { if (appliedSearch) params.set("search", appliedSearch); if (startedAfter) params.set("startedAfter", new Date(`${startedAfter}T00:00:00+05:30`).toISOString()); }
      void api<PageResponse<Row>>(`/api/v1/admin${sections[section].path}?${params}`).then((data) => { if (active) { setResult(data); setError(""); } }).catch(failure);
    }
    return () => { active = false; };
  }, [api, section, page, status, appliedSearch, startedAfter, refresh]);
  useEffect(() => {
    if (!selected || !["watchlist", "disputes", "cases"].includes(section)) return;
    let active = true;
    void api<Detail>(`/api/v1/admin${sections[section].path}/${selected}`).then((value) => { if (active) setDetail(value); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load case details."); });
    return () => { active = false; };
  }, [api, section, selected, refresh]);

  function action(path: string, body: unknown, method = "POST") {
    setPendingAction({ path, body, method });
  }
  async function confirmAction() {
    if (!pendingAction) return;
    setBusy(true); setError("");
    try {
      await api(`/api/v1/admin${pendingAction.path}`, { method: pendingAction.method, body: JSON.stringify(pendingAction.body), headers: { "Content-Type": "application/json" } });
      setNote(""); setReason(""); setRefresh((value) => value + 1);
      setPendingAction(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The action could not be saved."); }
    finally { setBusy(false); }
  }
  const records = result?.content ?? [];
  const timestamp = (row: Row) => "startedAt" in row ? row.startedAt : "lastSignalAt" in row ? row.lastSignalAt : row.createdAt;
  const displayRecords = [...records].sort((left, right) => (new Date(timestamp(right)).getTime() - new Date(timestamp(left)).getTime()) * (sortDirection === "newest" ? 1 : -1));
  const activeTasks = section === "tasks" ? records as ActiveTask[] : [];
  const caseType = section === "watchlist" ? "WATCHLIST" : section === "disputes" ? "DISPUTE" : "SAFETY_REPORT";
  const statuses = section === "tasks" ? ["STARTED", "ONGOING"] : section === "watchlist" ? ["FLAGGED_FOR_REVIEW", "UNDER_INVESTIGATION", "RESOLVED", "DISMISSED"] : section === "disputes" ? ["OPEN", "AWAITING_POSTER_RESPONSE", "UNDER_REVIEW", "RESOLVED", "INSUFFICIENT_EVIDENCE"] : ["OPEN", "UNDER_REVIEW", "RESOLVED", "CLOSED"];

  return <div className="admin-page">
    {section === "dashboard" ? <div className="admin-overview-hero">
      <Heading section={section} />
      {overview && <AdminPriority count={overview.casesRequiringReview} />}
    </div> : <Heading section={section} />}
    {error && <div className="admin-error" role="alert">{error} <button onClick={() => setRefresh((value) => value + 1)}>Retry</button></div>}
    {section === "dashboard" && (overview ? <AdminOverview overview={overview} /> : !error && <div className="admin-loading" role="status">Loading platform metrics…</div>)}
    {section !== "dashboard" && <><form className="admin-filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setAppliedSearch(search.trim()); }}>
      {section === "tasks" && <label className="admin-task-search"><Search size={16} aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Task, poster or student" aria-label="Search tasks" /></label>}
      {section !== "audit-logs" && <select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="">All statuses</option>{statuses.map((value) => <option key={value} value={value}>{labels(value)}</option>)}</select>}
      {section === "tasks" && <label className="admin-start-filter">Started after<input aria-label="Started after" type="date" value={startedAfter} onChange={(event) => { setStartedAfter(event.target.value); setPage(0); }} /></label>}
      <select aria-label="Sort current page" value={sortDirection} onChange={(event) => setSortDirection(event.target.value as "newest" | "oldest")}><option value="newest">Newest on this page</option><option value="oldest">Oldest on this page</option></select>
      {section === "tasks" && <button type="submit">Search</button>}
      {(status || appliedSearch || startedAfter) && <button type="button" className="admin-filter-clear" onClick={() => { setStatus(""); setSearch(""); setAppliedSearch(""); setStartedAfter(""); setPage(0); }}>Clear filters</button>}
    </form>
    {section === "tasks" && <div className="admin-map-panel"><div><h2>Agreed task locations</h2><p>Only the location set for each task is shown. No student live GPS is accessed.</p></div><AdminTaskMap tasks={activeTasks} /></div>}
    <section className="admin-records" aria-label={`${sections[section].title} records`}><div className="admin-records-head"><div><p className="admin-section-kicker">CASE REGISTER</p><h2>{section === "tasks" ? "Task register" : sections[section].title}</h2></div><span>{result ? `${result.totalElements} ${result.totalElements === 1 ? "record" : "records"}` : "Loading…"}</span></div>
      {!result && !error ? <div className="admin-loading" role="status">Loading records…</div> : records.length === 0 ? <Empty>{section === "tasks" ? "No ongoing tasks match these filters." : "New records will appear as activity is reported."}</Empty> : <RecordTable section={section} records={displayRecords} onSelect={(id) => { setSelected(id); setDetail(null); }} />}
      {result && result.totalPages > 1 && <div className="admin-pagination"><span>{result.totalElements} total · Page {page + 1} of {result.totalPages}</span><div><button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>Next</button></div></div>}
    </section></>}
    {selected && detail && <div className="admin-detail-backdrop" onClick={() => { setSelected(null); setDetail(null); }}><section className="admin-detail" role="dialog" aria-modal="true" aria-label="Case details" onClick={(event) => event.stopPropagation()}><button ref={closeDetail} className="admin-detail-close" onClick={() => { setSelected(null); setDetail(null); }} aria-label="Close case details">×</button><p className="admin-detail-eyebrow">PRIVATE CASE FILE · {sections[section].eyebrow}</p><h2>{section === "watchlist" ? (detail.item as Watch).posterName : section === "disputes" ? (detail.item as Dispute).taskTitle : (detail.item as Case).taskTitle}</h2><div className="admin-detail-context"><Status value={detail.item.status} /><span>Review evidence, record notes, and document a decision.</span></div>
      {section === "watchlist" && <WatchDetail item={detail.item as Watch} />}{section === "disputes" && <DisputeDetail item={detail.item as Dispute} />}{section === "cases" && <CaseDetail item={detail.item as Case} />}
      {detail.signals && <div className="admin-detail-block"><h3>Reviews and serious reports</h3>{detail.signals.map((signal) => <p key={signal.sourceId}><strong>{signal.sourceType === "REVIEW" ? `${signal.rating}★ review` : "Safety report"}</strong> · {signal.taskTitle} · {date(signal.createdAt)}<br />{signal.detail || "No written detail provided."}</p>)}</div>}
      <div className="admin-detail-block"><h3>Investigation notes</h3>{detail.notes.length ? detail.notes.map((entry) => <p key={entry.noteId}><strong>{date(entry.createdAt)}</strong> · {entry.adminClerkId}<br />{entry.note}</p>) : <p>No notes recorded.</p>}<textarea value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} placeholder="Add a factual investigation note" aria-label="Investigation note" /><button disabled={busy || !note.trim()} onClick={() => void action(`/notes/${caseType}/${selected}`, { note: note.trim() })}>Save note</button></div>
      <div className="admin-detail-block"><h3>Case decision</h3><select aria-label="New case status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}><option value="">Select status</option>{statuses.map((value) => <option key={value} value={value}>{labels(value)}</option>)}</select><textarea value={reason} maxLength={2000} onChange={(event) => setReason(event.target.value)} placeholder="Reason for this decision" aria-label="Decision reason" /><button disabled={busy || !nextStatus || !reason.trim()} onClick={() => void action(`/decisions/${caseType}/${selected}`, { status: nextStatus, reason: reason.trim() })}>Record decision</button></div>
      {section === "watchlist" && <div className="admin-detail-block"><h3>Poster controls</h3><p>Restrictions affect future publishing only. Existing tasks stay intact.</p><input type="datetime-local" aria-label="Restriction expiry" value={expiry} onChange={(event) => setExpiry(event.target.value)} /><button disabled={busy || !expiry || !reason.trim()} onClick={() => void action(`/posters/${selected}/restriction`, { expiresAt: new Date(expiry).toISOString(), reason: reason.trim() })}>Apply temporary restriction</button><button disabled={busy || !reason.trim()} onClick={() => void action(`/posters/${selected}/warnings`, { reason: reason.trim() })}>Record warning</button><button disabled={busy || !reason.trim()} onClick={() => void action(`/posters/${selected}/restriction`, { reason: reason.trim() }, "DELETE")}>Remove restriction</button></div>}
    </section></div>}
    {pendingAction && <div className="admin-confirm-backdrop"><section className="admin-confirm" role="alertdialog" aria-modal="true" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-copy"><p className="admin-detail-eyebrow">CONFIRM DECISION</p><h2 id="admin-confirm-title">Record administrator action?</h2><p id="admin-confirm-copy">This action will be saved in the audit history. Check the case details and reason before continuing.</p><div><button ref={cancelAction} type="button" onClick={() => setPendingAction(null)} disabled={busy}>Continue reviewing</button><button type="button" className="admin-confirm-submit" onClick={() => void confirmAction()} disabled={busy}>{busy ? "Saving…" : "Record action"}</button></div></section></div>}
  </div>;
}

function WatchDetail({ item }: { item: Watch }) { return <div className="admin-detail-block"><p>Account {item.posterUserId}</p><p>{item.totalReviews} reviews · Average {item.averageRating.toFixed(1)} / 5</p><p>{item.oneStarReviews} one-star · {item.twoStarReviews} two-star · {item.seriousReports} serious reports</p><p>{item.completedTasks} completed tasks · {item.paymentDisputes} payment disputes</p><p>Flagged {date(item.flaggedAt)} · Latest signal {date(item.lastSignalAt)}</p>{item.decisionReason && <p>Previous decision: {item.decisionReason}</p>}<Link href="/admin/cases">Review safety reports</Link></div>; }
function DisputeDetail({ item }: { item: Dispute }) { return <div className="admin-detail-block"><p>Case {item.disputeId} · Task {item.taskId}</p><p>{item.studentName} → {item.posterName}</p><p>Agreed {lkr(item.agreedAmountLkr)} · Reported received {item.actualAmountLkr == null ? "Not provided" : lkr(item.actualAmountLkr)}</p><p><strong>Student statement:</strong> {item.studentStatement}</p><p><strong>Poster response:</strong> {item.posterResponse || "Awaiting response"}</p><p>Poster states payment was made: {item.posterSaysPaid == null ? "No response" : item.posterSaysPaid ? "Yes" : "No"}</p>{item.outcome && <p><strong>Outcome:</strong> {item.outcome}</p>}</div>; }
function CaseDetail({ item }: { item: Case }) { return <div className="admin-detail-block"><p>Report {item.reportId} · Task {item.taskId}</p><p>{item.reporterName} → {item.posterName}</p><p>{labels(item.category)} · {date(item.createdAt)}</p><p>{item.description}</p></div>; }
