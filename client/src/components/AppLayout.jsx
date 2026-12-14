import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BriefcaseBusiness,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
  ListTodo,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { IconButton } from "./ui.jsx";

const workspaceLinks = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/projects", label: "Projects", icon: BriefcaseBusiness },
  { to: "/tasks", label: "Tasks", icon: ListTodo },
  { to: "/activity", label: "Activity", icon: Activity },
];

function Sidebar({ mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
    onClose();
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-sidebar transition-transform duration-200 md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[76px] items-center justify-between border-b border-line px-5">
          <Link to="/" onClick={onClose} className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-white shadow-[0_6px_18px_rgba(255,133,0,0.24)]">
              <BriefcaseBusiness size={19} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold tracking-tight text-ink">ClientFlow</span>
              <span className="block text-[11px] text-muted">Agency Management</span>
            </span>
          </Link>
          <IconButton icon={X} label="Close navigation" onClick={onClose} className="md:hidden" />
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-6" aria-label="Main navigation">
          <div>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Workspace</p>
            <div className="space-y-1">
              {workspaceLinks.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onClose}
                  className={({ isActive }) => `flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition ${
                    isActive ? "bg-accent/12 font-medium text-accent ring-1 ring-inset ring-accent/20" : "text-muted hover:bg-slate-100 hover:text-ink"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
          <div>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Configuration</p>
            <NavLink
              to="/settings"
              onClick={onClose}
              className={({ isActive }) => `flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition ${
                isActive ? "bg-accent/12 font-medium text-accent ring-1 ring-inset ring-accent/20" : "text-muted hover:bg-slate-100 hover:text-ink"
              }`}
            >
              <Settings size={17} strokeWidth={1.8} />
              Settings
            </NavLink>
          </div>
        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-panel/70 px-2 py-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-semibold text-accent">
              {(user?.name || "U").slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">{user?.name || "Account"}</span>
              <span className="block truncate text-xs text-muted">{user?.email}</span>
            </span>
            <IconButton icon={LogOut} label="Log out" onClick={handleLogout} />
          </div>
        </div>
      </aside>
    </>
  );
}

function TopBar({ onMenu }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const currentPage = pathname.startsWith("/clients/")
    ? "Client profile"
    : pathname.startsWith("/projects/")
      ? "Project details"
      : ({
        "/": "Overview",
        "/clients": "Clients",
        "/projects": "Projects",
        "/tasks": "Tasks",
        "/activity": "Activity",
        "/settings": "Settings",
      }[pathname] || "Workspace");

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-page/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <IconButton icon={Menu} label="Open navigation" onClick={onMenu} className="md:hidden" />
        <span className="hidden text-sm font-medium text-muted md:inline">Workspace</span>
        <ChevronRight size={15} className="hidden text-slate-300 md:block" />
        <span className="text-sm font-medium text-ink">{currentPage}</span>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden text-right sm:block">
          <span className="block text-sm font-medium text-ink">{user?.name}</span>
          <span className="block text-xs text-muted">{user?.email}</span>
        </span>
        <span className="flex size-9 items-center justify-center rounded-full border border-accent/20 bg-accent/10 text-sm font-semibold text-accent">
          {(user?.name || "U").slice(0, 1).toUpperCase()}
        </span>
        <IconButton icon={LogOut} label="Log out" onClick={handleLogout} className="hidden sm:inline-flex" />
      </div>
    </header>
  );
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);

  return (
    <div className="app-shell min-h-screen bg-page text-ink">
      <Sidebar mobileOpen={mobileOpen} onClose={closeMenu} />
      <div className="min-h-screen md:pl-64">
        <TopBar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
