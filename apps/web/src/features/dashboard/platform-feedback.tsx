"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, ChevronDown, MessageSquare, Send } from "lucide-react";
import { FEEDBACK_AREAS, type FeedbackArea, type FeedbackInput } from "@uniwork/api-contracts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuthenticatedApi } from "./use-api";
import { countWords } from "./word-limits";

export function PlatformFeedback() {
  const api = useAuthenticatedApi();
  const pending = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [areas, setAreas] = useState<FeedbackArea[]>([]);
  const [thoughts, setThoughts] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  function toggleArea(value: FeedbackArea) {
    setAreas((current) => current.includes(value) ? current.filter((area) => area !== value) : [...current, value]);
    setError("");
    setSuccess(false);
  }

  function updateThoughts(value: string) {
    if (value.length > 4000 || countWords(value) > 200) {
      setError("Your thoughts are limited to 200 words and 4,000 characters.");
      return;
    }
    setThoughts(value);
    setError("");
    setSuccess(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const clean = thoughts.trim();
    if (!areas.length && !clean) { setError("Select an improvement area or write your thoughts."); return; }
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      const payload: FeedbackInput = { areas, thoughts: clean || null };
      await api<void>("/api/v1/feedback", { method: "POST", body: JSON.stringify(payload) });
      setAreas([]);
      setThoughts("");
      setSuccess(true);
      setExpanded(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Feedback could not be sent. Please try again.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <section className="platform-feedback" aria-label="Platform feedback">
    <div className="platform-feedback-head">
      <span className="platform-feedback-icon"><MessageSquare size={19} aria-hidden="true" /></span>
      <div><h2>Help Us Improve UniWorkSL</h2><p>Tell us what would make your experience better.</p></div>
      <button type="button" className="platform-feedback-expand" aria-expanded={expanded} aria-controls="platform-feedback-form" onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "Share feedback"}<ChevronDown size={16} aria-hidden="true" /></button>
    </div>
    {success && <p className="platform-feedback-success" role="status"><CheckCircle2 size={17} aria-hidden="true" />Thank you! Your feedback helps us improve UniWorkSL.</p>}
    <div id="platform-feedback-form" className={`platform-feedback-reveal${expanded ? " open" : ""}`} aria-hidden={!expanded} inert={!expanded}>
      <form onSubmit={(event) => void submit(event)}>
        <fieldset><legend>What should we improve? <span>Select any that apply.</span></legend><div className="platform-feedback-chips">{FEEDBACK_AREAS.map((area, index) => <button key={area.value} type="button" className="platform-feedback-chip" data-tone={index % 5} aria-pressed={areas.includes(area.value)} onClick={() => toggleArea(area.value)}>{area.label}</button>)}</div></fieldset>
        <label className="platform-feedback-thoughts" htmlFor="platform-feedback-thoughts"><span>Your Thoughts <small>Optional</small></span><Textarea id="platform-feedback-thoughts" maxLength={4000} rows={4} value={thoughts} onChange={(event) => updateThoughts(event.target.value)} placeholder="Share an idea, a difficulty, or something you would change." /><small className={countWords(thoughts) >= 200 ? "word-count-limit" : ""}>{countWords(thoughts)} / 200 words{countWords(thoughts) >= 200 ? " · Limit reached" : ""}</small></label>
        {error && <p className="platform-feedback-error" role="alert">{error}</p>}
        <div className="platform-feedback-actions"><Button type="submit" disabled={saving}><Send size={15} aria-hidden="true" />{saving ? "Sending…" : "Send Feedback"}</Button></div>
      </form>
    </div>
  </section>;
}
