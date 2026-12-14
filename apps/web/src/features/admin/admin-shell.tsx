"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Activity, ChevronRight, ClipboardList, FileWarning, LayoutDashboard, MapPinned, PanelLeftClose, PanelLeftOpen, ShieldAlert, ScanFace } from "lucide-react";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const links = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/tasks", label: "Active Tasks", icon: MapPinned },
  { href: "/admin/watchlist", label: "Safety Watchlist", icon: ShieldAlert },
  { href: "/admin/disputes", label: "Payment Disputes", icon: FileWarning },
  { href: "/admin/cases", label: "Investigations", icon: ClipboardList },
  { href: "/admin/commitment-reviews", label: "Commitment Reviews", icon: ClipboardList },
  { href: "/admin/identity-reviews", label: "Identity Reviews", icon: ScanFace },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: Activity },
];

const sidebarKey = "uniwork-admin-sidebar-collapsed";
function subscribeSidebar(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("uniwork-admin-sidebar-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("uniwork-admin-sidebar-change", listener);
  };
}
const sidebarSnapshot = () => window.localStorage.getItem(sidebarKey) === "true";

export function AdminShell({ children, name }: { children: React.ReactNode; name: string }) {
  const path = usePathname();
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarSnapshot, () => false);
  const [preview, setPreview] = useState(false);
  const hoverTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  function closePreview() {
    window.clearTimeout(hoverTimer.current);
    setPreview(false);
  }

  function previewSidebar() {
    if (collapsed && window.matchMedia("(min-width: 721px) and (hover: hover) and (pointer: fine)").matches) {
      hoverTimer.current = window.setTimeout(() => setPreview(true), 160);
    }
  }

  const mobileNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = mobileNav.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active || row.clientWidth === 0 || typeof row.scrollTo !== "function") return;
    const left = active.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    row.scrollTo({ left: Math.max(0, left - (row.clientWidth - active.clientWidth) / 2), behavior: "smooth" });
  }, [path]);
  const pageLabel = links.find(({ href }) => href === path)?.label ?? "Overview";

  function toggleSidebar() {
    closePreview();
    window.localStorage.setItem(sidebarKey, String(!collapsed));
    window.dispatchEvent(new Event("uniwork-admin-sidebar-change"));
  }

  return <div className={`admin-root${collapsed ? " admin-collapsed" : ""}`}>
    <header className="admin-topbar">
      <div className="admin-top-left"><Link href="/#top" className="admin-brand"><BrandSymbol className="brand-mark" /><span>UniWorkSL</span></Link><div className="admin-breadcrumb"><span>Safety Admin</span><ChevronRight size={15} aria-hidden="true" /><strong>{pageLabel}</strong></div></div>
      <div className="admin-account"><ThemeToggle /><span>{name}</span><UserButton /></div>
    </header>
    <div className="admin-frame">
      <aside className="admin-sidebar" aria-label="Safety workspace sidebar"
        data-preview={collapsed && preview} onMouseEnter={previewSidebar} onMouseLeave={closePreview}>
        <p className="admin-nav-label">SAFETY WORKSPACE</p>
        <nav aria-label="Safety administration">{links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={path === href ? "admin-nav-link active" : "admin-nav-link"} aria-current={path === href ? "page" : undefined} aria-label={label} title={collapsed && !preview ? label : undefined}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span className="admin-nav-text">{label}</span></Link>)}</nav>
        <div className="admin-sidebar-foot"><p className="admin-sidebar-note">Private operations · Authorized team only</p><button type="button" className="admin-collapse-control" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleSidebar}>{collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}<span>{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span></button></div>
      </aside>
      <div className="admin-content"><nav ref={mobileNav} className="admin-mobile-nav" aria-label="Mobile safety administration">{links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={path === href ? "active" : ""} aria-current={path === href ? "page" : undefined}><Icon size={17} strokeWidth={1.8} aria-hidden="true" />{label}</Link>)}</nav><main id="main-content">{children}</main></div>
    </div>
  </div>;
}
