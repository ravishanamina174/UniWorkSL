"use client";
/* eslint-disable @next/next/no-img-element -- Private authenticated blob URLs cannot use the image optimizer. */

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PageResponse } from "@uniwork/api-contracts";
import { getApiBaseUrl } from "@/lib/env";
import { useAuthenticatedApi } from "@/features/dashboard/use-api";

type Review = { reviewId: string; userId: string; name: string; userType: string; maskedNic: string; status: string; verificationStatus: string; submittedAt: string; expiresAt: string; decidedAt: string | null; decisionReason: string | null; method: string | null };
const format = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/^./, (first) => first.toUpperCase());

export function IdentityReviewsPage() {
  const api = useAuthenticatedApi();
  const { getToken } = useAuth();
  const [rows, setRows] = useState<PageResponse<Review> | null>(null);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selected, setSelected] = useState<Review | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [comparisonNic, setComparisonNic] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const closeReview = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!selected) return;
    closeReview.current?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setSelected(null); setComparisonNic(null); } };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [selected]);
  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), size: "20", status });
    if (appliedSearch) params.set("search", appliedSearch);
    try { setRows(await api<PageResponse<Review>>(`/api/v1/admin/identity-reviews?${params}`)); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Reviews could not be loaded."); }
  }, [api, page, status, appliedSearch]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load, refresh]);
  useEffect(() => {
    if (!selected || selected.status !== "PENDING") return;
    let active = true; let url: string | null = null;
    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Sign in again to view this document.");
        const response = await fetch(`${getApiBaseUrl()}/api/v1/admin/identity-reviews/${selected.reviewId}/image`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (!response.ok) throw new Error("The private document could not be loaded.");
        const blob = await response.blob();
        if (!active) return;
        url = URL.createObjectURL(blob); setImage(url);
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : "The document could not be loaded."); }
    })();
    return () => { active = false; if (url) URL.revokeObjectURL(url); setImage(null); };
  }, [selected, getToken]);
  async function revealNic() {
    if (!selected) return;
    try { const result = await api<{ profileNic: string }>(`/api/v1/admin/identity-reviews/${selected.reviewId}/comparison`); setComparisonNic(result.profileNic); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The profile NIC could not be loaded."); }
  }
  async function decide(approve: boolean) {
    if (!selected || !reason.trim()) { setError("Enter a decision reason."); return; }
    if (!window.confirm(`${approve ? "Approve this NIC match" : "Reject this submission"}? This decision is recorded in the audit log.`)) return;
    setBusy(true); setError("");
    try {
      await api(`/api/v1/admin/identity-reviews/${selected.reviewId}/${approve ? "approve" : "reject"}`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
      setSelected(null); setReason(""); setRefresh((value) => value + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The decision could not be saved."); }
    finally { setBusy(false); }
  }
  return <div className="admin-page admin-identity-page"><header className="admin-heading"><p>IDENTITY ASSURANCE</p><h1>Identity reviews</h1><span>Verify submitted NIC documents and record a reason for every decision.</span></header>
    {error ? <div className="admin-error" role="alert">{error} <button className="identity-review-secondary-button" onClick={() => void load()}>Retry</button></div> : null}
    <div className="admin-priority admin-identity-priority"><div><span className="admin-priority-kicker"><span className="admin-priority-dot" /> DOCUMENT QUEUE</span><h2>{status === "PENDING" ? `${rows?.totalElements ?? "—"} submissions awaiting review` : `${rows?.totalElements ?? "—"} ${format(status).toLowerCase()} reviews`}</h2><p>Private documents are loaded only when a pending case is opened.</p></div></div>
    <form className="admin-filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setAppliedSearch(search.trim()); }}><div className="admin-filter-heading"><strong>Find a review</strong><span>Search by name and status</span></div><label><input aria-label="Search reviews by name" placeholder="Search by name" value={search} onChange={(event) => setSearch(event.target.value)} /></label><select aria-label="Review status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>{["PENDING", "APPROVED", "REJECTED", "EXPIRED"].map((value) => <option key={value} value={value}>{format(value)}</option>)}</select><button type="submit">Search</button></form>
    <section className="admin-records"><div className="admin-records-head"><div><p className="admin-section-kicker">PRIVATE DOCUMENT REGISTER</p><h2>Submitted reviews</h2></div><span>{rows ? `${rows.totalElements} reviews` : "Loading…"}</span></div>
      {!rows && !error ? <div className="admin-loading" role="status">Loading identity reviews…</div> : rows?.content.length ? <div className="admin-table-scroll"><table className="admin-table admin-identity-table"><thead><tr><th scope="col">Person</th><th scope="col">Submitted</th><th scope="col">Verification</th><th scope="col">Decision</th><th scope="col">Action</th></tr></thead><tbody>{rows.content.map((review) => <tr key={review.reviewId}><td data-label="Person"><strong>{review.name}</strong><small>{format(review.userType)} · {review.maskedNic}</small></td><td data-label="Submitted">{new Date(review.submittedAt).toLocaleDateString("en-LK")}</td><td data-label="Verification">{format(review.verificationStatus)}</td><td data-label="Decision"><span className={`admin-status ${review.status === "APPROVED" ? "resolved" : review.status === "PENDING" ? "pending" : "muted"}`}>{format(review.status)}</span></td><td data-label="Action"><button className="admin-row-action" aria-label={`Review ${review.name}'s document`} onClick={() => { setSelected(review); setComparisonNic(null); setReason(""); setError(""); }}>Review document →</button></td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No reviews found</strong><p>New requests will appear here.</p></div>}
      {rows && rows.totalPages > 1 ? <div className="admin-pagination"><span>{rows.totalElements} total · Page {page + 1} of {rows.totalPages}</span><div><button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page + 1 >= rows.totalPages} onClick={() => setPage(page + 1)}>Next</button></div></div> : null}
    </section>
    {selected ? <div className="admin-detail-backdrop identity-backdrop" onClick={(event) => { if (event.target === event.currentTarget) { setSelected(null); setComparisonNic(null); } }}><section className="identity-review-detail" role="dialog" aria-modal="true" aria-label="Identity review details"><header className="identity-detail-head"><div><p className="admin-detail-eyebrow">DOCUMENT REVIEW</p><h2>{selected.name}</h2><span>{format(selected.userType)} · Submitted {new Date(selected.submittedAt).toLocaleString("en-LK")}</span></div><button ref={closeReview} className="identity-review-close" onClick={() => { setSelected(null); setComparisonNic(null); }} aria-label="Close review">✕</button></header><div className="identity-detail-body"><div className="identity-document"><div className="identity-panel-heading"><h3>Submitted document</h3><span>Private document</span></div>{selected.status === "PENDING" ? image ? <img src={image} alt="Private NIC document submitted for this review" className="identity-review-image" /> : <p role="status">Loading private image…</p> : <p>The private document is available only while a review is pending.</p>}</div><aside className="identity-decision-panel"><div className="identity-panel-heading"><h3>Review details</h3><span className={`admin-status ${selected.status === "APPROVED" ? "resolved" : selected.status === "PENDING" ? "pending" : "muted"}`}>{format(selected.status)}</span></div><dl className="identity-facts"><div><dt>Profile NIC</dt><dd>{selected.maskedNic}</dd></div><div><dt>Verification</dt><dd>{format(selected.verificationStatus)}</dd></div><div><dt>Expires</dt><dd>{new Date(selected.expiresAt).toLocaleString("en-LK")}</dd></div></dl>{selected.status === "PENDING" ? <><button className="identity-review-secondary-button" onClick={() => void revealNic()}>{comparisonNic ? "Refresh profile NIC" : "View profile NIC"}</button>{comparisonNic ? <p className="identity-sensitive">Profile NIC: <strong>{comparisonNic}</strong></p> : null}<label className="form-field"><span>Decision reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} rows={4} /></label><div className="identity-review-actions"><button className="identity-review-reject" disabled={busy || !image || !reason.trim()} onClick={() => void decide(false)}>Reject Submission</button><button className="identity-review-approve" disabled={busy || !image || !reason.trim()} onClick={() => void decide(true)}>Approve NIC Review</button></div></> : <p>Decision: {selected.decisionReason || format(selected.status)}</p>}</aside></div></section></div> : null}
  </div>;
}
