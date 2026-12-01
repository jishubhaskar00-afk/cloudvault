"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cloud, Mail, Lock, Loader2, AlertCircle } from "lucide-react";
import { apiFetch, setToken } from "@/lib/api";
import { useAuth } from "@/components/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(data.access_token);
      await refreshUser();
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#4F46E5] to-[#06B6D4] text-white shadow-lg">
            <Cloud className="h-6 w-6" />
          </Link>
          <h1 className="text-2xl font-extrabold">Sign in to CloudVault</h1>
          <p className="text-sm text-slate-500">Access your cloud drive and shared workspaces</p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-xl space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@cloudvault.app"
                  className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label className="font-semibold">Password</label>
                <Link href="/forgot-password" className="text-[#4F46E5] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-sm font-bold text-white shadow-md hover:opacity-95 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>
          </form>

          {/* One-Click Demo Accounts */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2">
            <p className="text-[11px] font-bold uppercase text-center text-slate-400">
              Demo Accounts (Password: Password123)
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { label: "User", email: "user@cloudvault.app" },
                { label: "Collab", email: "collab@cloudvault.app" },
                { label: "Admin", email: "admin@cloudvault.app" },
              ].map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => {
                    setEmail(d.email);
                    setPassword("Password123");
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 font-semibold hover:bg-indigo-50 dark:hover:bg-slate-800"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          New to CloudVault?{" "}
          <Link href="/register" className="font-semibold text-[#4F46E5] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
