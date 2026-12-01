"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Cloud, Mail, Lock, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [msg, setMsg] = useState("");

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    if (res.reset_token_preview) setToken(res.reset_token_preview);
    setMsg(res.message);
    setStep("reset");
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    setStep("done");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-xl space-y-5">
        <div className="text-center space-y-1">
          <Cloud className="h-8 w-8 text-[#4F46E5] mx-auto" />
          <h1 className="text-xl font-extrabold">Reset Password</h1>
        </div>

        {step === "request" && (
          <form onSubmit={handleRequest} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <button type="submit" className="w-full h-11 rounded-xl bg-[#4F46E5] text-white text-sm font-bold">
              Send Reset Token
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleReset} className="space-y-4">
            <p className="text-xs text-slate-500">{msg}</p>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Reset token"
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-xs font-mono"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 text-sm"
            />
            <button type="submit" className="w-full h-11 rounded-xl bg-[#4F46E5] text-white text-sm font-bold">
              Update Password
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold">Password updated successfully!</p>
            <Link href="/login" className="inline-block text-sm font-bold text-[#4F46E5]">
              Return to Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
