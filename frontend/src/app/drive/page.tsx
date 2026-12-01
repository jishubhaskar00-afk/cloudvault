"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FolderPlus,
  UploadCloud,
  LayoutGrid,
  List,
  Folder,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Star,
  Share2,
  Download,
  Trash2,
  Edit3,
  Copy,
  ChevronRight,
  Home,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import UploadModal from "@/components/UploadModal";
import PreviewModal from "@/components/PreviewModal";
import ShareModal from "@/components/ShareModal";
import { apiFetch, fetchAuthorizedBlobUrl } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/utils";
import { FileItem, FolderItem } from "@/types";

function getCategoryIcon(cat: string) {
  switch (cat) {
    case "image":
      return <ImageIcon className="h-5 w-5 text-[#4F46E5]" />;
    case "video":
      return <Film className="h-5 w-5 text-[#06B6D4]" />;
    case "audio":
      return <Music className="h-5 w-5 text-purple-500" />;
    case "archive":
      return <Archive className="h-5 w-5 text-amber-500" />;
    default:
      return <FileText className="h-5 w-5 text-[#2563EB]" />;
  }
}

function DriveContent() {
  const searchParams = useSearchParams();
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<{ id: string; name: string }[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [shareFile, setShareFile] = useState<FileItem | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const loadDrive = async () => {
    try {
      if (searchQuery.trim()) {
        const res = await apiFetch(
          `/drive/search?q=${encodeURIComponent(searchQuery)}&category=${categoryFilter}`
        );
        setFolders(res.folders || []);
        setFiles(res.files || []);
        setBreadcrumbs([]);
        return;
      }

      const fq = currentFolderId ? `?parent_id=${currentFolderId}` : "";
      const fileQ = currentFolderId
        ? `?folder_id=${currentFolderId}`
        : categoryFilter !== "all"
        ? `?category=${categoryFilter}`
        : "";

      const [fldRes, filRes] = await Promise.all([
        apiFetch(`/folders${fq}`),
        apiFetch(`/files${fileQ}`),
      ]);
      setFolders(categoryFilter === "all" ? fldRes.folders || [] : []);
      setBreadcrumbs(fldRes.breadcrumbs || []);
      setFiles(filRes.files || []);
    } catch {}
  };

  useEffect(() => {
    loadDrive();
  }, [currentFolderId, categoryFilter, searchQuery]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await apiFetch("/folders", {
      method: "POST",
      body: JSON.stringify({ name: newFolderName, parent_id: currentFolderId }),
    });
    setNewFolderName("");
    setNewFolderOpen(false);
    loadDrive();
  };

  const handleToggleFavorite = async (fileId: string) => {
    await apiFetch(`/drive/favorite/${fileId}`, { method: "POST" });
    loadDrive();
  };

  const handleRenameFile = async (file: FileItem) => {
    const next = prompt("Enter new file name:", file.name);
    if (!next || next === file.name) return;
    await apiFetch(`/files/${file.id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: next }),
    });
    loadDrive();
  };

  const handleCopyFile = async (file: FileItem) => {
    await apiFetch(`/files/${file.id}/copy`, { method: "POST" });
    loadDrive();
  };

  const handleDeleteFile = async (file: FileItem) => {
    await apiFetch(`/files/${file.id}`, { method: "DELETE" });
    loadDrive();
  };

  const handleDeleteFolder = async (folder: FolderItem) => {
    await apiFetch(`/folders/${folder.id}`, { method: "DELETE" });
    loadDrive();
  };

  const handleDownload = async (file: FileItem) => {
    const url = await fetchAuthorizedBlobUrl(file.id, false);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
  };

  return (
    <AppShell
      onQuickUpload={() => setUploadOpen(true)}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="space-y-6">
        {/* Toolbar & Breadcrumbs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
            <button
              onClick={() => {
                setSearchQuery("");
                setCurrentFolderId(null);
              }}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <Home className="h-4 w-4 text-[#4F46E5]" />
              My Drive
            </button>
            {breadcrumbs.map((b) => (
              <React.Fragment key={b.id}>
                <ChevronRight className="h-4 w-4 text-slate-400" />
                <button
                  onClick={() => setCurrentFolderId(b.id)}
                  className="rounded-lg px-2 py-1 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  {b.name}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setNewFolderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <FolderPlus className="h-4 w-4 text-[#4F46E5]" />
              New Folder
            </button>

            <button
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <UploadCloud className="h-4 w-4" />
              Upload
            </button>

            <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-indigo-50 text-[#4F46E5]" : "text-slate-500"}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-indigo-50 text-[#4F46E5]" : "text-slate-500"}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: "all", label: "All Files" },
            { id: "document", label: "Documents" },
            { id: "image", label: "Images" },
            { id: "video", label: "Videos" },
            { id: "audio", label: "Audio" },
            { id: "archive", label: "Archives" },
          ].map((c) => (
            <button
              key={c.id}
              onClick={() => setCategoryFilter(c.id)}
              className={`rounded-full px-3.5 py-1.5 font-semibold transition ${
                categoryFilter === c.id
                  ? "bg-[#4F46E5] text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Folders Section */}
        {folders.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Folders</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {folders.map((fld) => (
                <div
                  key={fld.id}
                  onDoubleClick={() => setCurrentFolderId(fld.id)}
                  onClick={() => setCurrentFolderId(fld.id)}
                  className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-[#4F46E5] transition flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Folder className="h-6 w-6 text-[#4F46E5] fill-indigo-100 dark:fill-indigo-950 shrink-0" />
                    <span className="text-sm font-semibold truncate">{fld.name}</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFolder(fld);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 p-1"
                    title="Move to Recycle Bin"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Files Section */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Files ({files.length})
          </h3>

          {files.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
              <UploadCloud className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold">This folder is empty</p>
              <button
                onClick={() => setUploadOpen(true)}
                className="text-xs font-bold text-[#4F46E5] hover:underline"
              >
                Upload your first file
              </button>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {files.map((file) => (
                <div
                  key={file.id}
                  onClick={() => setPreviewFile(file)}
                  className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-[#4F46E5] transition space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="h-10 w-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                      {getCategoryIcon(file.category)}
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleToggleFavorite(file.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Star file"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            file.is_favorite ? "text-amber-400 fill-amber-400" : "text-slate-400"
                          }`}
                        />
                      </button>
                      <button
                        onClick={() => setShareFile(file)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-[#4F46E5]"
                        title="Share"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-bold truncate">{file.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatBytes(file.size_bytes)} • v{file.current_version_number} • {formatDate(file.updated_at)}
                    </p>
                  </div>

                  <div
                    className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5 text-slate-400"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => handleDownload(file)} className="hover:text-[#4F46E5]" title="Download">
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => handleRenameFile(file)} className="hover:text-[#4F46E5]" title="Rename">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => handleCopyFile(file)} className="hover:text-[#4F46E5]" title="Duplicate">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button onClick={() => handleDeleteFile(file)} className="hover:text-rose-500" title="Move to Trash">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4">Modified</th>
                    <th className="py-3 px-4">Version</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {files.map((file) => (
                    <tr
                      key={file.id}
                      onClick={() => setPreviewFile(file)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="py-3 px-4 font-semibold flex items-center gap-2.5">
                        {getCategoryIcon(file.category)}
                        <span>{file.name}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">{formatBytes(file.size_bytes)}</td>
                      <td className="py-3 px-4 text-slate-500">{formatDate(file.updated_at)}</td>
                      <td className="py-3 px-4">v{file.current_version_number}</td>
                      <td className="py-3 px-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => setShareFile(file)} className="text-[#4F46E5] font-semibold">
                          Share
                        </button>
                        <button onClick={() => handleDownload(file)} className="text-slate-600 font-semibold">
                          Download
                        </button>
                        <button onClick={() => handleDeleteFile(file)} className="text-rose-500 font-semibold">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateFolder}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-base">New Folder</h3>
            <input
              type="text"
              autoFocus
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewFolderOpen(false)} className="px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white">
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        folderId={currentFolderId}
        onUploadComplete={loadDrive}
      />

      <PreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onShare={(f) => setShareFile(f)}
        onRefresh={loadDrive}
      />

      <ShareModal file={shareFile} onClose={() => setShareFile(null)} />
    </AppShell>
  );
}

export default function DrivePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading Drive...</div>}>
      <DriveContent />
    </Suspense>
  );
}
