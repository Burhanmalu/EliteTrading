"use client";

import React from "react";

const STATUS_STYLES: Record<string, string> = {
  // Quotation statuses
  Draft: "bg-slate-100 text-[#73786D] border-[#E2E5DC]",
  Sent: "bg-blue-50 text-blue-700 border-blue-200",
  Approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-800 border-rose-200",
  Expired: "bg-amber-50 text-amber-800 border-amber-200",

  // Project statuses
  New: "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Approved – Installation Pending": "bg-amber-50 text-amber-800 border-amber-200",
  "Installation Scheduled": "bg-blue-50 text-blue-700 border-blue-200",
  "Installation In Progress": "bg-[#E9EDE3] text-[#465633] border-[#5D7043]/30",
  "Partially Installed": "bg-[#E9EDE3] text-[#465633] border-[#5D7043]/30",
  "Installation Completed": "bg-emerald-50 text-emerald-800 border-emerald-200",
  "On Hold": "bg-slate-100 text-slate-700 border-slate-200",
  "Project Created": "bg-slate-100 text-[#252820] border-slate-200",
  "Installation Not Scheduled": "bg-amber-50 text-amber-800 border-amber-200",
  "Quotation Pending": "bg-amber-50 text-amber-800 border-amber-200",
  "Quotation Sent": "bg-blue-50 text-blue-700 border-blue-200",
  "In Progress": "bg-[#E9EDE3] text-[#465633] border-[#5D7043]/30",
  Completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLES[status] || "bg-slate-100 text-[#73786D] border-[#E2E5DC]";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}
    >
      {status}
    </span>
  );
}
