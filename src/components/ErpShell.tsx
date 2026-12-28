"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  IndianRupee,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  Building2,
  ChevronRight,
} from "lucide-react";
import { formatINR } from "@/lib/format";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  roleName: string;
  permissions?: string[];
}

const NAV_ITEMS = [
  { href: "/quotations", label: "Quotations", icon: FileSpreadsheet },
  { href: "/finance", label: "Finance", icon: IndianRupee, adminOnly: true },
  { href: "/settings", label: "Settings", icon: Settings, adminOnly: true },
];

export function ErpShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Global search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    quotations: Array<{
      id: string;
      quotationNumber: string;
      status: string;
      grandTotal: number;
      customerName?: string;
      customer?: { name: string } | null;
    }>;
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      const clearTimer = setTimeout(() => setSearchResults(null), 0);
      return () => clearTimeout(clearTimer);
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data);
          setSearchOpen(true);
        }
      } catch {
        // ignore
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full flex overflow-hidden bg-[#F6F7F3] text-[#252820] print:h-auto print:overflow-visible">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#364227]/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Fixed to viewport */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 h-screen bg-[#465633] text-white flex flex-col transition-transform duration-200 border-r border-[#384529] ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 bg-[#384529] shrink-0">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="EliteTrading Logo"
              className="w-9 h-9 rounded-lg object-contain bg-white/10 border border-white/15 shadow-sm"
            />
            <div>
              <div className="font-bold text-base tracking-tight leading-none text-white">
                EliteTrading
              </div>
              <div className="text-[10px] text-[#E9EDE3] tracking-wider uppercase mt-1">
                Fenestration ERP
              </div>
            </div>
          </Link>
          <button
            className="lg:hidden text-[#E9EDE3] hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => {
            if ((item as { adminOnly?: boolean }).adminOnly) {
              return user.roleName === "ADMIN";
            }
            return true;
          }).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#5D7043] text-white shadow-sm border border-[#E9EDE3]/30"
                    : "text-[#E9EDE3]/85 hover:bg-[#5D7043]/50 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? "text-white" : "text-[#E9EDE3]"}`} />
                  {item.label}
                </span>
                {active && <ChevronRight className="w-3.5 h-3.5 text-[#E9EDE3]" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 bg-[#384529] text-xs text-[#E9EDE3] shrink-0">
          <div className="flex items-center gap-2 text-white font-medium mb-1">
            <Building2 className="w-3.5 h-3.5 text-[#E9EDE3]" />
            elitetradingfd.com
          </div>
          <div className="text-[11px] text-[#E9EDE3]/80">
            Indore • Doors, Windows &amp; Glass
          </div>
        </div>
      </aside>

      {/* Main Column - Scrollable Content with Header */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-y-auto lg:ml-64 print:h-auto print:overflow-visible print:ml-0">
        {/* Top Navbar */}
        <header className="no-print h-14 shrink-0 bg-white/95 backdrop-blur-xs border-b border-[#E2E5DC] px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-lg text-[#252820] hover:bg-[#E9EDE3]/50"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 min-w-0" ref={searchRef}>
              <Search className="w-3.5 h-3.5 text-[#73786D] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults && setSearchOpen(true)}
                placeholder="Search quote # or customer..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#F6F7F3] border border-[#E2E5DC] rounded-lg text-[#252820] placeholder-[#73786D] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#5D7043] focus:border-[#5D7043] transition"
              />

              {searchOpen && searchResults && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-0 top-14 sm:top-auto sm:mt-1.5 bg-white border border-[#E2E5DC] rounded-xl shadow-xl z-50 max-h-96 overflow-y-auto p-2">
                  {searchResults.quotations.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#73786D]">
                      No matching quotations found.
                    </div>
                  ) : (
                    <div>
                      <div className="px-2 py-1 text-[10px] font-bold text-[#73786D] uppercase tracking-wider">
                        Quotations
                      </div>
                      {searchResults.quotations.map((q) => (
                        <Link
                          key={q.id}
                          href={`/quotations/${q.id}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#F6F7F3] text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#5D7043]">
                              {q.quotationNumber}
                            </span>
                            <span className="text-[#73786D] ml-2">
                              {q.customerName || q.customer?.name || "Direct Customer"}
                            </span>
                          </div>
                          <span className="font-semibold text-[#252820]">
                            {formatINR(q.grandTotal)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/quotations/new"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5D7043] text-white text-xs font-semibold hover:bg-[#465633] transition shadow-xs"
            >
              + New Quotation
            </Link>

            <button
              title="Notifications"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#73786D] hover:text-[#252820] hover:bg-[#E9EDE3]/50 transition relative"
              onClick={() => router.push("/")}
            >
              <Bell className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 pl-2.5 border-l border-[#E2E5DC]">
              <div className="w-7 h-7 rounded-full bg-[#5D7043] text-white flex items-center justify-center text-[10px] font-bold tracking-tight shadow-xs">
                {user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="hidden md:block leading-tight">
                <div className="text-xs font-semibold text-[#252820]">
                  {user.name}
                </div>
                <div className="text-[10px] text-[#73786D] font-medium">
                  {user.roleName}
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-2.5 sm:p-4 lg:p-6 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

