"use client";

import React, { useEffect, useState } from "react";
import { Users, FileText, Download } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch, fetchAuthorizedBlobUrl } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";

export default function SharedWithMePage() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    apiFetch("/shares/shared-with-me")
      .then((d) => setItems(d.files || []))
      .catch(() => {});
  }, []);

  const handleDownload = async (fileId: string, name: string) => {
    const url = await fetchAuthorizedBlobUrl(fileId, false);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Users className="h-6 w-6 text-[#4F46E5]" /> Shared With Me
          </h1>
          <p className="text-sm text-slate-500">Files and folders shared with you by collaborators</p>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
            No files have been shared with you yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <div
                key={item.share_id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-8 w-8 text-[#4F46E5] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{item.file.name}</p>
                    <p className="text-xs text-slate-400">
                      From {item.shared_by} • {item.permission} • {formatBytes(item.file.size_bytes)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDownload(item.file.id, item.file.name)}
                  className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-[#4F46E5]"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
