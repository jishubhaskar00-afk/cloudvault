"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Download,
  Share2,
  ZoomIn,
  ZoomOut,
  History,
  RotateCcw,
  FileText,
  Loader2,
  Upload,
} from "lucide-react";
import { apiFetch, fetchAuthorizedBlobUrl, getToken } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";
import { FileItem, FileVersionItem } from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export default function PreviewModal({
  file,
  onClose,
  onShare,
  onRefresh,
}: {
  file: FileItem | null;
  onClose: () => void;
  onShare: (f: FileItem) => void;
  onRefresh: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [tab, setTab] = useState<"preview" | "versions">("preview");
  const [versions, setVersions] = useState<FileVersionItem[]>([]);

  useEffect(() => {
    if (!file) return;
    setZoom(1);
    setTab("preview");
    setBlobUrl(null);
    setTextPreview(null);
    setLoading(true);

    // Record recent access
    apiFetch(`/files/${file.id}`).catch(() => {});
    apiFetch<{ versions: FileVersionItem[] }>(`/versions/${file.id}`)
      .then((d) => setVersions(d.versions || []))
      .catch(() => {});

    const ext = file.extension.toLowerCase();
    if (["jpg", "jpeg", "png", "webp", "pdf", "mp4", "webm", "mp3", "wav", "txt"].includes(ext)) {
      fetchAuthorizedBlobUrl(file.id, true)
        .then(async (url) => {
          if (ext === "txt") {
            const resp = await fetch(url);
            setTextPreview(await resp.text());
          } else {
            setBlobUrl(url);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    return () => {
      if (blobUrl && blobUrl.startsWith("blob:")) URL.revokeObjectURL(blobUrl);
    };
  }, [file]);

  if (!file) return null;

  const handleDownload = async () => {
    const url = await fetchAuthorizedBlobUrl(file.id, false);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
  };

  const handleRestoreVersion = async (versionId: string) => {
    await apiFetch(`/versions/${file.id}/restore/${versionId}`, { method: "POST" });
    onRefresh();
    const d = await apiFetch<{ versions: FileVersionItem[] }>(`/versions/${file.id}`);
    setVersions(d.versions || []);
  };

  const handleUploadNewVersion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("uploaded_file", f);
    const token = getToken();
    await fetch(`${API_BASE}/versions/${file.id}`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    onRefresh();
    const d = await apiFetch<{ versions: FileVersionItem[] }>(`/versions/${file.id}`);
    setVersions(d.versions || []);
  };

  const ext = file.extension.toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-md text-white">
      {/* Header */}
      <div className="h-16 px-4 sm:px-6 border-b border-slate-800 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold truncate">{file.name}</h3>
          <p className="text-xs text-slate-400">
            {formatBytes(file.size_bytes)} • v{file.current_version_number} • Updated {formatDate(file.updated_at)}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setTab(tab === "preview" ? "versions" : "preview")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition ${
              tab === "versions"
                ? "bg-[#4F46E5] border-[#4F46E5] text-white"
                : "border-slate-700 hover:bg-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Versions ({versions.length})
          </button>

          <button
            onClick={() => onShare(file)}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>

          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-[#4F46E5] hover:bg-indigo-500"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>

          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
        {tab === "versions" ? (
          <div className="w-full max-w-xl rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-base">Version History</h4>
              <label className="cursor-pointer flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold hover:bg-indigo-500">
                <Upload className="h-3.5 w-3.5" />
                Upload New Version
                <input type="file" className="hidden" onChange={handleUploadNewVersion} />
              </label>
            </div>
            <div className="divide-y divide-slate-800">
              {versions.map((v) => (
                <div key={v.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white">Version {v.version_number}</span>
                    {v.is_current && (
                      <span className="ml-2 rounded-full bg-emerald-500/20 text-emerald-400 px-2 py-0.5 text-[10px]">
                        Current
                      </span>
                    )}
                    <p className="text-slate-400 mt-0.5">
                      {formatBytes(v.size_bytes)} • {formatDate(v.created_at)}
                    </p>
                  </div>
                  {!v.is_current && (
                    <button
                      onClick={() => handleRestoreVersion(v.id)}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : loading ? (
          <Loader2 className="h-8 w-8 animate-spin text-[#06B6D4]" />
        ) : ["jpg", "jpeg", "png", "webp"].includes(ext) && blobUrl ? (
          <div className="relative flex flex-col items-center gap-4">
            <img
              src={blobUrl}
              alt={file.name}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-[75vh] rounded-xl object-contain transition-transform"
            />
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700 rounded-full px-3 py-1.5">
              <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="p-1 hover:text-[#06B6D4]">
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="text-xs font-mono">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(3, z + 0.25))} className="p-1 hover:text-[#06B6D4]">
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : ext === "pdf" && blobUrl ? (
          <iframe src={blobUrl} className="w-full max-w-4xl h-[80vh] rounded-xl bg-white" />
        ) : ["mp4", "webm"].includes(ext) && blobUrl ? (
          <video src={blobUrl} controls className="max-h-[75vh] max-w-4xl rounded-xl" />
        ) : ["mp3", "wav"].includes(ext) && blobUrl ? (
          <audio src={blobUrl} controls className="w-full max-w-md" />
        ) : ext === "txt" && textPreview !== null ? (
          <pre className="w-full max-w-3xl max-h-[75vh] overflow-auto rounded-xl bg-slate-900 border border-slate-800 p-6 text-xs text-slate-200 whitespace-pre-wrap">
            {textPreview}
          </pre>
        ) : (
          <div className="text-center space-y-4">
            <FileText className="h-16 w-16 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-300">
              In-browser preview is not available for <strong>.{file.extension}</strong> files.
            </p>
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-2.5 text-sm font-semibold hover:bg-indigo-500"
            >
              <Download className="h-4 w-4" />
              Download File
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
