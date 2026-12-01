"use client";

import React, { useEffect, useState } from "react";
import { Clock, FileText } from "lucide-react";
import AppShell from "@/components/AppShell";
import PreviewModal from "@/components/PreviewModal";
import ShareModal from "@/components/ShareModal";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";
import { FileItem } from "@/types";

export default function RecentPage() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [shareFile, setShareFile] = useState<FileItem | null>(null);

  const load = () => {
    apiFetch<{ files: FileItem[] }>("/drive/recent")
      .then((d) => setFiles(d.files || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Clock className="h-6 w-6 text-[#06B6D4]" /> Recent Files
          </h1>
          <p className="text-sm text-slate-500">Quickly resume files you recently uploaded or opened</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {files.map((f) => (
            <div
              key={f.id}
              onClick={() => setPreviewFile(f)}
              className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-[#4F46E5] space-y-2"
            >
              <FileText className="h-6 w-6 text-[#4F46E5]" />
              <p className="text-sm font-bold truncate">{f.name}</p>
              <p className="text-xs text-slate-400">
                {formatBytes(f.size_bytes)} • {formatDate(f.updated_at)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <PreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onShare={setShareFile}
        onRefresh={load}
      />
      <ShareModal file={shareFile} onClose={() => setShareFile(null)} />
    </AppShell>
  );
}
