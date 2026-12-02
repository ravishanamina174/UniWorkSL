import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DashboardShell } from "./dashboard-shell";

const route = vi.hoisted(() => ({ pathname: "/dashboard/applications" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("@clerk/nextjs", () => ({ UserButton: () => <span>Account</span> }));
vi.mock("@/components/theme/theme-toggle", () => ({ ThemeToggle: () => <button type="button">Theme</button> }));
vi.mock("@/components/dashboard/dashboard-notifications", () => ({ DashboardNotifications: () => <button type="button">Notifications</button> }));

afterEach(() => { cleanup(); window.localStorage.clear(); route.pathname = "/dashboard/applications"; });

describe("Task Poster navigation", () => {
  it("keeps all destinations in the sidebar and marks the current route", () => {
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    const desktop = screen.getByRole("navigation", { name: "Dashboard navigation" });
    for (const label of ["Dashboard", "Posted Tasks", "Applications", "Student Categories", "Profile"]) {
      expect(within(desktop).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(within(desktop).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Open dashboard navigation" })).toHaveAttribute("aria-expanded", "false");
  });

  it("marks nested task routes as Posted Tasks", () => {
    route.pathname = "/dashboard/tasks/example/start";
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    expect(within(screen.getByRole("navigation", { name: "Dashboard navigation" })).getByRole("link", { name: "Posted Tasks" })).toHaveAttribute("aria-current", "page");
  });

  it("collapses to labelled icons and restores the saved preference", () => {
    const { unmount } = render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Posted Tasks" })).toHaveAttribute("title", "Posted Tasks");
    expect(window.localStorage.getItem("uniwork-poster-sidebar-collapsed")).toBe("true");
    unmount();
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("opens the mobile drawer and closes it with Escape", () => {
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    fireEvent.click(screen.getByRole("button", { name: "Open dashboard navigation" }));
    expect(screen.getByRole("button", { name: "Close dashboard navigation", expanded: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Dashboard sidebar")).toHaveAttribute("data-open", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByLabelText("Dashboard sidebar")).toHaveAttribute("data-open", "false");
  });
});
