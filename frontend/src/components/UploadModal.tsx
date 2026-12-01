"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, X, CheckCircle2, AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { getToken } from "@/lib/api";
import { formatBytes } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

interface UploadItem {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "done" | "error" | "cancelled";
  error?: string;
  xhr?: XMLHttpRequest;
}

export default function UploadModal({
  isOpen,
  onClose,
  folderId,
  onUploadComplete,
}: {
  isOpen: boolean;
  onClose: () => void;
  folderId?: string | null;
  onUploadComplete: () => void;
}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const startUpload = (item: UploadItem) => {
    const formData = new FormData();
    formData.append("uploaded_file", item.file);
    if (folderId) formData.append("folder_id", folderId);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/files/upload-direct`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, progress: pct, status: "uploading", xhr } : x))
        );
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, progress: 100, status: "done" } : x))
        );
        onUploadComplete();
      } else {
        let msg = "Upload failed";
        try {
          msg = JSON.parse(xhr.responseText).detail || msg;
        } catch {}
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, status: "error", error: msg } : x))
        );
      }
    };

    xhr.onerror = () => {
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: "error", error: "Network error" } : x))
      );
    };

    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: "uploading", xhr } : x))
    );
    xhr.send(formData);
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const newItems: UploadItem[] = Array.from(fileList).map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: f,
      progress: 0,
      status: "pending",
    }));
    setItems((prev) => [...newItems, ...prev]);
    newItems.forEach((it) => startUpload(it));
  };

  const cancelUpload = (item: UploadItem) => {
    item.xhr?.abort();
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: "cancelled" } : x))
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Upload to CloudVault</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drag and drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
            isDragging
              ? "border-[#4F46E5] bg-indigo-50 dark:bg-indigo-950/30"
              : "border-slate-300 dark:border-slate-700 hover:border-[#4F46E5]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <UploadCloud className="h-10 w-10 text-[#4F46E5] mx-auto mb-3" />
          <p className="text-sm font-semibold">Drag & drop files here, or click to browse</p>
          <p className="text-xs text-slate-500 mt-1">
            Supports PDF, DOCX, XLSX, Images, Video, Audio, and ZIP/RAR archives
          </p>
        </div>

        {items.length > 0 && (
          <div className="max-h-56 overflow-y-auto space-y-2.5">
            {items.map((it) => (
              <div
                key={it.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{it.file.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-400">{formatBytes(it.file.size)}</span>
                    {it.status === "uploading" && (
                      <button onClick={() => cancelUpload(it)} className="text-rose-500 hover:underline">
                        Cancel
                      </button>
                    )}
                    {it.status === "error" && (
                      <button onClick={() => startUpload(it)} className="text-[#4F46E5] flex items-center gap-1">
                        <RefreshCw className="h-3 w-3" /> Retry
                      </button>
                    )}
                    {it.status === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                    {it.status === "error" && <AlertCircle className="h-4 w-4 text-rose-500" />}
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      it.status === "error"
                        ? "bg-rose-500"
                        : it.status === "done"
                        ? "bg-emerald-500"
                        : "bg-[#4F46E5]"
                    }`}
                    style={{ width: `${it.progress}%` }}
                  />
                </div>
                {it.error && <p className="text-rose-500 text-[11px]">{it.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
