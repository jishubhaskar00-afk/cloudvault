"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Cloud,
  LayoutDashboard,
  HardDrive,
  Users,
  Clock,
  Star,
  Trash2,
  PieChart,
  Settings,
  ShieldAlert,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Plus,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatBytes } from "@/lib/utils";
import { NotificationItem } from "@/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/drive", label: "My Drive", icon: HardDrive },
  { href: "/shared", label: "Shared With Me", icon: Users },
  { href: "/recent", label: "Recent", icon: Clock },
  { href: "/starred", label: "Starred", icon: Star },
  { href: "/trash", label: "Recycle Bin", icon: Trash2 },
  { href: "/storage", label: "Storage", icon: PieChart },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppShell({
  children,
  onQuickUpload,
  searchQuery,
  onSearchChange,
}: {
  children: React.ReactNode;
  onQuickUpload?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}) {
  const { user, loading, darkMode, toggleDarkMode, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      apiFetch<{ notifications: NotificationItem[] }>("/notifications")
        .then((d) => setNotifs(d.notifications || []))
        .catch(() => {});
    }
  }, [user, pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Cloud className="h-10 w-10 text-[#4F46E5] animate-pulse" />
          <p className="text-sm text-slate-500">Loading CloudVault...</p>
        </div>
      </div>
    );
  }

  const usedPct = Math.min(
    100,
    Math.round((user.storage.used_bytes / Math.max(1, user.plan.quota_bytes)) * 100)
  );
  const unreadCount = notifs.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-slate-950 text-[#0F172A] dark:text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 space-y-5">
          <div className="flex items-center justify-between px-2">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#4F46E5] to-[#06B6D4] flex items-center justify-center text-white shadow-md">
                <Cloud className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight">
                Cloud<span className="text-[#4F46E5]">Vault</span>
              </span>
            </Link>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-500">
              <X className="h-5 w-5" />
            </button>
          </div>

          <button
            onClick={() => {
              if (onQuickUpload) onQuickUpload();
              else router.push("/drive");
            }}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] py-2.5 px-4 text-sm font-semibold text-white shadow-md hover:opacity-95 transition"
          >
            <Plus className="h-4 w-4" />
            Upload Files
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-400 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}

            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  pathname === "/admin"
                    ? "bg-rose-50 dark:bg-rose-950/50 text-rose-600 font-semibold"
                    : "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                }`}
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Admin Console
              </Link>
            )}
          </nav>
        </div>

        {/* Storage Quota Card */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{user.plan.display_name}</span>
              <span className="text-[#4F46E5]">{usedPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] transition-all"
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatBytes(user.storage.used_bytes)} of {formatBytes(user.plan.quota_bytes)} used
            </p>
          </div>

          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out ({user.full_name})
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery ?? ""}
                onChange={(e) => {
                  if (onSearchChange) onSearchChange(e.target.value);
                  else router.push(`/drive?q=${encodeURIComponent(e.target.value)}`);
                }}
                placeholder="Search files, folders, extensions..."
                className="w-full h-10 rounded-xl bg-slate-100 dark:bg-slate-800 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold">Notifications</span>
                    <span className="text-[11px] text-slate-400">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifs.length > 0 ? (
                      notifs.slice(0, 6).map((n) => (
                        <div
                          key={n.id}
                          onClick={async () => {
                            await apiFetch(`/notifications/${n.id}/read`, { method: "PATCH" });
                            setNotifs((prev) =>
                              prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                            );
                          }}
                          className={`py-2.5 px-1 cursor-pointer text-xs ${
                            n.is_read ? "opacity-60" : "font-medium"
                          }`}
                        >
                          <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                          <p className="text-slate-500 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    ) : (
                      <p className="py-6 text-center text-xs text-slate-400">No notifications yet</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 pl-2">
              <div className="h-9 w-9 rounded-full bg-[#4F46E5] text-white flex items-center justify-center text-xs font-bold">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
