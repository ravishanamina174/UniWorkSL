"use client";
import {Reliability,useStudents} from "./reliability";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { BadgeCheck, ArrowRight, Bookmark, MapPin, Star, X } from "lucide-react";
import { STUDENT_CATEGORIES, type StudentCategory } from "@uniwork/api-contracts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GoogleMapPicker, type Coordinates } from "./google-map-picker";
import { useAuthenticatedApi } from "./use-api";
import { CategoryIcon } from "@/components/categories/category-icon";
import { ApiRequestError } from "@/services/api-client";
import { prepareQuote, type QuoteFieldErrors, type QuoteFields } from "./quote-payload";
import { VoiceInput } from "./voice-input";
import { acceptsWordEdit, countWords } from "./word-limits";

type Student = { userId: string; name: string; primaryArea: string | null; summary: string | null; primaryCategory: StudentCategory; rating: number; reviewCount: number; nicReviewed: boolean; profileImageUrl?: string | null; completedTasks: number; achievement: string };
type Quote = { directTaskId: string; studentName: string; description: string; amountLkr: number; locationAddress: string; status: string; counterAmountLkr?: number | null; taskId?: string | null };
const emptyQuote = { description: "", scheduledAt: "", amountLkr: "", locationAddress: "" };

export function StudentCategoriesPage() {
  const api = useAuthenticatedApi();
  const [category, setCategory] = useState<StudentCategory | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [view, setView] = useState<"browse" | "saved" | "quotes">("browse");
  const highlighted = useRef<string | null>(null);
  const [saved, setSaved] = useState<Student[]>([]);
  const scores=useStudents([...students,...saved].map(s=>s.userId));
  const [selected, setSelected] = useState<Student | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState(emptyQuote);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<QuoteFieldErrors>({});
  const resultsRef = useRef<HTMLElement>(null);
  const categoryRequest = useRef(0);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const loadQuotes = useCallback(() => api<Quote[]>("/api/v1/poster/direct-tasks").then(setQuotes).catch(() => setError("Sent quotes could not be loaded.")), [api]);
  useEffect(() => { void api<Student[]>("/api/v1/poster/saved-students").then(setSaved).catch(() => setError("Saved students could not be loaded.")); }, [api]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("quote");
    if (id || window.location.hash === "#sent-quotes") {
      const frame = requestAnimationFrame(() => setView("quotes"));
      return () => cancelAnimationFrame(frame);
    }
  }, []);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("quote");
    if (view !== "quotes" || !id || highlighted.current === id) return;
    const element = document.getElementById(`quote-${id}`);
    if (element) {
      highlighted.current = id;
      element.scrollIntoView({ block: "center" });
      element.classList.add("selected");
    }
  }, [quotes, view]);
  async function toggleSaved(student: Student) { try { const exists = saved.some((item) => item.userId === student.userId); await api(`/api/v1/poster/saved-students/${student.userId}`, { method: exists ? "DELETE" : "PUT" }); setSaved((current) => exists ? current.filter((item) => item.userId !== student.userId) : [student, ...current]); } catch (cause) { setError(cause instanceof Error ? cause.message : "Saved students could not be updated."); } }
  useEffect(() => { void loadQuotes(); const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void loadQuotes();},30000); return()=>window.clearInterval(timer); }, [loadQuotes]);
  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setSelected(null); setQuoteOpen(false); } };
    document.addEventListener("keydown", onKey); return () => document.removeEventListener("keydown", onKey);
  }, [selected]);
  useEffect(() => {
    if (!category) return;
    const frame = requestAnimationFrame(scrollToResults);
    return () => cancelAnimationFrame(frame);
  }, [category]);
  function scrollToResults() {
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }
  async function choose(value: StudentCategory) {
    const request = ++categoryRequest.current;
    if (category === value) requestAnimationFrame(scrollToResults);
    setCategory(value); setStudents([]); setSelected(null); setLoading(true); setError("");
    try {
      const matches = await api<Student[]>(`/api/v1/public/categories/${value}/students`);
      if (request === categoryRequest.current) setStudents(matches);
    } catch (cause) {
      if (request === categoryRequest.current) setError(cause instanceof Error ? cause.message : "Students could not be loaded.");
    } finally {
      if (request === categoryRequest.current) setLoading(false);
    }
  }
  function updateQuote(field: keyof QuoteFields, value: string) {
    if (field === "description" && !acceptsWordEdit(quote.description, value, 200, 2000)) {
      setFieldErrors((current) => ({ ...current, description: "Work description is limited to 200 words and 2,000 characters." }));
      return;
    }
    setQuote((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const prepared = prepareQuote(selected.userId, selected.primaryCategory, quote, location);
    setFieldErrors(prepared.errors);
    if (!prepared.payload) { setError("Review the highlighted fields and try again."); return; }
    setSending(true); setError("");
    try {
      await api("/api/v1/poster/direct-tasks", { method: "POST", body: JSON.stringify(prepared.payload) });
      setQuotes(await api<Quote[]>("/api/v1/poster/direct-tasks"));
      setView("quotes");
      setQuoteOpen(false); setSelected(null); setQuote(emptyQuote); setLocation(null); setFieldErrors({});
    } catch (cause) {
      if (cause instanceof ApiRequestError && cause.code === "VALIDATION_FAILED") {
        const errors = { ...cause.fieldErrors } as Record<string, string>;
        if (errors.latitude || errors.longitude) errors.location = errors.latitude || errors.longitude;
        setFieldErrors(errors);
        setError("Review the highlighted fields and try again.");
      } else setError(cause instanceof Error ? cause.message : "Quote could not be sent.");
    } finally { setSending(false); }
  }
  async function decide(item: Quote, action: "ACCEPT" | "REJECT") {
    try { const updated = await api<Quote>(`/api/v1/poster/direct-tasks/${item.directTaskId}/action`, { method: "POST", body: JSON.stringify({ action }) }); setQuotes((current) => current.map((quote) => quote.directTaskId === item.directTaskId ? updated : quote)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Counteroffer could not be updated."); }
  }
  const active = STUDENT_CATEGORIES.find((item) => item.value === category);
  const pendingQuotes = quotes.filter((item) => item.status === "SENT" || item.status === "COUNTEROFFERED");
  const historyQuotes = quotes.filter((item) => !pendingQuotes.includes(item));
  return <div className="dashboard-content-stack student-categories-page">
    <header className="dashboard-page-head"><div><p className="eyebrow">FIND THE RIGHT STUDENT</p><h1>Student Categories</h1><p>Explore discoverable student profiles and send a private task offer.</p></div></header>
    <div className="student-switch" role="group" aria-label="Student workspace">
      <button aria-pressed={view === "browse"} onClick={() => setView("browse")}>Browse</button>
      <button aria-pressed={view === "saved"} onClick={() => setView("saved")}>Saved <span>{saved.length}</span></button>
      <button aria-pressed={view === "quotes"} onClick={() => setView("quotes")}>Sent quotes {pendingQuotes.length > 0 && <span aria-label={pendingQuotes.length + " pending"}>{pendingQuotes.length}</span>}</button>
    </div>
    {view === "browse" && <section className="category-workspace-section">
      <h2>What kind of help do you need?</h2>
      <div className="category-workspace-grid">
        {STUDENT_CATEGORIES.map(item => <button type="button" className={`category-workspace-card${category === item.value ? " selected" : ""}`}
          aria-pressed={category === item.value} key={item.value} onClick={() => void choose(item.value)}>
          <span className="category-card-icon"><CategoryIcon category={item.value} size={18} /></span>
          <span className="category-card-title">{item.label}</span>
        </button>)}
      </div>
    </section>}
    {view === "saved" && <section className="category-workspace-section"><div className="dashboard-section-head"><h2>Saved Students</h2><p>Students you bookmarked for future work.</p></div>{saved.length ? <div className="saved-students-grid">{saved.map((student) => <article className="saved-student-card" key={student.userId}><span className="category-student-avatar">{student.profileImageUrl ? <img src={student.profileImageUrl} alt="" /> : student.name.slice(0,1)}</span><strong>{student.name}</strong><small>{STUDENT_CATEGORIES.find((item) => item.value === student.primaryCategory)?.label} · {student.primaryArea || "Sri Lanka"}</small><small>{student.reviewCount ? `★ ${student.rating.toFixed(1)}/5` : "No ratings yet"} · {student.nicReviewed ? "NIC Reviewed" : "NIC not reviewed"}</small><small>{student.completedTasks} completed · {student.achievement}</small><Reliability value={scores[student.userId]}/><div className="saved-student-actions"><button type="button" onClick={() => setSelected(student)}>View profile</button><button type="button" onClick={() => void toggleSaved(student)}>Remove</button></div></article>)}</div> : <div className="category-empty">No saved students yet. Open a student profile to bookmark them.</div>}</section>}
    {error && !(selected && quoteOpen) && <div className="form-alert" role="alert">{error}</div>}
    {view === "browse" && category && <section ref={resultsRef} className="category-workspace-section category-results"><div className="dashboard-section-head"><h2>{active?.label} students</h2><p>Only students who chose to make their profiles discoverable appear here.</p></div>{loading ? <p role="status">Loading students…</p> : students.length ? <div className="category-student-grid">{students.map((student) => <button type="button" className="category-student-card" key={student.userId} onClick={() => { setError(""); setSelected(student); }}><span className="category-student-avatar" aria-hidden="true">{student.profileImageUrl ? <img src={student.profileImageUrl} alt="" /> : student.name.slice(0, 1)}</span><strong>{student.name}</strong><span><MapPin size={14} /> {student.primaryArea || "Sri Lanka"}</span><p>{student.summary || "No public summary yet."}</p><span className="category-student-footer"><span>{student.reviewCount ? `★ ${student.rating.toFixed(1)}/5 (${student.reviewCount})` : "No Student ratings yet"}</span>{student.nicReviewed && <span className="public-verified"><BadgeCheck size={14} /> NIC Reviewed</span>}</span><Reliability value={scores[student.userId]}/><span className="category-student-view">View profile <ArrowRight size={15} /></span></button>)}</div> : <div className="category-empty">No discoverable students in this category yet.</div>}</section>}
    {view === "quotes" && <section id="sent-quotes" className="category-workspace-section"><div className="dashboard-section-head"><h2>Sent Quotes</h2><p>Pending offers first, with processed quotes kept in history.</p></div><h3>Pending / Counteroffers <span>({pendingQuotes.length})</span></h3>{pendingQuotes.length ? <div className="sent-quotes-grid">{pendingQuotes.map((item) => <QuoteCard key={item.directTaskId} item={item} decide={decide} />)}</div> : <div className="category-empty">No pending quotes or counteroffers.</div>}<h3>Quote history <span>({historyQuotes.length})</span></h3>{historyQuotes.length ? <div className="sent-quotes-grid">{historyQuotes.map((item) => <QuoteCard key={item.directTaskId} item={item} decide={decide} />)}</div> : <div className="category-empty">Processed quotes will appear here.</div>}</section>}
    {selected && <div className="category-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setQuoteOpen(false); } }}><section className="category-dialog" role="dialog" aria-modal="true" aria-label={quoteOpen ? `Send a Quote to ${selected.name}` : `${selected.name} profile`}><button className="category-dialog-close" type="button" aria-label="Close" onClick={() => { setSelected(null); setQuoteOpen(false); }}><X size={19} /></button>{quoteOpen ? <form noValidate onSubmit={(event) => void send(event)}><p className="eyebrow">PRIVATE OFFER</p><h2>Send a Quote to {selected.name}</h2><Reliability value={scores[selected.userId]}/>{error && <div className="form-alert" role="alert">{error}</div>}<div className="form-grid"><div className="form-field form-field-full"><label htmlFor="quote-work-description">Work description</label><Textarea id="quote-work-description" required maxLength={2000} rows={3} aria-invalid={Boolean(fieldErrors.description)} value={quote.description} onChange={(event) => updateQuote("description", event.target.value)} /><VoiceInput field="Work description" value={quote.description} onChange={(next) => updateQuote("description", next)} maxWords={200} maxLength={2000} /><small className={countWords(quote.description) >= 200 ? "word-count-limit" : ""}>{countWords(quote.description)} / 200 words{countWords(quote.description) >= 200 ? " · Limit reached" : ""}</small>{fieldErrors.description && <small className="field-error">{fieldErrors.description}</small>}</div><label className="form-field"><span>Date and time</span><input required type="datetime-local" aria-invalid={Boolean(fieldErrors.scheduledAt)} value={quote.scheduledAt} onChange={(event) => updateQuote("scheduledAt", event.target.value)} />{fieldErrors.scheduledAt && <small className="field-error">{fieldErrors.scheduledAt}</small>}</label><label className="form-field"><span>Budget (LKR)</span><input required min="0.01" step="0.01" type="number" aria-invalid={Boolean(fieldErrors.amountLkr)} value={quote.amountLkr} onChange={(event) => updateQuote("amountLkr", event.target.value)} />{fieldErrors.amountLkr && <small className="field-error">{fieldErrors.amountLkr}</small>}</label><label className="form-field form-field-full"><span>Readable task address</span><input required maxLength={500} aria-invalid={Boolean(fieldErrors.locationAddress)} value={quote.locationAddress} onChange={(event) => updateQuote("locationAddress", event.target.value)} />{fieldErrors.locationAddress && <small className="field-error">{fieldErrors.locationAddress}</small>}</label><div className="form-field form-field-full"><GoogleMapPicker manualCoordinatesAvailable={false} value={location} onChange={(coordinates) => { setLocation(coordinates); setFieldErrors((current) => ({ ...current, location: undefined })); }} onAddressChange={(address) => setQuote((current) => ({ ...current, locationAddress: address }))} />{fieldErrors.location && <small className="field-error">{fieldErrors.location}</small>}</div></div><div className="form-actions"><Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send Quote"}</Button><Button type="button" variant="secondary" onClick={() => setQuoteOpen(false)}>Back to profile</Button></div></form> : <div><p className="eyebrow">STUDENT PROFILE</p><h2>{selected.name}</h2><Reliability value={scores[selected.userId]} expanded/><p className="category-dialog-location"><MapPin size={16} /> {selected.primaryArea || "Sri Lanka"}</p><p className="category-dialog-summary">{selected.summary || "No public summary yet."}</p><div className="category-dialog-facts"><span>{STUDENT_CATEGORIES.find((item) => item.value === selected.primaryCategory)?.label}</span><span><Star size={15} /> {selected.reviewCount ? `${selected.rating.toFixed(1)}/5 (${selected.reviewCount} reviews)` : "No Student ratings yet"}</span>{selected.nicReviewed && <span className="public-verified"><BadgeCheck size={15} /> NIC Reviewed</span>}</div><Button type="button" variant="secondary" onClick={() => void toggleSaved(selected)}><Bookmark size={16} /> {saved.some((item) => item.userId === selected.userId) ? "Unsave" : "Save student"}</Button> <span className="achievement-badge" data-level={selected.achievement}>{selected.completedTasks} completed · {selected.achievement}</span> <Button type="button" onClick={() => { setError(""); setQuoteOpen(true); }}>Send a Quote <ArrowRight size={16} /></Button></div>}</section></div>}
  </div>;
}

function QuoteCard({ item, decide }: { item: Quote; decide: (item: Quote, action: "ACCEPT" | "REJECT") => void }) {
  return <article id={`quote-${item.directTaskId}`} className="sent-quote-card"><div className="sent-quote-top"><strong>{item.studentName}</strong><span className="sent-quote-status" data-status={item.status}>{item.status.replaceAll("_", " ")}</span></div><p>{item.description}</p><div className="sent-quote-meta"><span>LKR {Number(item.amountLkr).toLocaleString("en-LK")}</span><span>{item.locationAddress}</span></div>{item.counterAmountLkr && <p className="sent-quote-counter">Proposed budget: LKR {Number(item.counterAmountLkr).toLocaleString("en-LK")}</p>}{item.taskId && item.status === "ACCEPTED" && <Link href={`/dashboard/tasks/${item.taskId}`} className="sent-quote-task-link">Open task details and cancellation</Link>}{item.status === "COUNTEROFFERED" && <div className="form-actions"><Button type="button" onClick={() => decide(item, "ACCEPT")}>Accept counteroffer</Button><Button type="button" variant="secondary" onClick={() => decide(item, "REJECT")}>Reject</Button></div>}</article>;
}
