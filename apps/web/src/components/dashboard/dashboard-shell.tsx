"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { BriefcaseBusiness, ChevronRight, Grid2X2, FileText, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import { DashboardNotifications } from "@/components/dashboard/dashboard-notifications";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/tasks", label: "Posted Tasks", icon: BriefcaseBusiness },
  { href: "/dashboard/applications", label: "Applications", icon: FileText },
  { href: "/dashboard/student-categories", label: "Student Categories", icon: Grid2X2 },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

const routeLabels: Record<string, string> = {
  dashboard: "Dashboard", tasks: "Posted Tasks", new: "Create Task", applications: "Applications", "student-categories": "Student Categories", profile: "Profile", onboarding: "Complete Profile", edit: "Edit Task",
};
const sidebarKey = "uniwork-poster-sidebar-collapsed";
function subscribeSidebar(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("uniwork-sidebar-change", listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener("uniwork-sidebar-change", listener); };
}
const sidebarSnapshot = () => window.localStorage.getItem(sidebarKey) === "true";

export function DashboardShell({ children, displayName }: { children: React.ReactNode; displayName: string }) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarSnapshot, () => false);
  const [mobileState, setMobileState] = useState({ pathname, open: false });
  const mobileOpen = mobileState.pathname === pathname && mobileState.open;
  const [cancellationCount, setCancellationCount] = useState(0);
  const lastSegment = pathname.split("/").filter(Boolean).at(-1) ?? "dashboard";
  const pageLabel = routeLabels[lastSegment] ?? (lastSegment === "dashboard" ? "Dashboard" : "Task Details");

  useEffect(() => {
    if (!mobileOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileState({ pathname, open: false }); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobileOpen, pathname]);

  function toggleSidebar() {
    window.localStorage.setItem(sidebarKey, String(!collapsed));
    window.dispatchEvent(new Event("uniwork-sidebar-change"));
  }

  return (
    <div className={`dashboard-root${collapsed ? " dashboard-collapsed" : ""}`}>
      <header className="dashboard-topbar">
        <div className="dashboard-top-left">
          <button type="button" className="dashboard-mobile-menu" aria-label={mobileOpen ? "Close dashboard navigation" : "Open dashboard navigation"} aria-controls="dashboard-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileState({ pathname, open: !mobileOpen })}>{mobileOpen ? <X size={19} /> : <Menu size={19} />}</button>
          <Link href="/#top" className="brand-lockup"><BrandSymbol className="brand-mark" /><span>UniWorkSL</span></Link>
          <div className="dashboard-breadcrumb"><span>Task Poster</span><ChevronRight size={15} aria-hidden="true" /><strong>{pageLabel}</strong></div>
        </div>
        <div className="dashboard-top-right"><DashboardNotifications onCancellationCountChange={setCancellationCount} /><ThemeToggle /><span className="dashboard-user-name">{displayName}</span><UserButton /></div>
      </header>
      {mobileOpen && <button type="button" className="dashboard-mobile-overlay" aria-label="Close dashboard navigation" onClick={() => setMobileState({ pathname, open: false })} />}
      <div className="dashboard-body">
        <aside id="dashboard-sidebar" className="dashboard-sidebar" aria-label="Dashboard sidebar" data-open={mobileOpen} data-collapsed={collapsed}>
          <span className="dashboard-sidebar-label">WORKSPACE</span>
          <nav aria-label="Dashboard navigation">
            {navigation.map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return <Link key={href} className={`dashboard-nav-link${active ? " active" : ""}`} href={href} aria-label={label === "Applications" && cancellationCount > 0 ? `${label}, ${cancellationCount} unread cancellations` : label} title={collapsed ? label : undefined} aria-current={active ? "page" : undefined} onClick={() => setMobileState({ pathname, open: false })}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span className="dashboard-nav-text">{label}</span>{label === "Applications" && cancellationCount > 0 && <span className="cancellation-nav-count" aria-hidden="true">{cancellationCount}</span>}</Link>;
            })}
          </nav>
          <div className="dashboard-sidebar-foot"><span>UniWork Sri Lanka · V1</span><button type="button" className="dashboard-collapse-control" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}<span>{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span></button></div>
        </aside>
        <main id="main-content" className="dashboard-main">{children}</main>
      </div>
    </div>
  );
}
