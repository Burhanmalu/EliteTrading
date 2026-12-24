"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";

const DEV_ADMIN_EMAIL =
  process.env.NODE_ENV !== "production" ? "admin@elitetradingfd.com" : "";
const DEV_ADMIN_PASS =
  process.env.NODE_ENV !== "production" ? "Admin@123" : "";

export function LoginForm({ allowQuickLogin = false }: { allowQuickLogin?: boolean }) {
  const router = useRouter();
  const showQuickLogin = allowQuickLogin && process.env.NODE_ENV !== "production";
  const [email, setEmail] = useState(showQuickLogin ? DEV_ADMIN_EMAIL : "");
  const [password, setPassword] = useState(showQuickLogin ? DEV_ADMIN_PASS : "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
      } else {
        router.push("/quotations");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#364227]">
      {/* Left Architectural Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#465633] via-[#5D7043] to-[#364227] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3.5 mb-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="EliteTrading Logo"
              className="w-14 h-14 rounded-xl object-contain border border-white/20 bg-white/10 shadow-lg"
            />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">EliteTrading</h1>
              <p className="text-xs text-[#E9EDE3] tracking-widest uppercase">
                elitetradingfd.com
              </p>
            </div>
          </div>

          <h2 className="text-4xl font-bold leading-tight max-w-lg mb-4 text-white">
            Architectural Doors, Windows &amp; Glass Quotation ERP
          </h2>
          <p className="text-[#E9EDE3] text-base max-w-md leading-relaxed">
            Precision technical drawings, dynamic Sq.Ft. pricing, multi-brand uPVC &amp; Aluminium systems, and instant multi-page A4 quotation PDFs.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4 max-w-lg">
          {[
            "Infinity Metal French Doors",
            "Saint Gobain / Prominance uPVC",
            "Aluminium & Domal Systems",
            "Acoustic Glass Partitions",
          ].map((item) => (
            <div
              key={item}
              className="bg-white/10 border border-[#E9EDE3]/30 rounded-xl px-4 py-3 text-xs font-medium text-white"
            >
              {item}
            </div>
          ))}
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-[#F6F7F3]">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#E2E5DC] p-8">
          <div className="mb-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E9EDE3] text-[#465633] text-xs font-semibold mb-3 border border-[#E2E5DC]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#5D7043]" />
              Secure ERP Portal
            </div>
            <h2 className="text-2xl font-bold text-[#252820]">Sign in to EliteTrading</h2>
            <p className="text-sm text-[#73786D] mt-1">
              Enter your credentials to access the ERP workspace.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E2E5DC] text-sm text-[#252820] focus:outline-none focus:ring-2 focus:ring-[#5D7043]/20 focus:border-[#5D7043]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[#E2E5DC] text-sm text-[#252820] focus:outline-none focus:ring-2 focus:ring-[#5D7043]/20 focus:border-[#5D7043]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#5D7043] hover:bg-[#465633] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-sm cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign In"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {showQuickLogin && (
            <div className="mt-6 pt-5 border-t border-[#E2E5DC]">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                Quick Login (Development Only)
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(DEV_ADMIN_EMAIL);
                    setPassword(DEV_ADMIN_PASS);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5DC] hover:bg-[#E9EDE3]/50 text-xs font-medium text-[#252820] flex items-center justify-between"
                >
                  <span>Administrator (Ali Asger)</span>
                  <span className="text-[10px] text-[#73786D] font-mono">{DEV_ADMIN_EMAIL}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
