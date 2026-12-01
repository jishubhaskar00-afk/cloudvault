"use client";

import React, { useEffect, useState } from "react";
import { PieChart, HardDrive, FileText } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatBytes } from "@/lib/utils";
import { useAuth } from "@/components/AuthContext";

export default function StoragePage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch("/drive/storage").then(setData).catch(() => {});
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <PieChart className="h-6 w-6 text-[#4F46E5]" /> Storage & Quota
          </h1>
          <p className="text-sm text-slate-500">
            Current Plan: <strong>{user?.plan.display_name}</strong>
          </p>
        </div>

        {data && (
          <>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-[#4F46E5]" />
                  {formatBytes(data.used_bytes)} used of {formatBytes(data.quota_bytes)}
                </span>
                <span className="text-[#4F46E5]">{data.percentage}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4]"
                  style={{ width: `${Math.min(100, data.percentage)}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">{formatBytes(data.remaining_bytes)} available</p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
              <h3 className="font-bold text-base">Largest Files</h3>
              {data.largest_files?.length > 0 ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {data.largest_files.map((f: any) => (
                    <div key={f.id} className="py-3 flex items-center justify-between">
                      <span className="font-semibold flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[#4F46E5]" />
                        {f.name}
                      </span>
                      <span className="font-bold">{formatBytes(f.size_bytes)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No files uploaded yet.</p>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
