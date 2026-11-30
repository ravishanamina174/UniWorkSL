import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminPage } from "./admin-page";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/features/dashboard/use-api", () => ({ useAuthenticatedApi: () => request }));
vi.mock("./admin-map", () => ({ AdminTaskMap: () => <div>Agreed locations map</div> }));

const page = (content: unknown[]) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 });
const overview = { ongoingTasks: 3, activeSafeTaskSessions: 1, flaggedPosters: 2, openPaymentDisputes: 4, unresolvedSafetyReports: 1, casesRequiringReview: 5, startedTasks: 2, otherOngoingTasks: 1, resolvedDisputes: 6 };
afterEach(() => { cleanup(); request.mockReset(); });

describe("Admin workspace", () => {
  it("shows operational priorities and the linked review queues", async () => {
    request.mockResolvedValue(overview);
    render(<AdminPage section="dashboard" />);
    expect(await screen.findByText("5 cases requiring review")).toBeInTheDocument();
    expect(screen.getByText("Investigations").closest("a")).toHaveAttribute("href", "/admin/cases");
    expect(screen.getByText("Payment cases")).toBeInTheDocument();
  });

  it.each([
    ["tasks", { taskId: "task-1", title: "Move equipment", locationAddress: "Colombo", posterName: "Poster", studentName: "Student", startedAt: "2026-11-30T09:00:00Z", safeTaskStatus: "ACTIVE", status: "STARTED" }, "Move equipment"],
    ["watchlist", { posterUserId: "poster-1", posterName: "Poster One", status: "FLAGGED_FOR_REVIEW", flaggedAt: "2026-11-30T09:00:00Z", lastSignalAt: "2026-11-30T09:00:00Z", averageRating: 2, totalReviews: 3, oneStarReviews: 1, twoStarReviews: 1, seriousReports: 1 }, "Poster One"],
    ["disputes", { disputeId: "dispute-1", taskId: "task-1", taskTitle: "Paint a wall", studentName: "Student", posterName: "Poster", agreedAmountLkr: 2500, reason: "PAYMENT_NOT_RECEIVED", status: "OPEN", createdAt: "2026-11-30T09:00:00Z" }, "Paint a wall"],
    ["cases", { reportId: "report-1", taskId: "task-1", taskTitle: "Garden task", reporterName: "Student", posterName: "Poster", category: "OTHER", status: "OPEN", createdAt: "2026-11-30T09:00:00Z" }, "Garden task"],
    ["audit-logs", { auditId: "audit-1", action: "WARNING_RECORDED", adminClerkId: "admin-1", targetType: "POSTER", targetId: "poster-1", beforeState: null, afterState: "WARNED", reason: "Repeated signals", createdAt: "2026-11-30T09:00:00Z" }, "Warning recorded"],
  ] as const)("renders the %s register", async (section, record, expected) => {
    request.mockResolvedValue(page([record]));
    render(<AdminPage section={section} />);
    expect(await screen.findByRole("table")).toBeInTheDocument();
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("keeps the investigation decision behind a confirmation step", async () => {
    const report = { reportId: "report-1", taskId: "task-1", taskTitle: "Garden task", reporterName: "Student", posterName: "Poster", category: "OTHER", status: "OPEN", createdAt: "2026-11-30T09:00:00Z", description: "Concern" };
    request.mockImplementation(async (path: string) => path.endsWith("/report-1") ? { item: report, notes: [] } : path.includes("/decisions/") ? {} : page([report]));
    render(<AdminPage section="cases" />);
    fireEvent.click(await screen.findByRole("button", { name: /Investigate/ }));
    await screen.findByRole("dialog", { name: "Case details" });
    fireEvent.change(screen.getByLabelText("New case status"), { target: { value: "UNDER_REVIEW" } });
    fireEvent.change(screen.getByLabelText("Decision reason"), { target: { value: "Reviewing report details" } });
    fireEvent.click(screen.getByRole("button", { name: "Record decision" }));
    expect(request).not.toHaveBeenCalledWith(expect.stringContaining("/decisions/"), expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Record action" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.stringContaining("/decisions/SAFETY_REPORT/report-1"), expect.objectContaining({ method: "POST" })));
  });
});
