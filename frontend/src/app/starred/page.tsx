"use client";

import React, { useEffect, useState } from "react";
import { Star, FileText } from "lucide-react";
import AppShell from "@/components/AppShell";
import PreviewModal from "@/components/PreviewModal";
import ShareModal from "@/components/ShareModal";
import { apiFetch } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";
import { FileItem } from "@/types";

export default function StarredPage() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [shareFile, setShareFile] = useState<FileItem | null>(null);

  const load = () => {
    apiFetch<{ files: FileItem[] }>("/drive/favorites")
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
            <Star className="h-6 w-6 text-amber-400 fill-amber-400" /> Starred Files
          </h1>
          <p className="text-sm text-slate-500">Your pinned and high-priority documents</p>
        </div>

        {files.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
            Star files in My Drive to access them quickly here.
          </div>
        ) : (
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
        )}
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
