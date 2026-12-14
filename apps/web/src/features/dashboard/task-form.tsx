"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { STUDENT_CATEGORIES, type Task, type TaskInput, type StudentCategory } from "@uniwork/api-contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiRequestError } from "@/services/api-client";
import { useAuthenticatedApi } from "./use-api";
import { GoogleMapPicker, type Coordinates } from "./google-map-picker";
import { isValidCoordinatePair, parseRequiredSkills } from "./task-form-validation";
import { VoiceInput } from "./voice-input";
import { acceptsWordEdit, countWords } from "./word-limits";

export function TaskForm({ initial, taskId, republishFrom }: { initial?: Task; taskId?: string; republishFrom?: string }) {
  const api = useAuthenticatedApi();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [savedTaskId, setSavedTaskId] = useState(taskId ?? "");
  const [latitude, setLatitude] = useState(initial?.latitude?.toString() ?? "");
  const [longitude, setLongitude] = useState(initial?.longitude?.toString() ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState<StudentCategory | "">(initial?.category ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [wordError, setWordError] = useState<{ field: "title" | "description"; message: string } | null>(null);
  const location: Coordinates | null = latitude !== "" && longitude !== "" && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
    ? { latitude: Number(latitude), longitude: Number(longitude) } : null;

  function setCoordinates(coordinates: Coordinates) {
    setLatitude(coordinates.latitude.toFixed(6));
    setLongitude(coordinates.longitude.toFixed(6));
  }

  function updateText(field: "title" | "description", current: string, next: string) {
    const maxWords = field === "title" ? 20 : 200;
    const maxLength = field === "title" ? 120 : 5000;
    if (!acceptsWordEdit(current, next, maxWords, maxLength)) {
      setWordError({ field, message: `${field === "title" ? "Title" : "Description"} is limited to ${maxWords} words and ${maxLength} characters.` });
      return;
    }
    setWordError(null);
    if (field === "title") setTitle(next); else setDescription(next);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>, publish: boolean) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setVerificationRequired(false);
    const form = new FormData(event.currentTarget);
    const skillInput = parseRequiredSkills(String(form.get("requiredSkills") ?? ""));
    if (skillInput.error) { setError(skillInput.error); setSaving(false); return; }
    const payload: TaskInput = {
      title: String(form.get("title") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      amountLkr: Number(form.get("amountLkr")),
      taskDateTime: String(form.get("taskDateTime") ?? ""),
      locationAddress: String(form.get("locationAddress") ?? "").trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      requiredSkills: skillInput.skills ?? [],
      category: category || undefined,
    };
    if (countWords(payload.title) > 20 || countWords(payload.description) > 200) {
      setError("Keep the title within 20 words and the description within 200 words."); setSaving(false); return;
    }
    if (!latitude || !longitude || !isValidCoordinatePair(payload.latitude, payload.longitude)) {
      setError("Choose a location or enter valid latitude and longitude coordinates."); setSaving(false); return;
    }
    try {
      let result: Task;
      if (republishFrom) {
        result = await api<Task>(`/api/v1/poster/tasks/${republishFrom}/republish`, { method: "POST", body: JSON.stringify(payload) });
      } else if (savedTaskId) {
        result = await api<Task>(`/api/v1/poster/tasks/${savedTaskId}`, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        result = await api<Task>("/api/v1/poster/tasks", { method: "POST", body: JSON.stringify(payload) });
        setSavedTaskId(result.taskId);
      }
      if (publish && !republishFrom) result = await api<Task>(`/api/v1/poster/tasks/${result.taskId}/publish`, { method: "POST" });
      router.push(`/dashboard/tasks/${result.taskId}`);
      router.refresh();
    } catch (cause) {
      setVerificationRequired(cause instanceof ApiRequestError && cause.code === "NIC_VERIFICATION_REQUIRED");
      setError(cause instanceof ApiRequestError ? cause.message : cause instanceof Error ? cause.message : "The task could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return <form className="dashboard-form" onSubmit={(event) => { const submitter = (event.nativeEvent as SubmitEvent).submitter; const publish = submitter instanceof HTMLButtonElement && submitter.dataset.publish === "true"; void handleSubmit(event, publish); }}>
    <section className="form-section"><div className="form-section-heading"><h2>Task information</h2><p>Use clear details so students can understand the work.</p></div>
      <div className="form-grid">
        <div className="form-field form-field-full"><label htmlFor="task-title">Title</label><Input id="task-title" name="title" maxLength={120} required value={title} onChange={(event) => updateText("title", title, event.target.value)} placeholder="e.g. Help move a bookshelf" /><VoiceInput field="Title" value={title} onChange={(next) => updateText("title", title, next)} maxWords={20} maxLength={120} /><small className={countWords(title) >= 20 ? "word-count-limit" : ""}>{countWords(title)} / 20 words{countWords(title) >= 20 ? " · Limit reached" : ""}</small>{wordError?.field === "title" && <small className="word-count-limit" role="status">{wordError.message}</small>}</div>
        <div className="form-field form-field-full"><label htmlFor="task-description">Description</label><Textarea id="task-description" name="description" maxLength={5000} rows={5} required value={description} onChange={(event) => updateText("description", description, event.target.value)} placeholder="Describe the work, timing, and anything the student should bring." /><VoiceInput field="Description" value={description} onChange={(next) => updateText("description", description, next)} maxWords={200} maxLength={5000} /><small className={countWords(description) >= 200 ? "word-count-limit" : ""}>{countWords(description)} / 200 words{countWords(description) >= 200 ? " · Limit reached" : ""}</small>{wordError?.field === "description" && <small className="word-count-limit" role="status">{wordError.message}</small>}</div>
        <label className="form-field"><span>Amount (LKR)</span><Input name="amountLkr" type="number" min="0.01" max="9999999999.99" step="0.01" inputMode="decimal" required defaultValue={initial?.amountLkr ?? ""} /></label>
        <label className="form-field"><span>Task date and time (Sri Lanka)</span><Input name="taskDateTime" type="datetime-local" required defaultValue={initial?.taskDateTime?.slice(0, 16) ?? ""} /></label>
        <label className="form-field form-field-full"><span>Required skills</span><Input name="requiredSkills" maxLength={1800} required defaultValue={initial?.requiredSkills.join(", ") ?? ""} placeholder="Gardening, lifting, careful handling" /><small>Separate skills with commas, up to 20 skills.</small></label>
        <label className="form-field"><span>Task category</span><select required value={category} onChange={(event) => setCategory(event.target.value as StudentCategory)}><option value="">Choose a category</option>{STUDENT_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      </div>
    </section>
    <section className="form-section"><div className="form-section-heading"><h2>Task location</h2><p>Select the work location and enter its address.</p></div>
      <div className="form-grid">
        <label className="form-field form-field-full"><span>Location / address</span><Input name="locationAddress" autoComplete="street-address" maxLength={500} required defaultValue={initial?.locationAddress ?? ""} placeholder="Street, area, town or city" /></label>
        <div className="form-field form-field-full"><GoogleMapPicker value={location} onChange={setCoordinates} /></div>
        <label className="form-field"><span>Latitude</span><Input type="number" min="-90" max="90" step="0.000001" inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} required /></label>
        <label className="form-field"><span>Longitude</span><Input type="number" min="-180" max="180" step="0.000001" inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} required /></label>
      </div>
    </section>
    {error ? <div className="form-alert" role="alert">{verificationRequired ? <strong>NIC Verification Required. </strong> : null}{error} {verificationRequired ? <Link href="/dashboard/profile">Verify your NIC in Profile</Link> : null}{savedTaskId ? <> Draft saved. <Link href={`/dashboard/tasks/${savedTaskId}`}>Open task</Link></> : null}</div> : null}
    <div className="form-actions"><Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>{!republishFrom&&<Button type="submit" variant="secondary" disabled={saving}>{saving ? "Saving…" : "Save draft"}</Button>}<Button type="submit" data-publish="true" disabled={saving}>{saving ? "Saving…" : "Publish task"}</Button></div>
  </form>;
}
