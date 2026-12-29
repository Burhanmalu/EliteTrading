"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee,
  TrendingUp,
  FileSpreadsheet,
  Building2,
  Percent,
  Calculator,
  Search,
  RotateCcw,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { formatDate, formatINR } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

type CompanyView = "COMBINED" | "ELITE_TRADING" | "NATIONAL";

interface FinanceSummaryMetrics {
  totalQuotations: number;
  totalQuotationValue: number;
  totalGrandTotal: number;
  totalPurchasePrice: number;
  totalExpectedProfit: number;
  overallProfitMargin: number;
  averageQuotationValue: number;
}

interface FinanceRow {
  id: string;
  quotationNumber: string;
  baseQuotationNumber: string;
  revisionNumber: number;
  revisionCount: number;
  quotationDate: string;
  customerName: string;
  companyBrand: "ELITE_TRADING" | "NATIONAL";
  quotationValue: number;
  grandTotal: number;
  purchasePrice: number;
  expectedProfit: number;
  profitMargin: number;
  status: string;
}

interface FinanceResponse {
  company: CompanyView;
  summary: FinanceSummaryMetrics;
  breakdown: {
    combined: FinanceSummaryMetrics;
    eliteTrading: FinanceSummaryMetrics;
    national: FinanceSummaryMetrics;
  };
  rows: FinanceRow[];
  totalRecordsBeforeDeduplication: number;
  deduplicatedCount: number;
}

const STATUS_OPTIONS = [
  "ALL",
  "Draft",
  "Sent",
  "Approved",
  "Rejected",
  "Revision Requested",
  "Expired",
];

export function FinanceClient() {
  const [companyView, setCompanyView] = useState<CompanyView>("COMBINED");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [search, setSearch] = useState<string>("");

  const [data, setData] = useState<FinanceResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const fetchFinance = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      params.set("company", companyView);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/finance?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "Failed to load finance data");
      }
      const json = (await res.json()) as FinanceResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load finance data");
    } finally {
      setLoading(false);
    }
  }, [companyView, statusFilter, dateFrom, dateTo, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFinance();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchFinance]);

  const handleResetFilters = () => {
    setStatusFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSearch("");
  };

  const summary = data?.summary ?? {
    totalQuotations: 0,
    totalQuotationValue: 0,
    totalGrandTotal: 0,
    totalPurchasePrice: 0,
    totalExpectedProfit: 0,
    overallProfitMargin: 0,
    averageQuotationValue: 0,
  };

  const accentColor =
    companyView === "NATIONAL"
      ? "#264c7d"
      : "#5D7043";

  const accentSoftBg =
    companyView === "NATIONAL"
      ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#264c7d]"
      : "bg-[#E9EDE3] border-[#5D7043]/25 text-[#5D7043]";

  return (
    <div className="space-y-6">
      {/* Header & Company View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#252820] tracking-tight flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{
                background:
                  companyView === "COMBINED"
                    ? "linear-gradient(135deg, #5D7043 0%, #264c7d 100%)"
                    : accentColor,
              }}
            >
              <IndianRupee className="w-5 h-5" />
            </span>
            Finance &amp; Quotation Profitability
          </h1>
          <p className="text-sm text-[#73786D] mt-1">
            Consolidated quotation selling values, internal purchase costs, and expected profit margins across EliteTrading &amp; National.
          </p>
        </div>

        {/* 3 Company Views: Combined / EliteTrading / National */}
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-[#E2E5DC] shadow-sm gap-1">
          <button
            type="button"
            onClick={() => setCompanyView("COMBINED")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              companyView === "COMBINED"
                ? "text-white shadow-sm"
                : "text-[#73786D] hover:text-[#252820] hover:bg-[#F6F7F3]"
            }`}
            style={
              companyView === "COMBINED"
                ? { background: "linear-gradient(135deg, #5D7043 0%, #264c7d 100%)" }
                : undefined
            }
          >
            <Building2 className="w-3.5 h-3.5" />
            Combined Finance
          </button>
          <button
            type="button"
            onClick={() => setCompanyView("ELITE_TRADING")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              companyView === "ELITE_TRADING"
                ? "bg-[#5D7043] text-white shadow-sm"
                : "text-[#73786D] hover:text-[#5D7043] hover:bg-[#E9EDE3]/60"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            EliteTrading Finance
          </button>
          <button
            type="button"
            onClick={() => setCompanyView("NATIONAL")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              companyView === "NATIONAL"
                ? "bg-[#264c7d] text-white shadow-sm"
                : "text-[#73786D] hover:text-[#264c7d] hover:bg-[#EFF6FF]"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            National Finance
          </button>
        </div>
      </div>

      {/* Combined View Dual-Company Comparison Strip */}
      {companyView === "COMBINED" && data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setCompanyView("ELITE_TRADING")}
            className="text-left bg-white rounded-xl border border-[#5D7043]/30 p-4 shadow-sm hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5D7043]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5D7043]" />
                EliteTrading Summary
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E9EDE3] text-[#5D7043]">
                {data.breakdown.eliteTrading.totalQuotations} Quotations
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[#73786D]">Selling Value</div>
                <div className="font-mono font-bold text-[#252820] text-sm mt-0.5">
                  {formatINR(data.breakdown.eliteTrading.totalQuotationValue)}
                </div>
              </div>
              <div>
                <div className="text-[#73786D]">Purchase Price</div>
                <div className="font-mono font-semibold text-slate-700 text-sm mt-0.5">
                  {formatINR(data.breakdown.eliteTrading.totalPurchasePrice)}
                </div>
              </div>
              <div>
                <div className="text-[#73786D]">Expected Profit</div>
                <div className="font-mono font-bold text-[#5D7043] text-sm mt-0.5">
                  {formatINR(data.breakdown.eliteTrading.totalExpectedProfit)} ({data.breakdown.eliteTrading.overallProfitMargin}%)
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setCompanyView("NATIONAL")}
            className="text-left bg-white rounded-xl border border-[#264c7d]/30 p-4 shadow-sm hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#264c7d]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#264c7d]" />
                National Summary
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#264c7d]">
                {data.breakdown.national.totalQuotations} Quotations
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[#73786D]">Selling Value</div>
                <div className="font-mono font-bold text-[#252820] text-sm mt-0.5">
                  {formatINR(data.breakdown.national.totalQuotationValue)}
                </div>
              </div>
              <div>
                <div className="text-[#73786D]">Purchase Price</div>
                <div className="font-mono font-semibold text-slate-700 text-sm mt-0.5">
                  {formatINR(data.breakdown.national.totalPurchasePrice)}
                </div>
              </div>
              <div>
                <div className="text-[#73786D]">Expected Profit</div>
                <div className="font-mono font-bold text-[#264c7d] text-sm mt-0.5">
                  {formatINR(data.breakdown.national.totalExpectedProfit)} ({data.breakdown.national.overallProfitMargin}%)
                </div>
              </div>
            </div>
          </button>
        </div>
      )}

      {/* 6 Main Financial Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#73786D]">
              Total Quotations
            </span>
            <FileSpreadsheet className="w-4 h-4 text-[#73786D]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#252820]">
            {summary.totalQuotations}
          </div>
          <div className="mt-1 text-[11px] text-[#73786D]">
            Latest revisions only (superseded revisions excluded)
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#73786D]">
              Total Quotation Value
            </span>
            <IndianRupee className="w-4 h-4" style={{ color: accentColor }} />
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono text-[#252820]">
            {formatINR(summary.totalQuotationValue)}
          </div>
          <div className="mt-1 text-[11px] text-[#73786D]">
            Projected selling value (excl. GST) • Incl. GST: {formatINR(summary.totalGrandTotal)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#73786D]">
              Total Internal Purchase Price
            </span>
            <Calculator className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono text-slate-800">
            {formatINR(summary.totalPurchasePrice)}
          </div>
          <div className="mt-1 text-[11px] text-[#73786D]">
            Sum of internal purchase cost across included quotations
          </div>
        </div>

        <div className={`rounded-xl border p-4 shadow-sm ${accentSoftBg}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">
              Total Expected Profit
            </span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold font-mono ${
              summary.totalExpectedProfit < 0 ? "text-rose-600" : ""
            }`}
          >
            {formatINR(summary.totalExpectedProfit)}
          </div>
          <div className="mt-1 text-[11px] opacity-85">
            Projected profit (Quotation Value − Purchase Price), not realised cash
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#73786D]">
              Overall Profit Margin
            </span>
            <Percent className="w-4 h-4" style={{ color: accentColor }} />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold font-mono ${
              summary.overallProfitMargin < 0 ? "text-rose-600" : "text-[#252820]"
            }`}
          >
            {summary.overallProfitMargin.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-[#73786D]">
            (Total Expected Profit ÷ Total Quotation Value) × 100
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#73786D]">
              Average Quotation Value
            </span>
            <Calculator className="w-4 h-4 text-[#73786D]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold font-mono text-[#252820]">
            {formatINR(summary.averageQuotationValue)}
          </div>
          <div className="mt-1 text-[11px] text-[#73786D]">
            Total Quotation Value ÷ {summary.totalQuotations} quotations
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2 min-w-0">
            <label className="block text-[11px] font-semibold text-[#73786D] uppercase mb-1">
              Search Customer or Quotation #
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name or ET-2026-..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#5D7043]/30 focus:border-[#5D7043]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#73786D] uppercase mb-1">
              Company
            </label>
            <select
              value={companyView}
              onChange={(e) => setCompanyView(e.target.value as CompanyView)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#5D7043]"
            >
              <option value="COMBINED">Combined (Both)</option>
              <option value="ELITE_TRADING">EliteTrading</option>
              <option value="NATIONAL">National</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#73786D] uppercase mb-1">
              Quotation Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#5D7043]"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st === "ALL" ? "All Statuses" : st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#73786D] uppercase mb-1">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#5D7043]"
            />
          </div>

          <div className="flex items-end gap-2 min-w-0">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold text-[#73786D] uppercase mb-1">
                To Date
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#5D7043]"
              />
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset Filters"
              className="p-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-slate-600 hover:bg-slate-200 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Quotation-Wise Financial Breakdown Table */}
      <div className="bg-white rounded-xl border border-[#E2E5DC] shadow-sm overflow-hidden">
        <div
          className="px-5 py-3 text-white flex flex-wrap items-center justify-between gap-2"
          style={{
            background:
              companyView === "COMBINED"
                ? "linear-gradient(90deg, #5D7043 0%, #264c7d 100%)"
                : accentColor,
          }}
        >
          <span className="text-xs font-bold uppercase tracking-wider">
            Quotation-Wise Financial Breakdown
          </span>
          <span className="text-xs opacity-90">
            Showing {data?.rows.length ?? 0} quotations
          </span>
        </div>

        {error ? (
          <div role="alert" data-auto-scroll="true" className="p-6 text-center text-sm text-rose-600">{error}</div>
        ) : loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-[#73786D]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading financial summary...
          </div>
        ) : !data || data.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#73786D]">
            No quotations match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F6F7F3] border-b border-[#E2E5DC] text-[#73786D] uppercase text-[10px]">
                  <th className="py-2.5 px-4 text-left">Quotation #</th>
                  <th className="py-2.5 px-3 text-left">Date</th>
                  <th className="py-2.5 px-3 text-left">Customer Name</th>
                  <th className="py-2.5 px-3 text-center">Company</th>
                  <th className="py-2.5 px-3 text-right">Quotation Value</th>
                  <th className="py-2.5 px-3 text-right">Internal Purchase Price</th>
                  <th className="py-2.5 px-3 text-right">Expected Profit</th>
                  <th className="py-2.5 px-3 text-right">Profit Margin</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-4 text-center">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DC]">
                {data.rows.map((row) => {
                  const isNat = row.companyBrand === "NATIONAL";
                  return (
                    <tr key={row.id} className="hover:bg-[#F6F7F3]/60 transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-[#252820] whitespace-nowrap">
                        <Link
                          href={`/quotations/${row.id}`}
                          className="hover:underline"
                          style={{ color: isNat ? "#264c7d" : "#5D7043" }}
                        >
                          {row.quotationNumber}
                        </Link>
                        {row.revisionCount > 1 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-sans font-semibold">
                            Rev {row.revisionNumber}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {formatDate(row.quotationDate)}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#252820]">
                        {row.customerName}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isNat
                              ? "bg-[#EFF6FF] text-[#264c7d] border border-[#BFDBFE]"
                              : "bg-[#E9EDE3] text-[#5D7043] border border-[#5D7043]/25"
                          }`}
                        >
                          {isNat ? "National" : "EliteTrading"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#252820] whitespace-nowrap">
                        {formatINR(row.quotationValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                        {formatINR(row.purchasePrice)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap ${
                          row.expectedProfit < 0
                            ? "text-rose-600"
                            : isNat
                            ? "text-[#264c7d]"
                            : "text-[#5D7043]"
                        }`}
                      >
                        {formatINR(row.expectedProfit)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-semibold whitespace-nowrap ${
                          row.profitMargin < 0 ? "text-rose-600" : "text-[#252820]"
                        }`}
                      >
                        {row.profitMargin.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <Link
                          href={`/quotations/${row.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E2E5DC] bg-white hover:bg-[#F6F7F3] text-xs font-semibold text-[#252820]"
                          title="Open quotation details"
                        >
                          View
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
