import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DashboardHomePage } from "./dashboard-pages";

const request = vi.hoisted(() => vi.fn());
vi.mock("./use-api", () => ({ useAuthenticatedApi: () => request }));

afterEach(() => { cleanup(); request.mockReset(); });

describe("Task Poster dashboard overview", () => {
  it("keeps all task counts and primary destinations in the upgraded layout", async () => {
    request.mockResolvedValue({ totalPosted: 8, published: 1, accepted: 2, ongoing: 3, completed: 2, pendingApplications: 4 });
    render(<DashboardHomePage />);
    expect(await screen.findByText("Your workspace at a glance", { exact: false })).toBeInTheDocument();
    for (const label of ["Total posted", "Published", "Accepted", "Ongoing", "Completed", "Pending applications"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /Create task/ })).toHaveAttribute("href", "/dashboard/tasks/new");
    expect(screen.getByRole("link", { name: /View posted tasks/ })).toHaveAttribute("href", "/dashboard/tasks");
    expect(screen.getByRole("link", { name: /Review applications/ })).toHaveAttribute("href", "/dashboard/applications");
    expect(screen.getByRole("link", { name: /Explore student categories/ })).toHaveAttribute("href", "/dashboard/student-categories");
  });
});
