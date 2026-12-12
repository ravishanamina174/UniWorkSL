"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { BriefcaseBusiness, CalendarDays, ChevronRight, Grid2X2, FileText, LayoutDashboard, PanelLeftClose, PanelLeftOpen, UserRound } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import { DashboardNotifications } from "@/components/dashboard/dashboard-notifications";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tone: "overview", exact: true },
  { href: "/dashboard/tasks", label: "Posted Tasks", icon: BriefcaseBusiness, tone: "tasks" },
  { href: "/dashboard/calendar", label: "Task Calendar", icon: CalendarDays, tone: "calendar" },
  { href: "/dashboard/applications", label: "Applications", icon: FileText, tone: "applications" },
  { href: "/dashboard/student-categories", label: "Student Categories", icon: Grid2X2, tone: "categories" },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound, tone: "profile" },
];

const routeLabels: Record<string, string> = {
  dashboard: "Dashboard", tasks: "Posted Tasks", calendar: "Task Calendar", new: "Create Task", applications: "Applications", "student-categories": "Student Categories", profile: "Profile", onboarding: "Complete Profile", edit: "Edit Task",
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
  const [preview, setPreview] = useState(false);
  const hoverTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  function endPreview() {
    window.clearTimeout(hoverTimer.current);
    setPreview(false);
  }
  const mobileNavRef = useRef<HTMLElement>(null);
  const [cancellationCount, setCancellationCount] = useState(0);
  const lastSegment = pathname.split("/").filter(Boolean).at(-1) ?? "dashboard";
  const pageLabel = routeLabels[lastSegment] ?? (lastSegment === "dashboard" ? "Dashboard" : "Task Details");

  useEffect(() => {
    const nav = mobileNavRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && active && nav.clientWidth > 0) {
      nav.scrollTo({ left: Math.max(0, active.offsetLeft - nav.offsetLeft - 14), behavior: "smooth" });
    }
  }, [pathname]);

  function toggleSidebar() {
    endPreview();
    window.localStorage.setItem(sidebarKey, String(!collapsed));
    window.dispatchEvent(new Event("uniwork-sidebar-change"));
  }

  return (
    <div className={`dashboard-root${collapsed ? " dashboard-collapsed" : ""}`}>
      <header className="dashboard-topbar">
        <div className="dashboard-top-left">
          <Link href="/#top" className="brand-lockup"><BrandSymbol className="brand-mark" /><span>UniWorkSL</span></Link>
          <div className="dashboard-breadcrumb"><span>Task Poster</span><ChevronRight size={15} aria-hidden="true" /><strong>{pageLabel}</strong></div>
        </div>
        <div className="dashboard-top-right"><DashboardNotifications onCancellationCountChange={setCancellationCount} /><ThemeToggle /><span className="dashboard-user-name">{displayName}</span><UserButton /></div>
      </header>
      <nav ref={mobileNavRef} className="dashboard-mobile-nav" aria-label="Mobile dashboard navigation">
        {navigation.map(({ href, label, icon: Icon, tone, exact }) => {
          const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} className={`dashboard-mobile-nav-link nav-${tone}${active ? " active" : ""}`} href={href} aria-label={label === "Applications" && cancellationCount > 0 ? `${label}, ${cancellationCount} unread cancellations` : label} aria-current={active ? "page" : undefined}><Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span>{label === "Applications" && cancellationCount > 0 && <span className="cancellation-nav-count" aria-hidden="true">{cancellationCount}</span>}</Link>;
        })}
      </nav>
      <div className="dashboard-body">
        <aside id="dashboard-sidebar" className="dashboard-sidebar" aria-label="Dashboard sidebar"
          data-collapsed={collapsed} data-preview={collapsed && preview}
          onMouseEnter={() => {
            if (collapsed && window.matchMedia("(min-width: 721px) and (hover: hover) and (pointer: fine)").matches) {
              hoverTimer.current = window.setTimeout(() => setPreview(true), 160);
            }
          }}
          onMouseLeave={endPreview}>
          <span className="dashboard-sidebar-label">WORKSPACE</span>
          <nav aria-label="Dashboard navigation">
            {navigation.map(({ href, label, icon: Icon, tone, exact }) => {
              const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return <Link key={href} className={`dashboard-nav-link nav-${tone}${active ? " active" : ""}`} href={href} aria-label={label === "Applications" && cancellationCount > 0 ? `${label}, ${cancellationCount} unread cancellations` : label} title={collapsed ? label : undefined} aria-current={active ? "page" : undefined}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span className="dashboard-nav-text">{label}</span>{label === "Applications" && cancellationCount > 0 && <span className="cancellation-nav-count" aria-hidden="true">{cancellationCount}</span>}</Link>;
            })}
          </nav>
          <div className="dashboard-sidebar-foot"><span>UniWork Sri Lanka · V1</span><button type="button" className="dashboard-collapse-control" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}<span>{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span></button></div>
        </aside>
        <main id="main-content" className="dashboard-main">{children}</main>
      </div>
    </div>
  );
}
