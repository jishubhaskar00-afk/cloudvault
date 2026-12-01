"use client";

import React from "react";
import Link from "next/link";
import {
  Cloud,
  ShieldCheck,
  Share2,
  FolderKanban,
  History,
  Zap,
  Check,
  Lock,
  ArrowRight,
  Star,
  FileText,
  Image as ImageIcon,
  Film,
  HelpCircle,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#4F46E5] to-[#06B6D4] flex items-center justify-center text-white shadow-md">
              <Cloud className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              Cloud<span className="text-[#4F46E5]">Vault</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-[#4F46E5] transition">Features</a>
            <a href="#pricing" className="hover:text-[#4F46E5] transition">Pricing</a>
            <a href="#security" className="hover:text-[#4F46E5] transition">Security</a>
            <a href="#faq" className="hover:text-[#4F46E5] transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold text-slate-700 hover:text-[#4F46E5] px-3 py-2"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-md hover:opacity-95 transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white pt-16 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-[#4F46E5]">
              <Zap className="h-3.5 w-3.5" />
              Enterprise-Grade Cloud Storage & Collaboration
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Your Digital World,{" "}
              <span className="bg-gradient-to-r from-[#4F46E5] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent">
                Organized in One Place.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Securely store, organize, access, and share your files from anywhere with CloudVault.
              Powered by AWS S3 pre-signed URLs, instant version restore, and granular RBAC permissions.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#2563EB] px-6 py-3.5 text-sm font-bold text-white shadow-lg hover:opacity-95 transition"
              >
                Get Started Free <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Explore Features
              </a>
            </div>
          </div>

          {/* Storage Dashboard Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-rose-400" />
                  <div className="h-3 w-3 rounded-full bg-amber-400" />
                  <div className="h-3 w-3 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-xs font-semibold text-slate-400">My Drive &gt; Projects</span>
                </div>
                <span className="rounded-full bg-indigo-50 text-[#4F46E5] px-2.5 py-0.5 text-xs font-bold">
                  100 GB Pro
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { name: "Q4 Pitch.pdf", icon: FileText, color: "text-rose-500 bg-rose-50" },
                  { name: "Product UI.png", icon: ImageIcon, color: "text-indigo-600 bg-indigo-50" },
                  { name: "Demo Reel.mp4", icon: Film, color: "text-cyan-600 bg-cyan-50" },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.name} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-2">
                      <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${f.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <p className="text-xs font-bold truncate">{f.name}</p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Cloud Storage Usage</span>
                  <span className="text-[#4F46E5]">24.8 GB / 100 GB</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-1/4 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Key Features */}
      <section id="features" className="py-20 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold">Everything You Need in One Vault</h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Built for teams and individuals who demand speed, organization, and zero-compromise privacy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: FolderKanban,
                title: "Smart Organization",
                desc: "Nested folders, breadcrumb navigation, Grid/List views, Starred items, and instant full-text search.",
              },
              {
                icon: Share2,
                title: "Granular File Sharing",
                desc: "Share via email with Viewer/Editor roles or generate password-protected links with expiry dates.",
              },
              {
                icon: History,
                title: "Version History & Trash",
                desc: "Upload new versions without losing history. Restore any older version or recover files from Recycle Bin.",
              },
              {
                icon: ShieldCheck,
                title: "S3 Pre-Signed Security",
                desc: "Private object storage with short-lived authorized URLs, SHA-256 checksums, and full audit trails.",
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
                  <div className="h-11 w-11 rounded-xl bg-indigo-50 text-[#4F46E5] flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-lg">{feat.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Storage Plan Comparison */}
      <section id="pricing" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold">Simple, Transparent Storage Plans</h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Start free with 5 GB and scale seamlessly as your digital library grows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                name: "Free",
                price: "$0",
                storage: "5 GB Storage",
                features: ["5 GB Secure Storage", "Basic File Sharing", "Standard Uploads", "14-Day Version History"],
                highlight: false,
              },
              {
                name: "Pro",
                price: "$9",
                storage: "100 GB Storage",
                features: ["100 GB Cloud Storage", "Password & Expiry Links", "90-Day Version History", "In-Browser HD Previews"],
                highlight: true,
              },
              {
                name: "Business",
                price: "$24",
                storage: "1 TB Storage",
                features: ["1 TB Team Storage", "Team Shared Folders", "Full Security Audit Logs", "365-Day Version History"],
                highlight: false,
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-3xl p-8 border flex flex-col justify-between space-y-6 ${
                  plan.highlight
                    ? "border-[#4F46E5] bg-indigo-50/40 shadow-xl ring-2 ring-[#4F46E5]/20"
                    : "border-slate-200 bg-white shadow-sm"
                }`}
              >
                <div className="space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                    {plan.name} Plan
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold">{plan.price}</span>
                    <span className="text-sm text-slate-500">/month</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-700">{plan.storage}</p>
                  <ul className="space-y-2.5 pt-4">
                    {plan.features.map((ft) => (
                      <li key={ft} className="flex items-center gap-2 text-sm text-slate-600">
                        <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                        {ft}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register"
                  className={`block text-center rounded-xl py-3 text-sm font-bold transition ${
                    plan.highlight
                      ? "bg-[#4F46E5] text-white hover:bg-indigo-700 shadow-md"
                      : "border border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  Choose {plan.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Security Highlights */}
      <section id="security" className="py-20 bg-[#0F172A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#06B6D4]">
              <Lock className="h-4 w-4" /> Zero-Trust Storage Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold">
              Your Files Protected at Every Layer
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              CloudVault never exposes private S3 buckets or AWS keys. Every download, preview, and
              share link is verified on the backend with JWT authentication, object-level RBAC, and
              rate-limited endpoints.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              "Bcrypt Password Hashing & JWT",
              "Short-Lived Pre-Signed URLs",
              "Backend Quota & Size Enforcement",
              "Instant Share-Link Revocation",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-[#06B6D4] shrink-0" />
                <span className="text-sm font-semibold">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Testimonials & FAQ */}
      <section id="faq" className="py-20 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold">Trusted by Modern Teams</h2>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <div className="flex gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-sm text-slate-600 italic">
                &ldquo;CloudVault replaced three separate tools for us. Version history saved our design
                sprint twice, and password-protected links make client handoffs effortless.&rdquo;
              </p>
              <p className="text-xs font-bold text-slate-900">Ananya Deshmukh — Design Lead, PixelForge</p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold">Frequently Asked Questions</h2>
            {[
              {
                q: "Can I restore an older version of a file?",
                a: "Yes! Every re-upload creates a new version automatically. Open any file preview and switch to the Versions tab to restore.",
              },
              {
                q: "How do expiring share links work?",
                a: "When generating a link, set an expiration (e.g. 24 hours) and an optional password. You can also revoke any link instantly.",
              },
              {
                q: "Are deleted files recoverable?",
                a: "Yes, deleted files and folders go to your Recycle Bin where you can restore them anytime before permanent deletion.",
              },
            ].map((faq) => (
              <div key={faq.q} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1.5">
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#4F46E5]" />
                  {faq.q}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Cloud className="h-4 w-4 text-[#4F46E5]" /> CloudVault Inc.
          </div>
          <p>© 2026 CloudVault Smart Cloud Storage. Built with Next.js, FastAPI, PostgreSQL & AWS S3.</p>
        </div>
      </footer>
    </div>
  );
}
