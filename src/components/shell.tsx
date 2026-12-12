"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Aperture,
  LayoutDashboard,
  Users,
  CalendarDays,
  Layers,
  FolderOpen,
  Camera,
  Image,
  Receipt,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Plus,
  Menu,
  LogOut,
  LifeBuoy,
  Clapperboard,
  X,
} from "lucide-react";
import { catalog } from "@/lib/catalog";
const groups = [
  {
    label: "WORKSPACE",
    items: [
      ["dashboard", "Overview", LayoutDashboard],
      ["bookings", "Bookings", CalendarDays],
      ["calendar", "Shoot calendar", CalendarDays],
      ["clients", "Clients", Users],
      ["leads", "Leads & follow-ups", Layers],
    ],
  },
  {
    label: "STUDIO",
    items: [
      ["projects", "Projects", FolderOpen],
      ["tasks", "Editing & tasks", Clapperboard],
      ["galleries", "Client galleries", Image],
      ["employees", "Team", Users],
      ["equipment", "Equipment", Camera],
      ["packages", "Packages & services", Layers],
    ],
  },
  {
    label: "BUSINESS",
    items: [
      ["invoices", "Invoices", Receipt],
      ["payments", "Payments", Wallet],
      ["expenses", "Expenses", Wallet],
      ["reports", "Reports & insights", ChartNoAxesCombined],
    ],
  },
] as const;
export function Shell({
  children,
  user,
  modules,
}: {
  children: React.ReactNode;
  user: { name: string; role: string; studio: string; plan: string };
  modules: string[];
}) {
  const path = usePathname(),
    router = useRouter();
  const [open, setOpen] = useState(false),
    [more, setMore] = useState(false),
    [q, setQ] = useState(""),
    [search, setSearch] = useState(false);
  const key = path.split("/")[1];
  const title =
    catalog[key]?.title ||
    (
      {
        dashboard: "Overview",
        calendar: "Shoot calendar",
        reports: "Reports & insights",
        settings: "Studio settings",
      } as Record<string, string>
    )[key] ||
    "Workspace";
  const main = groups.flatMap((g) => g.items.map((i) => i[0] as string));
  return (
    <div className="app-shell">
      <aside className={"sidebar " + (open ? "mobile-open" : "")}>
        <Link href="/dashboard" className="brand">
          <span className="brand-icon">
            <Aperture size={26} />
          </span>
          StudioFlow<span className="brand-dot">.</span>
        </Link>
        <button
          className="studio-picker"
          onClick={() => router.push("/settings")}
        >
          <span className="studio-avatar">{user.studio.slice(0, 1)}</span>
          <span>
            <b>{user.studio}</b>
            <small>{user.plan} workspace</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="nav-scroll">
          {groups.map((g) => (
            <div className="nav-group" key={g.label}>
              <div className="nav-label">{g.label}</div>
              {g.items
                .filter(
                  ([id]) =>
                    modules.includes(id) ||
                    id === "dashboard" ||
                    id === "calendar" ||
                    (id === "reports" &&
                      ["STUDIO_OWNER", "ACCOUNTANT"].includes(user.role)),
                )
                .map(([id, label, Icon]) => (
                  <Link
                    onClick={() => setOpen(false)}
                    className={"nav-item " + (key === id ? "active" : "")}
                    href={"/" + id}
                    key={id}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                    {key === id && <span className="active-dot" />}
                  </Link>
                ))}
            </div>
          ))}
          <button className="nav-item more-nav" onClick={() => setMore(!more)}>
            <Layers size={18} /> More tools <ChevronDown size={14} />
          </button>
          {more &&
            modules
              .filter((m) => !main.includes(m))
              .map((m) => (
                <Link
                  key={m}
                  href={"/" + m}
                  className={"nav-item " + (key === m ? "active" : "")}
                >
                  {catalog[m].title}
                </Link>
              ))}
        </div>
        <div className="sidebar-bottom">
          <Link href="/support-tickets" className="nav-item">
            <LifeBuoy size={18} />
            Help & support
          </Link>
          <Link href="/settings" className="nav-item">
            <Settings size={18} />
            Studio settings
          </Link>
          <div className="user-card">
            <span className="avatar">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </span>
            <span>
              <b>{user.name}</b>
              <small>{user.role.toLowerCase().replaceAll("_", " ")}</small>
            </span>
            <button
              aria-label="Sign out"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                router.push("/login");
                router.refresh();
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {open && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="main">
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Workspace <span>/</span> <b>{title}</b>
          </div>
          <div className="top-actions">
            <div className="global-search">
              <Search size={16} />
              <input
                aria-label="Search tools"
                placeholder="Search your workspace..."
                value={q}
                onFocus={() => setSearch(true)}
                onChange={(e) => setQ(e.target.value)}
              />
              <kbd>⌘ K</kbd>
              {search && q && (
                <div className="search-results">
                  {modules
                    .filter((m) =>
                      catalog[m].title.toLowerCase().includes(q.toLowerCase()),
                    )
                    .map((m) => (
                      <Link
                        key={m}
                        href={"/" + m}
                        onClick={() => {
                          setSearch(false);
                          setQ("");
                        }}
                      >
                        {catalog[m].title}
                      </Link>
                    ))}
                </div>
              )}
            </div>
            <Link
              href="/notifications"
              className="icon-btn"
              aria-label="Notifications"
            >
              <Bell size={20} />
            </Link>
            <span className="avatar small">{user.name[0]}</span>
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer>
          StudioFlow <span>Made for the moments that matter.</span>
          <span>INR · {new Date().getFullYear()}</span>
        </footer>
      </div>
    </div>
  );
}
