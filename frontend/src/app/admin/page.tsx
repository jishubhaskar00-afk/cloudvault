"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, Users, FileText, HardDrive, Share2 } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";

export default function AdminPage() {
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  const load = async () => {
    try {
      const [s, u, l] = await Promise.all([
        apiFetch("/admin/stats"),
        apiFetch("/admin/users"),
        apiFetch("/admin/audit-logs"),
      ]);
      setStats(s);
      setUsers(u.users || []);
      setLogs(l.logs || []);
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const toggleSuspend = async (userId: string) => {
    await apiFetch(`/admin/users/${userId}/suspend`, { method: "PATCH" });
    load();
  };

  const changePlan = async (userId: string, planName: string) => {
    await apiFetch(`/admin/users/${userId}/plan`, {
      method: "PATCH",
      body: JSON.stringify({ plan_name: planName }),
    });
    load();
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-rose-500" /> Admin Console
          </h1>
          <p className="text-sm text-slate-500">Platform analytics, user management, storage plans, and audit logs</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex justify-between text-xs font-bold uppercase text-slate-400">
              <span>Total Users</span>
              <Users className="h-4 w-4 text-[#4F46E5]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{stats?.total_users ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex justify-between text-xs font-bold uppercase text-slate-400">
              <span>Stored Files</span>
              <FileText className="h-4 w-4 text-[#2563EB]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{stats?.total_files ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex justify-between text-xs font-bold uppercase text-slate-400">
              <span>Platform Storage</span>
              <HardDrive className="h-4 w-4 text-[#06B6D4]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">
              {stats ? formatBytes(stats.total_storage_bytes) : "0 B"}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex justify-between text-xs font-bold uppercase text-slate-400">
              <span>Total Shares</span>
              <Share2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{stats?.total_shares ?? 0}</p>
          </div>
        </div>

        {/* Users Management */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 overflow-x-auto">
          <h3 className="font-bold">User & Plan Management</h3>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Plan</th>
                <th className="py-2.5 px-3">Used</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-3">
                    <p className="font-bold">{u.full_name}</p>
                    <p className="text-slate-400">{u.email}</p>
                  </td>
                  <td className="py-3 px-3">{u.role}</td>
                  <td className="py-3 px-3">
                    <select
                      value={u.plan_name}
                      onChange={(e) => changePlan(u.id, e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2 py-1"
                    >
                      <option value="FREE">FREE (5 GB)</option>
                      <option value="PRO">PRO (100 GB)</option>
                      <option value="BUSINESS">BUSINESS (1 TB)</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">{formatBytes(u.used_bytes)}</td>
                  <td className="py-3 px-3">
                    <span className={u.is_suspended ? "text-rose-500 font-bold" : "text-emerald-600 font-bold"}>
                      {u.is_suspended ? "Suspended" : "Active"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    {u.role !== "ADMIN" && (
                      <button
                        onClick={() => toggleSuspend(u.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        {u.is_suspended ? "Unsuspend" : "Suspend"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Audit Logs */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="font-bold">Security Audit Logs</h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-64 overflow-y-auto">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between">
                <span>
                  <strong className="text-[#4F46E5]">{l.action}</strong> ({l.resource_type})
                </span>
                <span className="text-slate-400">{formatDate(l.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
