/*
  Layout.jsx - authenticated app shell (black & white).
  Fixed left sidebar, sticky top bar with the "New Finding" action + user menu.
*/
import { NavLink, useNavigate, Outlet, Link } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard, FilePlus2, FolderSearch, Bot, BookOpen, FileText,
  Settings, ShieldCheck, LogOut, Menu, X, Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

const NAV = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard-link" },
  { to: "/app/new", label: "New Finding", icon: FilePlus2, testid: "nav-new-finding-link" },
  { to: "/app/findings", label: "My Findings", icon: FolderSearch, testid: "nav-findings-link" },
  { to: "/app/assistant", label: "AI Security Assistant", icon: Bot, testid: "nav-assistant-link" },
  { to: "/app/knowledge", label: "Knowledge Base", icon: BookOpen, testid: "nav-knowledge-link" },
  { to: "/app/reports", label: "Reports", icon: FileText, testid: "nav-reports-link" },
  { to: "/app/settings", label: "Settings", icon: Settings, testid: "nav-settings-link" },
  { to: "/app/privacy", label: "Privacy & Security", icon: ShieldCheck, testid: "nav-privacy-link" },
];

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <Link to="/app/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 px-5 h-16 border-b border-neutral-200">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-neutral-900">
          <ShieldCheck className="h-5 w-5 text-white" />
        </div>
        <div className="leading-tight">
          <div className="font-display font-bold text-neutral-900">VulnAssist</div>
          <div className="text-[10px] uppercase tracking-widest text-neutral-400">Validate · Report</div>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              data-testid={item.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-neutral-900 text-white"
                    : "text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                }`
              }
            >
              <Icon className="h-4 w-4" /> {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-neutral-200 p-3">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
            {(user?.name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-neutral-900">{user?.name}</div>
            <div className="truncate text-xs text-neutral-400">{user?.email}</div>
          </div>
          <button
            data-testid="logout-btn"
            onClick={() => { logout(); navigate("/login"); }}
            className="rounded-md p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
            title="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-neutral-200 bg-white z-30">
        <SidebarContent />
      </aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <motion.div initial={{ x: -280 }} animate={{ x: 0 }} className="absolute inset-y-0 left-0 w-64 bg-white border-r border-neutral-200">
            <button className="absolute right-3 top-4 text-neutral-500" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </motion.div>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-neutral-200 glass px-4 sm:px-6">
          <button className="lg:hidden text-neutral-700" onClick={() => setOpen(true)} data-testid="mobile-menu-btn">
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden sm:block text-sm text-neutral-400">Authorized security testing assistant</div>
          <Button
            data-testid="topbar-new-finding-btn"
            onClick={() => navigate("/app/new")}
            className="ml-auto bg-neutral-900 hover:bg-neutral-700 text-white gap-2 rounded-full"
          >
            <Plus className="h-4 w-4" /> New Finding
          </Button>
        </header>
        <main className="px-4 sm:px-6 lg:px-8 py-8 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
