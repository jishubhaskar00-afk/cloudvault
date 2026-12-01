"use client";

import React, { useEffect, useState } from "react";
import { Trash2, RotateCcw, FileText, Folder, AlertTriangle } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatBytes } from "@/lib/utils";
import { useAuth } from "@/components/AuthContext";

export default function TrashPage() {
  const { refreshUser } = useAuth();
  const [files, setFiles] = useState<any[]>([]);
  const [folders, setFolders] = useState<any[]>([]);

  const loadTrash = async () => {
    try {
      const res = await apiFetch("/drive/trash");
      setFiles(res.files || []);
      setFolders(res.folders || []);
    } catch {}
  };

  useEffect(() => {
    loadTrash();
  }, []);

  const restoreFile = async (id: string) => {
    await apiFetch(`/files/${id}/restore`, { method: "POST" });
    loadTrash();
  };

  const restoreFolder = async (id: string) => {
    await apiFetch(`/folders/${id}/restore`, { method: "POST" });
    loadTrash();
  };

  const deleteForever = async (id: string) => {
    await apiFetch(`/drive/trash/file/${id}`, { method: "DELETE" });
    await refreshUser();
    loadTrash();
  };

  const emptyBin = async () => {
    await apiFetch("/drive/trash/empty", { method: "DELETE" });
    await refreshUser();
    loadTrash();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Trash2 className="h-6 w-6 text-rose-500" /> Recycle Bin
            </h1>
            <p className="text-sm text-slate-500">
              Restore deleted items or permanently delete them to free up cloud storage
            </p>
          </div>
          {(files.length > 0 || folders.length > 0) && (
            <button
              onClick={emptyBin}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              <AlertTriangle className="h-4 w-4" />
              Empty Recycle Bin
            </button>
          )}
        </div>

        {files.length === 0 && folders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
            Your Recycle Bin is empty.
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {folders.map((fld) => (
              <div key={fld.id} className="p-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <Folder className="h-5 w-5 text-[#4F46E5]" />
                  <span className="font-bold">{fld.name}</span>
                </div>
                <button
                  onClick={() => restoreFolder(fld.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </button>
              </div>
            ))}
            {files.map((f) => (
              <div key={f.id} className="p-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="font-bold">{f.name}</p>
                    <p className="text-slate-400">{formatBytes(f.size_bytes)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => restoreFile(f.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </button>
                  <button
                    onClick={() => deleteForever(f.id)}
                    className="rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 px-3 py-1.5 font-semibold"
                  >
                    Delete Forever
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
