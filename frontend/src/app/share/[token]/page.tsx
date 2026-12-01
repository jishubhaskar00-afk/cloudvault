"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Cloud, Lock, Download, FileText, AlertCircle } from "lucide-react";
import { apiFetch, getPublicDownloadUrl } from "@/lib/api";
import { formatBytes } from "@/lib/utils";

export default function PublicSharePage() {
  const params = useParams();
  const token = params.token as string;
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [fileData, setFileData] = useState<any>(null);
  const [allowDownload, setAllowDownload] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const attemptAccess = async (pw?: string) => {
    setError(null);
    try {
      const res = await apiFetch(`/shares/public/${token}`, {
        method: "POST",
        body: JSON.stringify({ password: pw || null }),
      });
      setFileData(res.file);
      setAllowDownload(res.allow_download);
      setNeedsPassword(false);
    } catch (err: any) {
      if (err.message.toLowerCase().includes("password")) {
        setNeedsPassword(true);
        if (pw) setError("Incorrect password. Please try again.");
      } else {
        setError(err.message);
      }
    }
  };

  useEffect(() => {
    attemptAccess();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl space-y-5 text-center">
        <Cloud className="h-10 w-10 text-[#4F46E5] mx-auto" />
        <h1 className="text-xl font-extrabold">CloudVault Shared File</h1>

        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200 text-left">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {needsPassword && !fileData && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              attemptAccess(password);
            }}
            className="space-y-3"
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-600">
              <Lock className="h-4 w-4" /> Password Required
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter link password"
              className="w-full h-11 rounded-xl border border-slate-200 px-3 text-sm"
            />
            <button type="submit" className="w-full h-11 rounded-xl bg-[#4F46E5] text-white text-sm font-bold">
              Unlock File
            </button>
          </form>
        )}

        {fileData && (
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl bg-slate-50 p-5 space-y-2 border border-slate-100">
              <FileText className="h-10 w-10 text-[#4F46E5] mx-auto" />
              <p className="font-bold text-base truncate">{fileData.name}</p>
              <p className="text-xs text-slate-500">
                {formatBytes(fileData.size_bytes)} • {fileData.mime_type}
              </p>
            </div>

            {allowDownload ? (
              <a
                href={getPublicDownloadUrl(token, password || undefined)}
                className="inline-flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-[#4F46E5] text-white text-sm font-bold hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" />
                Download File
              </a>
            ) : (
              <p className="text-xs text-slate-400">Downloads are disabled by the file owner.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
