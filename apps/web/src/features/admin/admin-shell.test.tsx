import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AdminShell } from "./admin-shell";

const route = vi.hoisted(() => ({ pathname: "/admin/tasks" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("@clerk/nextjs", () => ({ UserButton: () => <span>Account</span> }));
vi.mock("@/components/theme/theme-toggle", () => ({ ThemeToggle: () => <button type="button">Theme</button> }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  route.pathname = "/admin/tasks";
});

describe("Admin workspace navigation", () => {
  it("ignores brief crossings, previews on hover and keeps manual expansion after leaving", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<AdminShell name="Admin"><p>Page content</p></AdminShell>);
    const sidebar = screen.getByRole("complementary");
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    fireEvent.mouseEnter(sidebar);
    fireEvent.mouseLeave(sidebar);
    act(() => { vi.advanceTimersByTime(200); });
    expect(sidebar).toHaveAttribute("data-preview", "false");
    fireEvent.mouseEnter(sidebar);
    act(() => { vi.advanceTimersByTime(200); });
    expect(sidebar).toHaveAttribute("data-preview", "true");
    fireEvent.mouseLeave(sidebar);
    expect(sidebar).toHaveAttribute("data-preview", "false");
    expect(localStorage.getItem("uniwork-admin-sidebar-collapsed")).toBe("true");
    fireEvent.mouseEnter(sidebar);
    act(() => { vi.advanceTimersByTime(200); });
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    fireEvent.mouseLeave(sidebar);
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
    expect(localStorage.getItem("uniwork-admin-sidebar-collapsed")).toBe("false");
  });

  it("keeps every Admin destination in the sidebar and mobile navigation", () => {
    render(<AdminShell name="Admin"><p>Page content</p></AdminShell>);
    const desktop = screen.getByRole("navigation", { name: "Safety administration" });
    const mobile = screen.getByRole("navigation", { name: "Mobile safety administration" });
    for (const label of ["Overview", "Active Tasks", "Safety Watchlist", "Payment Disputes", "Investigations", "Identity Reviews", "Audit Logs"]) {
      expect(within(desktop).getByRole("link", { name: label })).toBeInTheDocument();
      expect(within(mobile).getByRole("link", { name: label })).toBeInTheDocument();
    }
    expect(within(desktop).getByRole("link", { name: "Active Tasks" })).toHaveAttribute("aria-current", "page");
    expect(within(mobile).getByRole("link", { name: "Active Tasks" })).toHaveAttribute("aria-current", "page");
  });

  it("collapses to labelled icons and restores the saved preference", () => {
    const { unmount } = render(<AdminShell name="Admin"><p>Page content</p></AdminShell>);
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Safety administration" })).getByRole("link", { name: "Active Tasks" })).toHaveAttribute("title", "Active Tasks");
    expect(window.localStorage.getItem("uniwork-admin-sidebar-collapsed")).toBe("true");
    unmount();
    render(<AdminShell name="Admin"><p>Page content</p></AdminShell>);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });
});
