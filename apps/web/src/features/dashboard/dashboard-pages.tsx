"use client";
import {Reliability,useStudents} from "./reliability";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Activity, ArrowDown, ArrowRight, BriefcaseBusiness, CalendarDays, CheckCircle2, ClipboardList, FileClock, Grid2X2, MapPin, Plus, Search, Send } from "lucide-react";
import type { PageResponse, PosterExecution, Task, TaskApplication, TaskStatus, TaskSummary } from "@uniwork/api-contracts";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { ApiRequestError } from "@/services/api-client";
import { useAuthenticatedApi } from "./use-api";
import { formatLkr, formatSriLankaDate, taskStatusLabel } from "./task-ui";
import { TaskForm } from "./task-form";
import { CommitmentPanel } from "./commitment-panel";
import { WithdrawnApplication } from "./withdrawn-application";
import { RepublishTask } from "./republish-task";
import { PaymentDisputePanel } from "./payment-dispute-panel";
import { PlatformFeedback } from "./platform-feedback";
import { SaveStudentButton } from "./save-student-button";

const statuses: Array<TaskStatus | ""> = ["", "DRAFT", "PUBLISHED", "ACCEPTED", "STARTED", "ONGOING", "COMPLETED", "CANCELLED", "CLOSED"];

function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge className={`status-${status.toLowerCase()}`}>{taskStatusLabel(status)}</Badge>;
}

function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <header className="dashboard-page-head"><div>{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}<h1>{title}</h1>{description ? <p>{description}</p> : null}</div>{action}</header>;
}

export function DashboardHomePage() {
  const api = useAuthenticatedApi();
  const [summary, setSummary] = useState<TaskSummary | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") setAttempt((value) => value + 1); }, 30000);
    void api<TaskSummary>("/api/v1/poster/tasks/summary").then((data) => { if (active) setSummary(data); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Workspace summary could not be loaded."); });
    return () => { active = false; window.clearInterval(timer); };
  }, [api, attempt]);
  if (error) return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK POSTER WORKSPACE" title="Dashboard" description="A current view of your task activity." /><div className="form-alert" role="alert">{error}</div><Button variant="secondary" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Try again</Button></div>;
  if (!summary) return <LoadingState label="Loading your dashboard" />;
  const metrics = [
    { label: "Total posted", value: summary.totalPosted, icon: ClipboardList, tone: "orange", hint: "All task records" },
    { label: "Published", value: summary.published, icon: Send, tone: "blue", hint: "Visible to students" },
    { label: "Accepted", value: summary.accepted, icon: CheckCircle2, tone: "green", hint: "Students selected" },
    { label: "Ongoing", value: summary.ongoing, icon: Activity, tone: "teal", hint: "Work in progress" },
    { label: "Completed", value: summary.completed, icon: BriefcaseBusiness, tone: "neutral", hint: "Finished tasks" },
    { label: "Pending applications", value: summary.pendingApplications, icon: FileClock, tone: "amber", hint: "Awaiting your review" },
  ];
  return <div className="dashboard-content-stack dashboard-home"><section className="dashboard-home-hero"><PageHeader eyebrow="TASK POSTER WORKSPACE" title="Dashboard" description="A current view of your task activity." action={<ButtonLink href="/dashboard/tasks/new"><Plus size={16} /> Create task</ButtonLink>} /><div className="dashboard-home-hero-detail"><span className="dashboard-home-pulse" /> Your workspace at a glance <span>·</span> {summary.pendingApplications} application{summary.pendingApplications === 1 ? "" : "s"} awaiting review</div></section>
    <section className="dashboard-home-metrics" aria-label="Task summary"><div className="dashboard-home-section-heading"><div><p className="eyebrow">TASK ACTIVITY</p><h2>Overview</h2></div><span>Current totals</span></div><div className="metric-grid">{metrics.map(({ label, value, icon: Icon, tone, hint }) => <article className={`metric-panel metric-${tone}`} key={label}><div className="metric-panel-top"><span>{label}</span><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></div><strong>{value}</strong><small>{hint}</small></article>)}</div></section>
    <section className="dashboard-section dashboard-home-actions"><div className="dashboard-section-head"><div><p className="eyebrow">NEXT STEPS</p><h2>Keep work moving</h2><p>Manage tasks and review student applications from your workspace.</p></div></div><div className="quick-actions"><Link href="/dashboard/tasks"><BriefcaseBusiness size={18} /><span><strong>View posted tasks</strong><small>Open your task list</small></span><ArrowRight size={16} /></Link><Link href="/dashboard/applications"><CalendarDays size={18} /><span><strong>Review applications</strong><small>{summary.pendingApplications} pending</small></span><ArrowRight size={16} /></Link><Link href="/dashboard/student-categories"><Grid2X2 size={18} /><span><strong>Explore student categories</strong><small>Find students by skill</small></span><ArrowRight size={16} /></Link></div></section>
    <PlatformFeedback />
  </div>;
}

function TaskGroup({ title, tasks, history = false }: { title: string; tasks: Task[]; history?: boolean }) {
  const [limit, setLimit] = useState(10);
  return <section className={history ? "work-group work-history" : "work-group"} aria-label={title}>
    <h2>{title} <span>{tasks.length}</span></h2>
    {!tasks.length && <p className="work-empty">No ongoing or upcoming tasks.</p>}
    {tasks.slice(0, limit).map(task => <div key={task.taskId}><Link key={task.taskId} id={`task-${task.taskId}`} className="work-entry" href={`/dashboard/tasks/${task.taskId}`}>
      <div className="work-copy">
        <div className="work-title"><strong>{task.title}</strong><TaskStatusBadge status={task.status} /></div>
        <div className="work-meta">
          <span><CalendarDays size={14} />{formatSriLankaDate(task.taskDateTime)}</span>
          <span><MapPin size={14} />{task.locationAddress}</span>
        </div>
        {!history && task.requiredSkills.length > 0 && <div className="skill-list">{task.requiredSkills.map(skill => <Badge key={skill}>{skill}</Badge>)}</div>}
      </div>
      <b>{formatLkr(task.amountLkr)}</b><ArrowRight size={17} />
    </Link>{task.status === "CANCELLED" && <RepublishTask task={task}/>}</div>)}
    {tasks.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + 10)}>Show more ({tasks.length - limit})</Button>}
  </section>;
}

function scheduledTime(task: Task) {
  const value = task.taskDateTime;
  return Date.parse(/[zZ]|[+-][0-9]{2}:[0-9]{2}$/.test(value) ? value : value + "+05:30");
}

export function PostedTasksPage() {
  const api = useAuthenticatedApi();
  const [result, setResult] = useState<{ tasks: Task[]; now: number } | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [focusedApplication,setFocusedApplication]=useState<{task:string;application:string}|null>(null);
  useEffect(()=>{const q=new URLSearchParams(window.location.search);if(q.get("focus")&&q.get("application"))void Promise.resolve().then(()=>setFocusedApplication({task:q.get("focus")!,application:q.get("application")!}));},[]);
  const [status, setStatus] = useState<TaskStatus | "">("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: number;
    async function refresh() {
      try {
        // The default endpoint mixes history and active tasks in creation order.
        const tasks = new Map<string, Task>();
        const params = new URLSearchParams({ size: "50" });
        if (appliedSearch) params.set("search", appliedSearch);
        if (status) params.set("status", status);
        for (let page = 0; active; page++) {
          params.set("page", String(page));
          const data = await api<PageResponse<Task>>(`/api/v1/poster/tasks?${params}`);
          for (const task of data.content) tasks.set(task.taskId, task);
          if (!(page + 1 < data.totalPages) || !data.content.length) break;
        }
        if (active) { setResult({ tasks: [...tasks.values()], now: Date.now() }); setError(""); }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Tasks could not be loaded.");
      }
    }
    async function poll(initial = false) {
      if (initial || document.visibilityState === "visible") await refresh();
      if (active) timer = window.setTimeout(poll, 30000);
    }
    void poll(true);
    return () => { active = false; window.clearTimeout(timer); };
  }, [api, appliedSearch, status, attempt]);

  const live: Task[] = [], upcoming: Task[] = [], earlier: Task[] = [], drafts: Task[] = [], history: Task[] = [];
  if (result) for (const task of result.tasks) {
    if (["COMPLETED", "CANCELLED", "CLOSED"].includes(task.status)) history.push(task);
    else if (task.status === "DRAFT") drafts.push(task);
    else if (["STARTED", "ONGOING"].includes(task.status)) live.push(task);
    else if (scheduledTime(task) >= result.now) upcoming.push(task);
    else earlier.push(task);
  }
  const chronological = (a: Task, b: Task) => scheduledTime(a) - scheduledTime(b);
  const schedule = [...live.sort(chronological), ...upcoming.sort(chronological)];
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK MANAGEMENT" title="Posted Tasks" description="Your schedule and task history in Sri Lanka time." action={<ButtonLink href="/dashboard/tasks/new"><Plus size={16} /> Create task</ButtonLink>} />
    {focusedApplication&&<WithdrawnApplication id={focusedApplication.application}/>}
    <form className="task-filter-bar" onSubmit={(event) => { event.preventDefault();  if (search.trim() !== appliedSearch) setResult(null); setAppliedSearch(search.trim()); }}><label className="search-field"><span className="sr-only">Search tasks</span><Search size={16} aria-hidden="true" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your tasks" /></label><label className="filter-field"><span className="sr-only">Filter by status</span><select className="ui-input" value={status} onChange={(event) => { setResult(null); setStatus(event.target.value as TaskStatus | "");  }}><option value="">All statuses</option>{statuses.filter(Boolean).map((value) => <option key={value} value={value}>{taskStatusLabel(value as TaskStatus)}</option>)}</select></label><Button type="submit" variant="secondary">Search</Button></form>
    {error && <div className="form-alert" role="alert">{error} <button className="text-button" onClick={() => setAttempt(attempt + 1)}>Try again</button></div>}
    {!result && !error && <LoadingState label="Loading posted tasks" />}
    {result && (result.tasks.length || (!status && !appliedSearch) ? <>
      {(schedule.length > 0 || (!status && !appliedSearch)) && <TaskGroup title="Ongoing & upcoming" tasks={schedule} />}
      {!!earlier.length && <TaskGroup title="Past scheduled time" tasks={earlier.sort(chronological).reverse()} />}
      {!!drafts.length && <TaskGroup title="Drafts" tasks={drafts} />}
      {!!history.length && <TaskGroup title="Task history" history tasks={history.sort(chronological).reverse()} />}
    </> : <EmptyState icon={<BriefcaseBusiness size={20} />} title="No matching tasks" description="Try changing your search or filters." />)}
  </div>;
}

export function CreateTaskPage() {
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK MANAGEMENT" title="Create a task" description="Save as a draft or publish when the details are ready." /><TaskForm /></div>;
}

export function TaskDetailsPage() {
  const params = useParams<{ taskId: string }>();
  const api = useAuthenticatedApi();
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelCategory,setCancelCategory]=useState("OTHER");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void api<Task>(`/api/v1/poster/tasks/${params.taskId}`).then((value) => { if (active) setTask(value); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Task could not be loaded."); });
    return () => { active = false; };
  }, [api, params.taskId]);
  async function performAction(action: "publish" | "cancel") {
    if (!task) return;
    setBusy(true); setError("");
    try { setTask(await api<Task>(`/api/v1/poster/tasks/${task.taskId}/${action}`, { method: "POST", ...(action === "cancel" && !canEdit ? { body: JSON.stringify({ reason: cancelReason.trim(), category: cancelCategory }) } : {}) })); setCancelOpen(false); setCancelReason(""); router.refresh(); }
    catch (cause) { setError(cause instanceof ApiRequestError ? cause.message : cause instanceof Error ? cause.message : "The task could not be updated."); }
    finally { setBusy(false); }
  }
  if (error && !task) return <div className="form-alert" role="alert">{error}</div>;
  if (!task) return <LoadingState label="Loading task details" />;
  const canEdit = task.status === "DRAFT";
  const canCancel = ["DRAFT", "PUBLISHED", "ACCEPTED", "STARTED", "ONGOING"].includes(task.status);
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK DETAILS" title={task.title} description="Review the current task information and status." action={<TaskStatusBadge status={task.status} />} />
    {error ? <div className="form-alert" role="alert">{error} {error.includes("verify your NIC") ? <Link href="/dashboard/profile">Verify your NIC in Profile</Link> : null}</div> : null}
    <section className="form-section"><div className="form-section-heading"><h2>Task information</h2></div><dl className="profile-details"><div><dt>Amount</dt><dd>{formatLkr(task.amountLkr)}</dd></div><div><dt>Date and time · Sri Lanka</dt><dd>{formatSriLankaDate(task.taskDateTime)}</dd></div><div className="profile-detail-full"><dt>Description</dt><dd>{task.description}</dd></div><div className="profile-detail-full"><dt>Required skills</dt><dd><span className="skill-list">{task.requiredSkills.map((skill) => <Badge key={skill}>{skill}</Badge>)}</span></dd></div><div className="profile-detail-full"><dt>Location</dt><dd>{task.locationAddress}<small className="coordinate-line">{task.latitude}, {task.longitude}</small></dd></div></dl></section>
    <div className="form-actions task-detail-actions"><ButtonLink href={`/dashboard/tasks/${task.taskId}/applications`} variant="secondary">View applications</ButtonLink>{task.status === "ACCEPTED" || task.status === "STARTED" || task.status === "COMPLETED" ? <ButtonLink href={`/dashboard/tasks/${task.taskId}/start`}>View start code &amp; status</ButtonLink> : null}{canEdit ? <ButtonLink href={`/dashboard/tasks/${task.taskId}/edit`} variant="secondary">Edit draft</ButtonLink> : null}{canEdit ? <Button disabled={busy} onClick={() => void performAction("publish")}>Publish task</Button> : null}{canCancel ? <Button variant="secondary" disabled={busy} onClick={() => setCancelOpen(true)}>Cancel task</Button> : null}<ButtonLink href="/dashboard/tasks" variant="secondary">Back to tasks</ButtonLink></div>
    {task.status === "CANCELLED" && <RepublishTask task={task} />}
    {["CANCELLED","COMPLETED","ACCEPTED","STARTED"].includes(task.status) && <CommitmentPanel taskId={task.taskId}/>}
    <PaymentDisputePanel taskId={task.taskId} />
    <Dialog open={cancelOpen} title="Cancel this task?" onClose={() => setCancelOpen(false)}><p>{canEdit || task.status === "PUBLISHED" ? "This task will no longer be available to students." : "The Student will be notified of your reason. Any active safety sharing will stop, and a started task will be flagged for review."} You can’t undo this action.</p>{!["DRAFT", "PUBLISHED"].includes(task.status) && <label className="form-field"><span>Cancellation category</span><select className="ui-input" value={cancelCategory} onChange={e=>setCancelCategory(e.target.value)}>{["PERSONAL","EMERGENCY","TRANSPORTATION","PARTICIPANT_UNAVAILABLE","REQUIREMENTS_CHANGED","SAFETY","MUTUAL","OTHER"].map(c=><option key={c} value={c}>{c.replaceAll("_"," ")}</option>)}</select><span>Additional explanation</span><textarea className="ui-input" required maxLength={1000} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} rows={3} /></label>}<div className="form-actions"><Button variant="secondary" onClick={() => setCancelOpen(false)}>Keep task</Button><Button className="button-danger" disabled={busy || (!["DRAFT", "PUBLISHED"].includes(task.status) && !cancelReason.trim())} onClick={() => void performAction("cancel")}>Cancel task</Button></div></Dialog>
  </div>;
}

export function EditTaskPage() {
  const params = useParams<{ taskId: string }>();
  const api = useAuthenticatedApi();
  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void api<Task>(`/api/v1/poster/tasks/${params.taskId}`).then((value) => { if (active) setTask(value); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Task could not be loaded."); });
    return () => { active = false; };
  }, [api, params.taskId]);
  if (error) return <div className="form-alert" role="alert">{error}</div>;
  if (!task) return <LoadingState label="Loading task" />;
  if (task.status !== "DRAFT") return <div className="form-alert" role="status">Only a draft can be edited. <Link href={`/dashboard/tasks/${task.taskId}`}>Return to task</Link></div>;
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK MANAGEMENT" title="Edit draft" description="Update the details before publishing." /><TaskForm initial={task} taskId={task.taskId} /></div>;
}

export function ApplicationsPage({ taskId }: { taskId?: string }) {
  const api = useAuthenticatedApi();
  const [result, setResult] = useState<PageResponse<TaskApplication> | null>(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [selectedAction, setSelectedAction] = useState<{ application: TaskApplication; action: "accept" | "reject" } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingOnly, setPendingOnly] = useState(true);
  useEffect(()=>{if(window.location.hash.startsWith("#application-"))void Promise.resolve().then(()=>setPendingOnly(false));},[]);
  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") setAttempt((value) => value + 1); }, 30000);
    const endpoint = taskId ? `/api/v1/poster/tasks/${taskId}/applications` : "/api/v1/poster/applications";
    void api<PageResponse<TaskApplication>>(`${endpoint}?page=${page}&size=10&pendingOnly=${pendingOnly}`).then((value) => { if (active) { setResult(value); setError(""); } }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Applications could not be loaded."); });
    return () => { active = false; window.clearInterval(timer); };
  }, [api, page, taskId, attempt, pendingOnly]);
  async function changeApplication() {
    if (!selectedAction) return;
    setBusyId(selectedAction.application.applicationId); setNotice(""); setError("");
    try {
      await api<TaskApplication>(`/api/v1/poster/applications/${selectedAction.application.applicationId}/${selectedAction.action}`, { method: "POST" });
      setNotice(selectedAction.action === "accept" ? "Student selected. Other pending applications have been closed." : "Application rejected.");
      setSelectedAction(null); setAttempt((value) => value + 1);
    } catch (cause) { setError(cause instanceof ApiRequestError ? cause.message : cause instanceof Error ? cause.message : "The application could not be updated."); }
    finally { setBusyId(""); }
  }
  const scores=useStudents(result?.content.map(a=>a.studentId)??[]);
  if (!result && !error) return <LoadingState label="Loading applications" />;
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK MANAGEMENT" title={taskId ? "Task applications" : "Applications"} description="Review the applicant’s name and university details before deciding." />
    <div className="form-actions"><Button type="button" variant={pendingOnly ? undefined : "secondary"} onClick={() => { setPendingOnly(true); setPage(0); }}>New / Pending {pendingOnly && result ? `(${result.totalElements})` : ""}</Button><Button type="button" variant={pendingOnly ? "secondary" : undefined} onClick={() => { setPendingOnly(false); setPage(0); }}>Accepted / Processed {!pendingOnly && result ? `(${result.totalElements})` : ""}</Button></div>
    {error ? <div className="form-alert" role="alert">{error} <button type="button" className="text-button" onClick={() => { setError(""); setAttempt((v) => v + 1); }}>Try again</button></div> : null}
    {notice ? <div className="form-success" role="status">{notice}</div> : null}
    {result?.content.length ? <><div className="application-list">{result.content.map((application) => <article id={`application-${application.applicationId}`} className="application-row" key={application.applicationId}><div><Link href={`/dashboard/tasks/${application.taskId}`}><strong>{application.taskTitle}</strong></Link><span>{application.studentName} · {application.university} · {application.faculty}</span><Reliability value={scores[application.studentId]}/><SaveStudentButton studentId={application.studentId} /><span>Submitted {formatSriLankaDate(application.submittedAt)}</span></div><div className="application-row-actions"><Badge className={`status-${application.status.toLowerCase()}`}>{application.status.charAt(0) + application.status.slice(1).toLowerCase()}</Badge>{application.status === "PENDING" ? <><Button variant="secondary" disabled={Boolean(busyId)} onClick={() => setSelectedAction({ application, action: "reject" })}>Reject</Button><Button disabled={Boolean(busyId)} onClick={() => setSelectedAction({ application, action: "accept" })}>Select student</Button></> : null}</div></article>)}</div><div className="pagination-bar"><span>{result.totalElements} application{result.totalElements === 1 ? "" : "s"}</span><div><Button variant="secondary" disabled={page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Button><span>Page {result.page + 1} of {Math.max(1, result.totalPages)}</span><Button variant="secondary" disabled={page + 1 >= result.totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div></> : !error ? <EmptyState icon={<ArrowDown size={20} />} title={pendingOnly ? "No new applications" : "No processed applications"} description={pendingOnly ? "Pending applications will appear here as students apply." : "Accepted, rejected and withdrawn applications will appear here."} /> : null}
    <Dialog open={selectedAction !== null} title={selectedAction?.action === "accept" ? "Select this student?" : "Reject this application?"} onClose={() => setSelectedAction(null)}>{selectedAction && <Reliability value={scores[selectedAction.application.studentId]} expanded/>}<p>{selectedAction?.action === "accept" ? "This selects the student and closes the task to new applications. Other pending applications will be rejected." : "This application will be marked as rejected. This action cannot be undone."}</p><div className="form-actions"><Button variant="secondary" disabled={Boolean(busyId)} onClick={() => setSelectedAction(null)}>Go back</Button><Button className={selectedAction?.action === "reject" ? "button-danger" : ""} disabled={Boolean(busyId)} onClick={() => void changeApplication()}>{busyId ? "Saving…" : selectedAction?.action === "accept" ? "Select student" : "Reject application"}</Button></div></Dialog>
  </div>;
}

export function TaskApplicationsPage() {
  const params = useParams<{ taskId: string }>();
  return <ApplicationsPage taskId={params.taskId} />;
}

export function TaskStartPage() {
  const params = useParams<{ taskId: string }>();
  const api = useAuthenticatedApi();
  const [task, setTask] = useState<Task | null>(null);
  const [execution, setExecution] = useState<PosterExecution | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const loadTask = () => api<Task>(`/api/v1/poster/tasks/${params.taskId}`).then((value) => { if (active) setTask(value); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Task could not be loaded."); });
    const loadExecution = () => api<PosterExecution>(`/api/v1/poster/tasks/${params.taskId}/execution`).then((value) => { if (active) { setExecution(value); setError(""); } }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Execution status could not be loaded."); });
    void loadTask(); void loadExecution();
    const timer = window.setInterval(() => { void loadExecution(); }, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [api, params.taskId, attempt]);
  const scores = useStudents(execution ? [execution.studentId] : []);
  if (!task && !error) return <LoadingState label="Loading task start status" />;
  if (!task) return <div className="dashboard-content-stack"><div className="form-alert" role="alert">{error}</div><Button variant="secondary" onClick={() => { setError(""); setAttempt((v) => v + 1); }}>Try again</Button></div>;
  const refresh = () => { setError(""); setAttempt((v) => v + 1); };
  const pinExpiry = execution?.pinExpiresAt ? formatSriLankaDate(execution.pinExpiresAt) : "";
  return <div className="dashboard-content-stack"><PageHeader eyebrow="TASK EXECUTION" title="Task start and status" description={task.title} action={<TaskStatusBadge status={task.status} />} />
    {error ? <div className="form-alert" role="alert">{error} <button type="button" className="text-button" onClick={refresh}>Retry</button></div> : null}
    <section className="form-section"><div className="form-section-heading"><h2>Task information</h2><p>{formatSriLankaDate(task.taskDateTime)} · {task.locationAddress}</p></div><p>{task.description}</p></section>
    {!execution ? <LoadingState label="Loading selected student and verification status" /> : <>
      {execution.verificationStatus === "PIN_PENDING" && execution.verificationPin ? <div className="student-ready-banner" role="status"><div><strong>Student ready to start</strong><p>The selected student requested a start code. Share it in person to begin the task.</p></div><ButtonLink href="#student-start-code">View start code</ButtonLink></div> : null}
      <section className="form-section"><div className="form-section-heading"><h2>Selected student</h2><p>Applicant details provided for task coordination.</p></div><dl className="profile-details"><div><dt>Name</dt><dd>{execution.studentName} <Reliability value={scores[execution.studentId]} expanded/> <SaveStudentButton studentId={execution.studentId} /></dd></div><div><dt>University</dt><dd>{execution.university}</dd></div><div><dt>Faculty</dt><dd>{execution.faculty}</dd></div><div><dt>Verification status</dt><dd>{execution.verificationStatus.replaceAll("_", " ")}</dd></div></dl>
        {execution.verificationPin ? <div id="student-start-code" className="verification-pin-panel"><span>Share this code with the selected student</span><strong aria-label={`Verification code ${execution.verificationPin.split("").join(" ")}`}>{execution.verificationPin.split("").join(" ")}</strong><small>Expires {pinExpiry}</small></div> : execution.verificationStatus === "NOT_REQUESTED" ? <p className="dashboard-inline-note">The student has not requested a start code yet. This page refreshes automatically.</p> : execution.verificationStatus === "EXPIRED" ? <p className="dashboard-inline-note">The code expired or reached its attempt limit. The student can request another code after the five-minute security window.</p> : <p className="dashboard-inline-note">The student verified the code at {execution.startedAt ? formatSriLankaDate(execution.startedAt) : "the task start"}.</p>}
      </section>
      <section className="form-section"><div className="form-section-heading"><h2>Arrival and completion</h2><p>Location checks are recorded but do not block a verified task start.</p></div><dl className="profile-details"><div><dt>Location check</dt><dd>{execution.locationCheckedAt ? `${execution.locationResult?.replaceAll("_", " ")} · ${execution.locationVerified ? "Verified" : "Not verified"}` : "Not submitted"}</dd></div><div><dt>Task started</dt><dd>{execution.startedAt ? formatSriLankaDate(execution.startedAt) : "Not started"}</dd></div><div><dt>Task completed</dt><dd>{execution.completedAt ? formatSriLankaDate(execution.completedAt) : "Not completed"}</dd></div><div><dt>Student-reported payment</dt><dd>{execution.paymentReceived === true ? "Received" : execution.paymentReceived === false ? "Not received · unresolved" : "Not reported"}</dd></div></dl></section>
    </>}
    <div className="form-actions task-detail-actions"><Button variant="secondary" onClick={refresh}>Refresh status</Button><ButtonLink href={`/dashboard/tasks/${task.taskId}`} variant="secondary">Back to task</ButtonLink></div>
  </div>;
}
