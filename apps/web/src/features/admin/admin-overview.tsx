import Link from "next/link";
import { Activity, ArrowRight, BriefcaseBusiness, FileWarning, MapPin, ShieldAlert, Users } from "lucide-react";

export type Overview = { ongoingTasks: number; activeSafeTaskSessions: number; flaggedPosters: number; openPaymentDisputes: number; unresolvedSafetyReports: number; casesRequiringReview: number; startedTasks: number; otherOngoingTasks: number; resolvedDisputes: number };

const metrics = [
  { key: "ongoingTasks", label: "Ongoing tasks", hint: "Work underway", href: "/admin/tasks", icon: BriefcaseBusiness, tone: "blue" },
  { key: "activeSafeTaskSessions", label: "SafeTask sessions", hint: "Active sharing", href: "/admin/tasks", icon: MapPin, tone: "green" },
  { key: "flaggedPosters", label: "Flagged posters", hint: "Accounts to monitor", href: "/admin/watchlist", icon: Users, tone: "amber" },
  { key: "openPaymentDisputes", label: "Payment disputes", hint: "Open or in review", href: "/admin/disputes", icon: FileWarning, tone: "coral" },
  { key: "unresolvedSafetyReports", label: "Safety reports", hint: "Unresolved reports", href: "/admin/cases", icon: ShieldAlert, tone: "red" },
  { key: "casesRequiringReview", label: "Cases to review", hint: "Action queue", href: "/admin/cases", icon: Activity, tone: "amber" },
] as const;

function Distribution({ label, count, total, tone }: { label: string; count: number; total: number; tone: string }) {
  const percentage = total ? Math.round(count / total * 100) : 0;
  return <div className="admin-distribution-row">
    <div className="admin-distribution-meta"><span>{label}</span><strong>{count.toLocaleString("en-LK")}</strong></div>
    <div className="admin-distribution-track" role="img" aria-label={`${label}: ${count} of ${total}`}><span className={`tone-${tone}`} style={{ width: `${percentage}%` }} /></div>
  </div>;
}

export function AdminOverview({ overview }: { overview: Overview }) {
  const attention = overview.casesRequiringReview;
  const paymentTotal = overview.openPaymentDisputes + overview.resolvedDisputes;
  return <>
    <section className="admin-priority" aria-label="Operations priority">
      <div><span className="admin-priority-kicker"><span className="admin-priority-dot" /> CURRENT PRIORITY</span><h2>{attention ? `${attention} cases requiring review` : "No cases require review right now"}</h2><p>Review active cases and keep a clear record of each decision.</p></div>
      <Link href="/admin/cases">Review investigations <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
    <section className="admin-overview-section" aria-labelledby="admin-metrics-title"><div className="admin-section-heading"><div><p>PLATFORM HEALTH</p><h2 id="admin-metrics-title">Operations at a glance</h2></div><span>Current platform totals</span></div>
      <div className="admin-metrics">{metrics.map(({ key, label, hint, href, icon: Icon, tone }) => <Link href={href} key={key} className={`admin-metric tone-${tone}`} aria-label={`${label}: ${overview[key]}. ${hint}`}><div className="admin-metric-top"><span className="admin-metric-icon"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /></span><ArrowRight size={16} aria-hidden="true" /></div><div><strong>{overview[key].toLocaleString("en-LK")}</strong><span className="admin-metric-label">{label}</span><small>{hint}</small></div></Link>)}</div>
    </section>
    <section className="admin-overview-section" aria-labelledby="admin-activity-title"><div className="admin-section-heading"><div><p>WORKLOAD DISTRIBUTION</p><h2 id="admin-activity-title">Activity and resolution</h2></div></div>
      <div className="admin-charts"><article><div className="admin-chart-head"><span className="tone-blue"><BriefcaseBusiness size={19} /></span><div><h3>Task activity</h3><p>Ongoing task status</p></div><Link href="/admin/tasks" aria-label="View active tasks"><ArrowRight size={17} /></Link></div><Distribution label="Started" count={overview.startedTasks} total={overview.ongoingTasks} tone="blue" /><Distribution label="Ongoing" count={overview.otherOngoingTasks} total={overview.ongoingTasks} tone="green" /></article>
      <article><div className="admin-chart-head"><span className="tone-coral"><FileWarning size={19} /></span><div><h3>Payment cases</h3><p>Current case distribution</p></div><Link href="/admin/disputes" aria-label="View payment disputes"><ArrowRight size={17} /></Link></div><Distribution label="Open or in review" count={overview.openPaymentDisputes} total={paymentTotal} tone="coral" /><Distribution label="Resolved" count={overview.resolvedDisputes} total={paymentTotal} tone="green" /></article></div>
    </section>
    <section className="admin-overview-section" aria-labelledby="admin-queues-title"><div className="admin-section-heading"><div><p>REVIEW QUEUES</p><h2 id="admin-queues-title">Go straight to a case</h2></div></div><div className="admin-queue-links"><Link href="/admin/watchlist"><Users size={18} /><span><strong>Safety watchlist</strong><small>{overview.flaggedPosters} flagged posters</small></span><ArrowRight size={16} /></Link><Link href="/admin/disputes"><FileWarning size={18} /><span><strong>Payment disputes</strong><small>{overview.openPaymentDisputes} open cases</small></span><ArrowRight size={16} /></Link><Link href="/admin/cases"><ShieldAlert size={18} /><span><strong>Investigations</strong><small>{overview.unresolvedSafetyReports} unresolved reports</small></span><ArrowRight size={16} /></Link></div></section>
  </>;
}
