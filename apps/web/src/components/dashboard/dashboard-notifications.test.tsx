import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DashboardNotifications } from "./dashboard-notifications";

const request = vi.hoisted(() => vi.fn());
vi.mock("@/features/dashboard/use-api", () => ({ useAuthenticatedApi: () => request }));

const cancellation = { notificationId: "cancel-1", type: "TASK_CANCELLATION", title: "Task cancelled", message: "The Student cancelled the task. Reason: unavailable", resourceType: "TASK", resourceId: "task-1", createdAt: "2026-12-02T17:00:00Z", readAt: null };
const application = { notificationId: "app-1", type: "TASK_APPLICATION", title: "New application", message: "A student applied.", resourceType: "APPLICATION", resourceId: "app-1", createdAt: "2026-12-02T16:00:00Z", readAt: "2026-12-02T16:10:00Z" };
afterEach(() => { cleanup(); request.mockReset(); });

describe("Task Poster notifications", () => {
  it("marks all read through the API, clears unread badges, and keeps history and critical acknowledgment", async () => {
    let read = false;
    const onCancellationCountChange = vi.fn();
    request.mockImplementation(async (path: string) => {
      if (path === "/api/v1/notifications/read-all") { read = true; return undefined; }
      if (path === "/api/v1/notifications") return [{ ...cancellation, readAt: read ? "2026-12-02T17:05:00Z" : null }, application];
      if (path === "/api/v1/notifications/critical") return [cancellation];
      if (path === "/api/v1/notifications/unread-count") return { count: read ? 0 : 1 };
      if (path.includes("type=TASK_CANCELLATION")) return { count: read ? 0 : 1 };
      return undefined;
    });
    render(<DashboardNotifications onCancellationCountChange={onCancellationCountChange} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Notifications, 1 unread" }));
    expect(screen.getByText("Task cancelled", { selector: ".notification-item strong" })).toBeInTheDocument();
    expect(screen.queryByText("New application")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument());
    expect(request).toHaveBeenCalledWith("/api/v1/notifications/read-all", { method: "POST" });
    expect(onCancellationCountChange).toHaveBeenLastCalledWith(0);
    expect(screen.getByText(/Read notifications are in History/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getByText("Task cancelled", { selector: ".notification-item strong" })).toBeInTheDocument();
    expect(screen.getByText("New application")).toBeInTheDocument();
    expect(screen.getByRole("alertdialog", { name: "Task cancellation" })).toBeInTheDocument();
  });
});
