"use client";

import React, { useEffect, useState } from "react";
import { X, Mail, Link2, Copy, Check, Trash2, Lock, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { FileItem, ShareLinkItem } from "@/types";

export default function ShareModal({
  file,
  onClose,
}: {
  file: FileItem | null;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<"VIEWER" | "EDITOR">("VIEWER");
  const [links, setLinks] = useState<ShareLinkItem[]>([]);
  const [linkPassword, setLinkPassword] = useState("");
  const [expiresHours, setExpiresHours] = useState("24");
  const [allowDownload, setAllowDownload] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const loadLinks = async () => {
    if (!file) return;
    try {
      const data = await apiFetch<{ links: ShareLinkItem[] }>(`/shares/file/${file.id}/links`);
      setLinks(data.links || []);
    } catch {}
  };

  useEffect(() => {
    if (file) {
      setStatusMsg(null);
      loadLinks();
    }
  }, [file]);

  if (!file) return null;

  const handleEmailShare = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch("/shares/email", {
        method: "POST",
        body: JSON.stringify({
          recipient_email: email,
          file_id: file.id,
          permission,
        }),
      });
      setStatusMsg(
        res.status === "shared"
          ? `Shared with ${email} (${permission})`
          : `Invitation sent to ${email}`
      );
      setEmail("");
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const handleCreateLink = async () => {
    try {
      await apiFetch("/shares/link", {
        method: "POST",
        body: JSON.stringify({
          file_id: file.id,
          allow_download: allowDownload,
          password: linkPassword || null,
          expires_in_hours: expiresHours ? parseInt(expiresHours) : null,
        }),
      });
      setLinkPassword("");
      await loadLinks();
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  const handleRevoke = async (id: string) => {
    await apiFetch(`/shares/link/${id}`, { method: "DELETE" });
    await loadLinks();
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/share/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="text-lg font-bold truncate">Share &ldquo;{file.name}&rdquo;</h3>
            <p className="text-xs text-slate-500">Invite collaborators or generate a protected link</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-3 text-xs text-[#4F46E5] dark:text-indigo-300 font-medium">
            {statusMsg}
          </div>
        )}

        {/* Email Sharing */}
        <form onSubmit={handleEmailShare} className="space-y-2.5">
          <label className="text-xs font-semibold flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-[#4F46E5]" /> Share with People
          </label>
          <div className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="flex-1 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value as any)}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold"
            >
              <option value="VIEWER">Viewer</option>
              <option value="EDITOR">Editor</option>
            </select>
            <button
              type="submit"
              className="h-10 rounded-xl bg-[#4F46E5] px-4 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Share
            </button>
          </div>
        </form>

        {/* Shareable Link Generator */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
          <label className="text-xs font-semibold flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-[#06B6D4]" /> Create Shareable Link
          </label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              value={linkPassword}
              onChange={(e) => setLinkPassword(e.target.value)}
              placeholder="Optional password"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-xs"
            />
            <select
              value={expiresHours}
              onChange={(e) => setExpiresHours(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs"
            >
              <option value="24">Expires in 24 hours</option>
              <option value="168">Expires in 7 days</option>
              <option value="">Never expires</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDownload}
                onChange={(e) => setAllowDownload(e.target.checked)}
              />
              Allow file download
            </label>
            <button
              type="button"
              onClick={handleCreateLink}
              className="rounded-xl bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Generate Link
            </button>
          </div>

          {links.filter((l) => l.is_active).length > 0 && (
            <div className="space-y-2 max-h-36 overflow-y-auto pt-2">
              {links
                .filter((l) => l.is_active)
                .map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {l.has_password && <Lock className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                      <span className="font-mono truncate text-slate-600 dark:text-slate-300">
                        /share/{l.token.slice(0, 14)}...
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => copyLink(l.token)}
                        className="text-[#4F46E5] font-semibold flex items-center gap-1"
                      >
                        {copiedToken === l.token ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedToken === l.token ? "Copied" : "Copy"}
                      </button>
                      <button onClick={() => handleRevoke(l.id)} className="text-rose-500" title="Revoke">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
