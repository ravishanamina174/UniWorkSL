import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DashboardShell } from "./dashboard-shell";

const route = vi.hoisted(() => ({ pathname: "/dashboard/applications" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("@clerk/nextjs", () => ({ UserButton: () => <span>Account</span> }));
vi.mock("@/components/theme/theme-toggle", () => ({ ThemeToggle: () => <button type="button">Theme</button> }));
vi.mock("@/components/dashboard/dashboard-notifications", () => ({ DashboardNotifications: () => <button type="button">Notifications</button> }));

afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); window.localStorage.clear(); route.pathname = "/dashboard/applications"; });

describe("Task Poster navigation", () => {
  it("ignores brief passes, previews without saving, and lets users pin the sidebar", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<DashboardShell displayName="Poster">Content</DashboardShell>);
    const sidebar = screen.getByLabelText("Dashboard sidebar");
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    fireEvent.mouseEnter(sidebar);
    fireEvent.mouseLeave(sidebar);
    act(() => vi.advanceTimersByTime(200));
    expect(sidebar).toHaveAttribute("data-preview", "false");
    fireEvent.mouseEnter(sidebar);
    act(() => vi.advanceTimersByTime(200));
    expect(sidebar).toHaveAttribute("data-preview", "true");
    expect(localStorage.getItem("uniwork-poster-sidebar-collapsed")).toBe("true");
    fireEvent.mouseLeave(sidebar);
    expect(sidebar).toHaveAttribute("data-preview", "false");
    fireEvent.mouseEnter(sidebar);
    act(() => vi.advanceTimersByTime(200));
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    fireEvent.mouseLeave(sidebar);
    expect(sidebar).toHaveAttribute("data-collapsed", "false");
  });
  it("keeps all destinations in the sidebar and marks the current route", () => {
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    const desktop = screen.getByRole("navigation", { name: "Dashboard navigation" });
    for (const label of ["Dashboard", "Posted Tasks", "Applications", "Student Categories", "Profile"]) {
      expect(within(desktop).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(within(desktop).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
    const mobile = screen.getByRole("navigation", { name: "Mobile dashboard navigation" });
    expect(within(mobile).getByRole("link", { name: "Applications" })).toHaveAttribute("aria-current", "page");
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
    expect(within(screen.getByRole("navigation", { name: "Dashboard navigation" })).getByRole("link", { name: "Posted Tasks" })).toHaveAttribute("title", "Posted Tasks");
    expect(window.localStorage.getItem("uniwork-poster-sidebar-collapsed")).toBe("true");
    unmount();
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("keeps every route in the horizontal mobile navigation", () => {
    render(<DashboardShell displayName="Poster"><p>Page content</p></DashboardShell>);
    const mobile = screen.getByRole("navigation", { name: "Mobile dashboard navigation" });
    for (const label of ["Dashboard", "Posted Tasks", "Applications", "Student Categories", "Profile"]) {
      expect(within(mobile).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Open dashboard navigation" })).not.toBeInTheDocument();
  });
});
