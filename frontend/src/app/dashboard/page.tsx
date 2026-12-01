"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  HardDrive,
  Folder,
  FileText,
  Share2,
  UploadCloud,
  Activity,
  PieChart,
  ArrowRight,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import UploadModal from "@/components/UploadModal";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";
import { FileItem } from "@/types";

export default function DashboardOverviewPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadData = async () => {
    try {
      const [st, act] = await Promise.all([
        apiFetch("/drive/storage"),
        apiFetch("/drive/activity"),
      ]);
      setAnalytics(st);
      setActivities(act.activities || []);
    } catch {}
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <AppShell onQuickUpload={() => setUploadOpen(true)}>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Overview</h1>
            <p className="text-sm text-slate-500">Your cloud storage health, recent uploads, and activity</p>
          </div>
          <button
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-700"
          >
            <UploadCloud className="h-4 w-4" />
            Quick Upload
          </button>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Used Storage</span>
              <HardDrive className="h-4 w-4 text-[#4F46E5]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">
              {analytics ? formatBytes(analytics.used_bytes) : "—"}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {analytics ? `${formatBytes(analytics.remaining_bytes)} remaining` : ""}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Total Files</span>
              <FileText className="h-4 w-4 text-[#2563EB]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{analytics?.total_files ?? 0}</p>
            <Link href="/drive" className="text-xs text-[#4F46E5] font-semibold mt-1 inline-flex items-center gap-1">
              Open My Drive <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Total Folders</span>
              <Folder className="h-4 w-4 text-[#06B6D4]" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{analytics?.total_folders ?? 0}</p>
            <p className="text-xs text-slate-500 mt-1">Organized hierarchy</p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
              <span>Shared Files</span>
              <Share2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold">{analytics?.shared_files_count ?? 0}</p>
            <Link href="/shared" className="text-xs text-emerald-600 font-semibold mt-1 inline-flex items-center gap-1">
              View Shared <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Breakdown & Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
            <h3 className="font-bold flex items-center gap-2">
              <PieChart className="h-4 w-4 text-[#4F46E5]" />
              File Type Distribution
            </h3>
            {analytics?.breakdown?.length > 0 ? (
              <div className="space-y-3">
                {analytics.breakdown.map((b: any) => (
                  <div key={b.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold capitalize">
                      <span>{b.category} ({b.count})</span>
                      <span>{formatBytes(b.bytes)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4]"
                        style={{
                          width: `${Math.max(4, Math.round((b.bytes / Math.max(1, analytics.used_bytes)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">Upload files to see storage breakdown</p>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
            <h3 className="font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#06B6D4]" />
              Recent Activity
            </h3>
            {activities.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-64 overflow-y-auto">
                {activities.slice(0, 8).map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#4F46E5]">{a.action}</span>{" "}
                      <span className="text-slate-600 dark:text-slate-300">{a.details || ""}</span>
                    </div>
                    <span className="text-slate-400">{formatDate(a.created_at)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">No recent activity recorded yet</p>
            )}
          </div>
        </div>
      </div>

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploadComplete={loadData}
      />
    </AppShell>
  );
}
