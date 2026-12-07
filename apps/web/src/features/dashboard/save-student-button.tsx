"use client";
import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import type { Achievement } from "@uniwork/api-contracts";
import { useAuthenticatedApi } from "./use-api";
export function SaveStudentButton({ studentId }: { studentId: string }) {
  const api = useAuthenticatedApi(); const [saved, setSaved] = useState(false); const [discoverable, setDiscoverable] = useState(false); const [achievement, setAchievement] = useState<Achievement | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  useEffect(() => { let active = true; void api<Achievement>(`/api/v1/poster/students/${studentId}/achievement`).then((value) => { if (active) setAchievement(value); }).catch(() => {}); void api(`/api/v1/public/students/${studentId}`).then(() => { if (active) setDiscoverable(true); }).catch(() => {}); void api<{ userId: string }[]>("/api/v1/poster/saved-students").then((items) => { if (active) setSaved(items.some((item) => item.userId === studentId)); }).catch(() => {}); return () => { active = false; }; }, [api, studentId]);
  async function toggle() { if (busy) return; setBusy(true); setMessage(""); try { await api(`/api/v1/poster/saved-students/${studentId}`, { method: saved ? "DELETE" : "PUT" }); setSaved(!saved); } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not update saved students."); } finally { setBusy(false); } }
  if (!achievement) return null;
  return <span><span className="achievement-badge" data-level={achievement.achievement}>{achievement.completedTasks} completed · {achievement.achievement}</span> {discoverable && <button type="button" className="save-student-button" disabled={busy} onClick={() => void toggle()}><Bookmark size={15} /> {saved ? "Unsave student" : "Save student"}</button>}{message && <small role="alert">{message}</small>}</span>;
}
