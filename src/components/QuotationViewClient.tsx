"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Edit2,
  FileDown,
  Printer,
  Copy,
  GitBranch,
  Send,
  FileText,
  Upload,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";
import { QuotationCadViewer } from "./QuotationCadViewer";
import {
  computeVentilationFanMetrics,
  parseDrawingConfig,
  isVentilationProduct,
} from "@/lib/drawing-types";
import { resolveQuotationTheme } from "@/lib/quotation-theme";
import {
  ADDITIONAL_ITEM_CATEGORIES,
  getCategorySubtotals,
  parseAdditionalItemsJson,
  sumAdditionalItemsTotal,
} from "@/lib/quotation-additional-items";

function WhatsAppIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="currentColor"
      className={className}
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 13 && digits.startsWith("091")) return digits.slice(1);
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

interface QuotationViewProps {
  quotation: {
    id: string;
    quotationNumber: string;
    baseQuotationNumber: string;
    revisionNumber: number;
    companyBrand?: string;
    customerName?: string;
    customerPhone?: string | null;
    customerEmail?: string | null;
    customerAddress?: string | null;
    siteName?: string | null;
    siteLocation: string;
    siteContactPerson?: string | null;
    siteContactNumber?: string | null;
    referredBy?: string | null;
    quotationDate: string;
    referenceNumber?: string | null;
    salesperson?: string | null;
    profileColour?: string | null;
    remarks?: string | null;
    status: string;
    gstPercent: number;
    taxTreatment: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    transportCharges: number;
    installationCharges: number;
    otherCharges: number;
    totalComponents: number;
    totalSqFt: number;
    avgRatePerSqFt: number;
    subtotal: number;
    gstAmount: number;
    grandTotal: number;
    totalPurchaseCost?: number;
    totalGrossProfit?: number;
    overallProfitMargin?: number;
    snapshotCustomerJson?: string;
    additionalItemsJson?: string | null;
    termsText?: string | null;
    customer?: {
      id: string;
      name: string;
      contactPerson: string;
      mobile: string;
      alternateNumber?: string | null;
      email?: string | null;
      billingAddress: string;
      city?: string | null;
      gstNumber?: string | null;
    } | null;
    project?: {
      id: string;
      name: string;
      siteName: string;
    } | null;
    convertedProject?: {
      id: string;
      projectCode: string;
      name: string;
    } | null;
    approvalDate?: string | null;
    approvalRemarks?: string | null;
    approvalDocumentUrl?: string | null;
    approvedByCustomer?: string | null;
    components: Array<{
      id: string;
      code: string;
      name: string;
      location: string;
      categoryName: string;
      brandId?: string | null;
      brandName?: string | null;
      purchasePrice?: number;
      widthMm: number;
      heightMm: number;
      quantity: number;
      sqFtPerUnit: number;
      ratePerSqFt: number;
      unitPrice: number;
      totalValue: number;
      pricingItemsJson?: string | null;
      drawingType: string;
      drawingConfigJson: string;
      customImageUrl?: string | null;
      showUpvcFields: boolean;
      profileSystem?: string | null;
      glassType?: string | null;
      profileColour?: string | null;
      meshType?: string | null;
      track?: string | null;
      trackRi?: string | null;
      slidingSash?: string | null;
      slidingSashRi?: string | null;
      flymeshSash?: string | null;
      mullionRi?: string | null;
      locking?: string | null;
      handleColour?: string | null;
      handleType?: string | null;
      lockableEspag?: string | null;
      rollerType?: string | null;
      additionalAccess?: string | null;
      remarks?: string | null;
    }>;
  };
  company: {
    companyKey?: string | null;
    companyName: string;
    tagline: string;
    website: string;
    email: string;
    phone: string;
    address: string;
    gstNumber: string;
    logoUrl?: string | null;
    pdfHeaderLogoUrl?: string | null;
    pdfCompanyName?: string | null;
    pdfCompanyAddress?: string | null;
    pdfPrimaryColor?: string | null;
  };
  revisions: Array<{
    id: string;
    quotationNumber: string;
    revisionNumber: number;
    status: string;
    grandTotal: number;
  }>;
}

export function QuotationViewClient({
  quotation,
  company,
  revisions,
}: QuotationViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState(quotation.status);
  const [sharingPdf, setSharingPdf] = useState(false);

  const theme = resolveQuotationTheme(quotation.companyBrand, company);
  const additionalItems = parseAdditionalItemsJson(quotation.additionalItemsJson);
  const additionalItemsTotal = sumAdditionalItemsTotal(additionalItems);
  const displayCompanyName =
    company.pdfCompanyName ||
    company.companyName ||
    (theme.isNational ? "National" : "EliteTrading");
  const displayCompanyAddress = company.pdfCompanyAddress || company.address || "";
  const displayLogoUrl =
    company.pdfHeaderLogoUrl ||
    company.logoUrl ||
    (theme.isNational ? null : "/logo.png");
  const companyInitials = theme.isNational ? "NT" : "ET";
  const [whatsAppNotice, setWhatsAppNotice] = useState<{
    quoteNumber: string;
    customerName: string;
    phone: string;
  } | null>(null);
  const [whatsAppError, setWhatsAppError] = useState<string | null>(null);

  useEffect(() => {
    if (whatsAppNotice) {
      const t = setTimeout(() => setWhatsAppNotice(null), 12000);
      return () => clearTimeout(t);
    }
  }, [whatsAppNotice]);

  useEffect(() => {
    if (whatsAppError) {
      const t = setTimeout(() => setWhatsAppError(null), 8000);
      return () => clearTimeout(t);
    }
  }, [whatsAppError]);

  useEffect(() => {
    if (searchParams.get("print") === "1") {
      setTimeout(() => window.print(), 400);
    }
  }, [searchParams]);

  const handleStatusChange = async (newStatus: string) => {
    setStatus(newStatus);
    await fetch(`/api/quotations/${quotation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statusOnly: true, status: newStatus }),
    });
    router.refresh();
  };

  const handleCreateRevision = async () => {
    const res = await fetch(`/api/quotations/${quotation.id}/revision`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/quotations/${data.quotation.id}/edit`);
    }
  };

  const handleDuplicate = async () => {
    const res = await fetch(`/api/quotations/${quotation.id}/duplicate`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/quotations/${data.quotation.id}/edit`);
    }
  };

  // WhatsApp Send Action (Web Share API with file support & Desktop Fallback)
  const handleWhatsAppSend = async () => {
    if (sharingPdf) return;
    setWhatsAppError(null);

    // 1. Fetch / determine customer phone number
    const displayCustomerName = quotation.customerName || quotation.customer?.name || "Customer";
    let rawPhone = quotation.customerPhone || quotation.customer?.mobile || quotation.customer?.alternateNumber;

    if (!rawPhone && quotation.customer?.id) {
      try {
        const custRes = await fetch(`/api/customers/${quotation.customer.id}`);
        if (custRes.ok) {
          const custData = await custRes.json();
          rawPhone = custData.customer?.mobile || custData.customer?.alternateNumber;
        }
      } catch (err) {
        console.error("Error fetching customer phone:", err);
      }
    }

    if (!rawPhone) {
      setWhatsAppError(
        `WhatsApp number missing for customer "${displayCustomerName}". Please enter a Customer Phone Number on the quotation.`
      );
      return;
    }

    // 2. Validate and normalize Indian phone number
    const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
    if (!normalizedPhone) {
      setWhatsAppError(
        `Invalid phone number "${rawPhone}". Please ensure a valid 10-digit Indian mobile number is entered.`
      );
      return;
    }

    // 3. Prepare personalized WhatsApp message
    const customerName = displayCustomerName;
    const message = [
      `Dear ${customerName},`,
      ``,
      `Thank you for your interest in *${company.companyName}*. Please find the details for your quotation below:`,
      ``,
      `📄 *Quotation No:* ${quotation.quotationNumber}`,
      `💰 *Total Amount:* ${formatINR(quotation.grandTotal)}`,
      `📐 *Total Items:* ${quotation.totalComponents} components (${formatNumber(quotation.totalSqFt)} Sq.Ft.)`,
      ``,
      `Your official technical quotation PDF with complete drawings and profile specifications is attached.`,
      ``,
      `🏢 *${company.companyName}* – ${company.tagline}`,
      `📞 Phone: ${company.phone}`,
      company.website ? `🌐 Website: ${company.website}` : null,
      `📍 ${company.address}`,
      ``,
      `Please let us know if you need any adjustments or clarifications!`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    setSharingPdf(true);

    try {
      // 4. Fetch the quotation PDF once as a Blob
      const pdfRes = await fetch(`/api/quotations/${quotation.id}/pdf`);
      if (!pdfRes.ok) {
        throw new Error("Failed to generate quotation PDF");
      }
      const pdfBlob = await pdfRes.blob();
      const safeQuoteNumber = quotation.quotationNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
      const fileName = `Quotation_${safeQuoteNumber}.pdf`;
      const pdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });

      // 5. Try Web Share API with file-sharing support (mobile / supported devices)
      let sharedNatively = false;
      const canShareFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdfFile] });

      if (canShareFiles) {
        try {
          await navigator.share({
            title: `Quotation ${quotation.quotationNumber} - Elite Trading`,
            text: message,
            files: [pdfFile],
          });
          sharedNatively = true;
        } catch (shareErr: unknown) {
          if ((shareErr as Error)?.name === "AbortError") {
            // User cancelled sharing in the native picker
            return;
          }
          console.warn("Native file sharing failed, falling back to desktop WhatsApp flow:", shareErr);
          sharedNatively = false;
        }
      }

      // 6. Desktop / unsupported fallback:
      // Download the PDF from the existing blob (no second fetch) & open WhatsApp Web
      if (!sharedNatively) {
        const blobUrl = URL.createObjectURL(pdfBlob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

        const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
        window.open(waUrl, "_blank");

        setWhatsAppNotice({
          quoteNumber: quotation.quotationNumber,
          customerName,
          phone: normalizedPhone,
        });
      }
    } catch (err: unknown) {
      console.error("WhatsApp quotation sharing error:", err);
      setWhatsAppError("Failed to generate or share quotation PDF. Please try again.");
    } finally {
      setSharingPdf(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#E2E5DC] shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/quotations"
            className="p-2 rounded-lg border border-[#E2E5DC] hover:bg-slate-50 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-[#252820]">
                {quotation.quotationNumber}
              </h1>
              <StatusBadge status={status} />
              {quotation.revisionNumber > 1 && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-amber-50 text-amber-800 border border-amber-200">
                  Rev {quotation.revisionNumber}
                </span>
              )}
            </div>
            <p className="text-xs text-[#73786D]">
              {quotation.customerName || quotation.customer?.name || "Direct Customer"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {status === "Draft" && (
            <button
              onClick={() => handleStatusChange("Sent")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-sm"
            >
              <Send className="w-3.5 h-3.5" /> Send for Approval
            </button>
          )}

          <Link
            href={`/quotations/${quotation.id}/edit`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Link>

          <button
            onClick={handleCreateRevision}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <GitBranch className="w-3.5 h-3.5" /> New Revision
          </button>

          <button
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>

          <a
            href={`/api/quotations/${quotation.id}/pdf`}
            style={{ backgroundColor: theme.primary }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold hover:opacity-90 transition-opacity"
          >
            <FileDown className="w-3.5 h-3.5" /> Download PDF
          </a>

          <button
            type="button"
            disabled={sharingPdf}
            onClick={handleWhatsAppSend}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#25D366] text-white text-xs font-bold hover:bg-[#20ba59] shadow-sm transition cursor-pointer disabled:opacity-60"
            title="Send via WhatsApp"
          >
            {sharingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <WhatsAppIcon className="w-4 h-4 fill-white" />
            )}
            <span>{sharingPdf ? "Preparing..." : "Send via WhatsApp"}</span>
          </button>
        </div>
      </div>

      {/* Revisions Bar */}
      {revisions.length > 1 && (
        <div className="no-print flex items-center gap-2 text-xs bg-white px-4 py-2.5 rounded-xl border border-[#E2E5DC]">
          <span className="font-semibold text-[#73786D]">Revisions:</span>
          {revisions.map((r) => (
            <Link
              key={r.id}
              href={`/quotations/${r.id}`}
              style={
                r.id === quotation.id
                  ? { backgroundColor: theme.primary, color: "#FFFFFF" }
                  : undefined
              }
              className={`px-2.5 py-1 rounded-md font-mono font-semibold ${r.id === quotation.id
                  ? ""
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
            >
              R{r.revisionNumber} ({r.status})
            </Link>
          ))}
        </div>
      )}

      {/* Printable Technical Quotation Document */}
      <div
        className="bg-white rounded-xl border shadow-sm overflow-hidden"
        style={{ borderColor: theme.border }}
      >
        {theme.isNational && (
          <div className="h-1 w-full" style={{ backgroundColor: theme.accent }} />
        )}
        {/* Document Header */}
        <div
          className="p-6 flex flex-col sm:flex-row justify-between gap-4"
          style={{ backgroundColor: theme.headerBg, color: theme.headerText }}
        >
          <div className="flex items-start gap-4">
            {displayLogoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={displayLogoUrl}
                alt={displayCompanyName}
                className="w-12 h-12 rounded-xl object-contain bg-white/95 p-0.5 shrink-0"
                style={{ border: `1px solid ${theme.accent}` }}
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-base shrink-0"
                style={{
                  backgroundColor: theme.primaryDark,
                  color: "#FFFFFF",
                  border: `1.5px solid ${theme.accent}`,
                }}
              >
                {companyInitials}
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold tracking-tight" style={{ color: theme.headerText }}>
                {displayCompanyName}
              </h2>
              <p className="text-xs" style={{ color: theme.headerSubtleText }}>
                {company.tagline}
              </p>
              <p className="text-xs mt-1" style={{ color: theme.headerSubtleText }}>
                {[company.phone, company.email, company.website].filter(Boolean).join(" • ")}
              </p>
              <p className="text-[11px]" style={{ color: theme.headerSubtleText }}>
                GSTIN: {company.gstNumber} | {displayCompanyAddress}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <div
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: theme.headerSubtleText }}
            >
              Technical Quotation
            </div>
            <div className="text-xl font-mono font-bold mt-0.5" style={{ color: theme.headerText }}>
              {quotation.quotationNumber}
            </div>
            <div className="text-xs mt-1" style={{ color: theme.headerSubtleText }}>
              Date: {formatDate(quotation.quotationDate)}
            </div>
            <div className="text-xs" style={{ color: theme.headerSubtleText }}>
              Ref: {quotation.referenceNumber || "-"}
            </div>
          </div>
        </div>

        {/* Customer & Project Strip */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 border-b text-xs"
          style={{ borderColor: theme.border, backgroundColor: theme.softBg }}
        >
          <div
            className="p-4 border-b md:border-b-0 md:border-r"
            style={{ borderColor: theme.border }}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="font-bold uppercase" style={{ color: theme.primary }}>
                Customer Details
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                {theme.isNational ? "National" : "EliteTrading"}
              </span>
            </div>
            <div className="font-bold text-sm text-[#252820]">
              {quotation.customerName || quotation.customer?.name || "Direct Customer"}
            </div>
            {(quotation.customerPhone || quotation.customer?.mobile) && (
              <div className="text-slate-600 mt-0.5 font-mono">
                Phone: {quotation.customerPhone || quotation.customer?.mobile}
              </div>
            )}
            {(quotation.customerAddress || quotation.customer?.billingAddress) && (
              <div className="text-[#73786D] mt-0.5">
                {quotation.customerAddress || quotation.customer?.billingAddress}
              </div>
            )}
          </div>
          <div className="p-4">
            <div className="font-bold uppercase mb-1" style={{ color: theme.primary }}>
              Site Contact &amp; Quotation Details
            </div>
            {(quotation.siteContactPerson || quotation.siteContactNumber) && (
              <div className="text-slate-600 mt-0.5">
                Site Contact: <span className="font-medium text-[#252820]">{quotation.siteContactPerson || "—"}</span>
                {quotation.siteContactNumber ? ` (${quotation.siteContactNumber})` : ""}
              </div>
            )}
            {quotation.referredBy && (
              <div className="text-slate-600 mt-0.5">
                Referred By: <span className="font-medium text-[#252820]">{quotation.referredBy}</span>
              </div>
            )}
            <div className="text-[#73786D] mt-0.5">
              Salesperson: {quotation.salesperson || "-"}
            </div>
            {(quotation.profileColour || quotation.components.find((c) => c.profileColour)?.profileColour) && (
              <div className="text-slate-600 mt-0.5">
                Profile Colour:{" "}
                <span className="font-semibold text-[#252820]">
                  {quotation.profileColour || quotation.components.find((c) => c.profileColour)?.profileColour}
                </span>
              </div>
            )}
            {quotation.remarks && (
              <div className="text-[#73786D] mt-0.5">
                Remarks: {quotation.remarks}
              </div>
            )}
          </div>
        </div>

        {/* Components Technical Cards */}
        <div className="p-5 space-y-6">
          {quotation.components.map((comp, idx) => {
            const cfg = parseDrawingConfig(
              comp.drawingConfigJson,
              comp.drawingType,
              comp.widthMm
            );
            const isVent = isVentilationProduct(comp.drawingType, comp.name, cfg);
            const vMetrics = isVent
              ? computeVentilationFanMetrics(comp.widthMm, comp.heightMm, cfg)
              : null;

            const specRows: Array<[string, string, boolean?]> = [
              ["Product Name", comp.name, true],
              ["Size (W × H)", `${comp.widthMm} mm × ${comp.heightMm} mm`],
            ];

            if (vMetrics) {
              specRows.push([
                "Section Dims",
                `Fan: ${vMetrics.fanMm}W × ${vMetrics.topMm}H mm | Glass: ${vMetrics.rightTopMm}W × ${vMetrics.bottomMm}H mm`,
                true,
              ]);
            }

            specRows.push(
              ["Profile System", comp.profileSystem || "-"],
              ["Glass", comp.glassType || "-"],
              ["Quantity", `${comp.quantity} Pcs`]
            );

            if (comp.purchasePrice !== undefined) {
              const compBuy = Number(comp.purchasePrice || 0);
              const compTotalBuy = Number((compBuy * comp.quantity).toFixed(2));
              const compProfit = Number((comp.totalValue - compTotalBuy).toFixed(2));
              const compMargin =
                comp.totalValue > 0
                  ? Number(((compProfit / comp.totalValue) * 100).toFixed(2))
                  : 0;
              specRows.push(
                ["Purchase Price (Confidential)", formatINR(compBuy)],
                ["Purchase Cost (Confidential)", formatINR(compTotalBuy)],
                [
                  "Gross Profit (Confidential)",
                  `${formatINR(compProfit)} (${compMargin}%)`,
                  true,
                ]
              );
            }

            if (comp.showUpvcFields) {
              if (comp.meshType) specRows.push(["Mesh Type", comp.meshType]);
              if (comp.track) specRows.push(["Track", comp.track]);
              if (comp.trackRi) specRows.push(["Track RI", comp.trackRi]);
              if (comp.slidingSash) specRows.push(["Sliding Sash", comp.slidingSash]);
              if (comp.slidingSashRi) specRows.push(["Sliding Sash RI", comp.slidingSashRi]);
              if (comp.flymeshSash) specRows.push(["Flymesh Sash", comp.flymeshSash]);
              if (comp.mullionRi) specRows.push(["Mullion RI", comp.mullionRi]);
            } else {
              if (comp.meshType) specRows.push(["Mesh Type", comp.meshType]);
            }

            if (comp.locking) specRows.push(["Locking", comp.locking]);
            if (comp.handleColour) specRows.push(["Handle Colour", comp.handleColour]);
            if (comp.handleType) specRows.push(["Handle Type", comp.handleType]);
            if (comp.lockableEspag) specRows.push(["Lockable Espag", comp.lockableEspag]);
            if (comp.rollerType) specRows.push(["Roller / Hinges", comp.rollerType]);
            if (comp.additionalAccess) specRows.push(["Additional Accessories", comp.additionalAccess]);
            if (comp.remarks) specRows.push(["Remarks", comp.remarks]);

            return (
              <div
                key={comp.id}
                className="print-break-inside-avoid border rounded-lg overflow-hidden"
                style={{ borderColor: theme.border }}
              >
                <div
                  className="border-b px-4 py-2 flex items-center justify-between"
                  style={{ backgroundColor: theme.bandBg, borderColor: theme.border }}
                >
                  <span className="font-bold text-sm" style={{ color: theme.primary }}>
                    #{idx + 1} &nbsp; {comp.name}
                  </span>
                  <span
                    className="text-xs font-bold uppercase"
                    style={{ color: theme.locationText }}
                  >
                    {comp.location || comp.categoryName}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Left Drawing */}
                  <div
                    className="md:col-span-5 p-4 border-b md:border-b-0 md:border-r bg-slate-50/40"
                    style={{ borderColor: theme.border }}
                  >
                    <QuotationCadViewer
                      widthMm={comp.widthMm}
                      heightMm={comp.heightMm}
                      drawingType={comp.drawingType}
                      drawingConfigJson={comp.drawingConfigJson}
                      customImageUrl={comp.customImageUrl}
                      profileColour={quotation.profileColour || comp.profileColour || null}
                      location={comp.location}
                      code={comp.code}
                    />
                  </div>

                  {/* Right Spec Table */}
                  <div className="md:col-span-7 divide-y divide-slate-200 text-xs">
                    {specRows.map(([label, val, highlight], rIdx) => (
                      <div
                        key={rIdx}
                        style={
                          highlight
                            ? { backgroundColor: theme.highlightBg, color: theme.primary }
                            : undefined
                        }
                        className={`grid grid-cols-12 px-3 py-1.5 ${highlight
                            ? "font-bold"
                            : rIdx % 2 === 1
                              ? "bg-slate-50/70"
                              : "bg-white"
                          }`}
                      >
                        <div className="col-span-5 text-slate-600 font-semibold">
                          {label}
                        </div>
                        <div className="col-span-7 text-[#252820]">{val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Product-Wise Item Pricing & Additional Charges */}
                {(() => {
                  const compItems = parseAdditionalItemsJson(
                    comp.pricingItemsJson,
                    comp.sqFtPerUnit
                  );
                  const compSub = getCategorySubtotals(compItems);
                  return (
                    <div className="border-t" style={{ borderColor: theme.border }}>
                      <div
                        className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider"
                        style={{ backgroundColor: theme.bandBg, color: theme.primary }}
                      >
                        <span>
                          Item-wise Pricing &amp; Additional Charges — {comp.name}
                        </span>
                        <span className="font-mono">
                          Product Total: {formatINR(compSub.total)}
                        </span>
                      </div>
                      {compItems.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-slate-500 bg-white">
                          No pricing items selected for this product ({formatINR(0)}).
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr
                                className="border-b text-[10px] uppercase"
                                style={{
                                  backgroundColor: theme.softBg,
                                  borderColor: theme.border,
                                  color: theme.primary,
                                }}
                              >
                                <th className="py-1.5 px-3 text-left w-10">No.</th>
                                <th className="py-1.5 px-3 text-left">Description</th>
                                <th className="py-1.5 px-3 text-center w-16">Unit</th>
                                <th className="py-1.5 px-3 text-right w-24">Std Rate</th>
                                <th className="py-1.5 px-3 text-right w-24">Final Rate</th>
                                <th className="py-1.5 px-3 text-center w-14">Qty</th>
                                <th className="py-1.5 px-3 text-right w-28">Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                              {ADDITIONAL_ITEM_CATEGORIES.map((cat) => {
                                const catItems = compItems.filter(
                                  (it) => it.categoryKey === cat.key
                                );
                                if (catItems.length === 0) return null;
                                const catSub = catItems.reduce(
                                  (s, it) => s + Number(it.amount || 0),
                                  0
                                );
                                return (
                                  <React.Fragment key={cat.key}>
                                    <tr style={{ backgroundColor: theme.softBg }}>
                                      <td
                                        colSpan={7}
                                        className="py-1 px-3 text-[10px] font-bold uppercase tracking-wider"
                                        style={{ color: theme.primary }}
                                      >
                                        {cat.title}
                                      </td>
                                    </tr>
                                    {catItems.map((item) => (
                                      <tr key={item.id}>
                                        <td className="py-1.5 px-3 font-mono font-bold text-slate-600">
                                          {item.itemNo}
                                        </td>
                                        <td className="py-1.5 px-3 text-[#252820] font-medium">
                                          <div>{item.description}</div>
                                          {item.unit === "Sq.Ft." && item.billableAreaSqFt !== null && (
                                            <div className="text-[10px] text-slate-500 font-mono">
                                              Area: {item.billableAreaSqFt} Sq.Ft.
                                            </div>
                                          )}
                                        </td>
                                        <td className="py-1.5 px-3 text-center text-slate-600 font-semibold">
                                          {item.unit}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono text-slate-500">
                                          {item.standardRate !== null
                                            ? formatINR(item.standardRate)
                                            : "—"}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-semibold text-[#252820]">
                                          {formatINR(item.finalRate)}
                                        </td>
                                        <td className="py-1.5 px-3 text-center font-mono font-semibold">
                                          {item.quantity}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-mono font-bold text-[#252820]">
                                          {formatINR(item.amount)}
                                        </td>
                                      </tr>
                                    ))}
                                    <tr className="bg-slate-50/80 border-t border-slate-200">
                                      <td
                                        colSpan={6}
                                        className="py-1 px-3 text-right text-[10px] font-semibold text-slate-600"
                                      >
                                        {cat.title} Subtotal
                                      </td>
                                      <td className="py-1 px-3 text-right font-mono font-bold text-[#252820]">
                                        {formatINR(catSub)}
                                      </td>
                                    </tr>
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                            <tfoot>
                              <tr
                                className="border-t font-bold"
                                style={{
                                  backgroundColor: theme.softBg,
                                  borderColor: theme.border,
                                }}
                              >
                                <td
                                  colSpan={6}
                                  className="py-2 px-3 text-right text-[#252820]"
                                >
                                  Product Total ({compItems.length} items)
                                </td>
                                <td
                                  className="py-2 px-3 text-right font-mono"
                                  style={{ color: theme.primary }}
                                >
                                  {formatINR(compSub.total)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })}

          {/* Selected Additional Items Table */}
          {additionalItems.length > 0 && (
            <div
              className="print-break-inside-avoid border rounded-lg overflow-hidden"
              style={{ borderColor: theme.border }}
            >
              <div
                className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-white"
                style={{ backgroundColor: theme.primary }}
              >
                Item-wise Pricing &amp; Additional Charges
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr
                      className="border-b text-[10px] uppercase"
                      style={{ backgroundColor: theme.bandBg, borderColor: theme.border, color: theme.primary }}
                    >
                      <th className="py-2 px-3 text-left w-12">No.</th>
                      <th className="py-2 px-3 text-left">Description</th>
                      <th className="py-2 px-3 text-center w-16">Unit</th>
                      <th className="py-2 px-3 text-right w-28">Standard Rate</th>
                      <th className="py-2 px-3 text-right w-28">Final Rate</th>
                      <th className="py-2 px-3 text-center w-16">Qty</th>
                      <th className="py-2 px-3 text-right w-28">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {ADDITIONAL_ITEM_CATEGORIES.map((cat) => {
                      const catItems = additionalItems.filter((it) => it.categoryKey === cat.key);
                      if (catItems.length === 0) return null;
                      const catSubtotal = catItems.reduce((s, it) => s + Number(it.amount || 0), 0);
                      return (
                        <React.Fragment key={cat.key}>
                          <tr style={{ backgroundColor: theme.softBg }}>
                            <td
                              colSpan={7}
                              className="py-1.5 px-3 text-[11px] font-bold uppercase tracking-wider"
                              style={{ color: theme.primary }}
                            >
                              {cat.title}
                            </td>
                          </tr>
                          {catItems.map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 px-3 font-mono font-bold text-slate-600">
                                {item.itemNo}
                              </td>
                              <td className="py-2 px-3 text-[#252820] font-medium">
                                {item.description}
                              </td>
                              <td className="py-2 px-3 text-center text-slate-600 font-semibold">
                                {item.unit}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-500">
                                {item.standardRate !== null ? formatINR(item.standardRate) : "—"}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-[#252820]">
                                {formatINR(item.finalRate)}
                              </td>
                              <td className="py-2 px-3 text-center font-mono font-semibold">
                                {item.quantity}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#252820]">
                                {formatINR(item.amount)}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-slate-50/80 border-t border-slate-200">
                            <td colSpan={6} className="py-1.5 px-3 text-right text-[11px] font-semibold text-slate-600">
                              {cat.title} Subtotal
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono font-bold text-[#252820]">
                              {formatINR(catSubtotal)}
                            </td>
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr
                      className="border-t font-bold"
                      style={{ backgroundColor: theme.softBg, borderColor: theme.border }}
                    >
                      <td colSpan={6} className="py-2 px-3 text-right text-[#252820]">
                        Additional Items Subtotal
                      </td>
                      <td className="py-2 px-3 text-right font-mono" style={{ color: theme.primary }}>
                        {formatINR(additionalItemsTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Quote Total Summary */}
          <div className="print-break-inside-avoid pt-4 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div
              className="md:col-span-7 border rounded-lg p-4 text-xs space-y-2"
              style={{ backgroundColor: theme.softBg, borderColor: theme.border }}
            >
              <div className="font-bold uppercase" style={{ color: theme.primary }}>
                Terms &amp; Conditions
              </div>
              <div className="whitespace-pre-line text-slate-600 leading-relaxed">
                {quotation.termsText || `Standard ${displayCompanyName} terms apply.`}
              </div>
            </div>

            <div
              className="md:col-span-5 border rounded-lg overflow-hidden"
              style={{ borderColor: theme.border }}
            >
              <div
                className="text-white px-4 py-2 text-xs font-bold uppercase tracking-wider"
                style={{ backgroundColor: theme.primary }}
              >
                Quote Total
              </div>
              <div className="divide-y divide-slate-200 text-xs">
                <div className="px-4 py-2 flex justify-between">
                  <span className="text-slate-600">No. of Components</span>
                  <span className="font-bold">{quotation.totalComponents} Pcs</span>
                </div>
                {quotation.components.map((c, cIdx) => (
                  <div key={c.id} className="px-4 py-1.5 flex justify-between bg-slate-50/60">
                    <span className="text-slate-600 truncate pr-2">
                      #{cIdx + 1} {c.name}
                    </span>
                    <span className="font-mono font-semibold text-[#252820] shrink-0">
                      {formatINR(c.totalValue)}
                    </span>
                  </div>
                ))}
                <div className="px-4 py-2 flex justify-between">
                  <span className="text-slate-600">Total Project Cost</span>
                  <span className="font-bold">{formatINR(quotation.subtotal)}</span>
                </div>
                {quotation.discountAmount > 0 && (
                  <div className="px-4 py-2 flex justify-between text-rose-600">
                    <span>Discount</span>
                    <span>- {formatINR(quotation.discountAmount)}</span>
                  </div>
                )}
                {quotation.transportCharges > 0 && (
                  <div className="px-4 py-2 flex justify-between">
                    <span>Transportation</span>
                    <span>{formatINR(quotation.transportCharges)}</span>
                  </div>
                )}
                {quotation.installationCharges > 0 && (
                  <div className="px-4 py-2 flex justify-between">
                    <span>Installation</span>
                    <span>{formatINR(quotation.installationCharges)}</span>
                  </div>
                )}
                {quotation.otherCharges > 0 && (
                  <div className="px-4 py-2 flex justify-between">
                    <span>Other Charges</span>
                    <span>{formatINR(quotation.otherCharges)}</span>
                  </div>
                )}
                {additionalItemsTotal > 0 && (
                  <div className="px-4 py-2 flex justify-between">
                    <span>Item-wise Additional Charges</span>
                    <span>{formatINR(additionalItemsTotal)}</span>
                  </div>
                )}
                <div className="px-4 py-2 flex justify-between">
                  <span className="text-slate-600">
                    GST ({quotation.gstPercent}%)
                  </span>
                  <span className="font-semibold">{formatINR(quotation.gstAmount)}</span>
                </div>
                <div
                  className="px-4 py-3 text-white flex justify-between items-center text-sm font-bold"
                  style={{ backgroundColor: theme.primary }}
                >
                  <span>GRAND TOTAL</span>
                  <span style={{ color: theme.grandTotalAccentText }}>
                    {formatINR(quotation.grandTotal)}
                  </span>
                </div>

                {quotation.totalPurchaseCost !== undefined && (
                  <div
                    className="border-t p-4 print:hidden"
                    style={{ backgroundColor: theme.softBg, borderColor: theme.border }}
                  >
                    <div
                      className="flex items-center justify-between mb-2 pb-2 border-b"
                      style={{ borderColor: theme.border }}
                    >
                      <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: theme.primary }}
                      >
                        Internal Financial Summary
                      </span>
                      <span
                        className="text-[9px] font-bold px-2 py-0.5 rounded uppercase"
                        style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                      >
                        CONFIDENTIAL
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#73786D]">Total Selling Value:</span>
                        <span className="font-mono font-bold text-[#252820]">
                          {formatINR(quotation.subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#73786D]">Total Purchase Cost:</span>
                        <span className="font-mono font-bold text-[#252820]">
                          {formatINR(quotation.totalPurchaseCost)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-[#E2E5DC]">
                        <span className="font-bold text-[#252820]">Total Gross Profit:</span>
                        <span
                          className={`font-mono font-bold ${
                            (quotation.totalGrossProfit ?? 0) >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {formatINR(quotation.totalGrossProfit ?? 0)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-bold text-[#252820]">Overall Profit Margin:</span>
                        <span
                          className={`font-mono font-bold ${
                            (quotation.overallProfitMargin ?? 0) >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {(quotation.overallProfitMargin ?? 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Instruction Notice Banner */}
      {whatsAppNotice && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-white border-2 border-[#25D366] rounded-xl shadow-2xl p-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[#25D366]/15 text-[#25D366] flex items-center justify-center shrink-0">
              <WhatsAppIcon className="w-5 h-5 text-[#25D366]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#252820]">Quotation PDF Downloaded</h4>
                <button
                  onClick={() => setWhatsAppNotice(null)}
                  className="text-slate-400 hover:text-slate-600 text-sm leading-none"
                  title="Dismiss"
                >
                  ×
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                WhatsApp opened for <strong className="text-[#252820]">{whatsAppNotice.customerName}</strong> (+{whatsAppNotice.phone}).
              </p>
              <div className="mt-2 text-xs font-semibold text-[#5D7043] bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                <span>📎</span> Please attach the downloaded quotation PDF and press <strong>Send</strong>.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Error Toast */}
      {whatsAppError && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md bg-white border-2 border-rose-300 rounded-xl shadow-2xl p-4 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-rose-700">WhatsApp Error</h4>
                <button
                  onClick={() => setWhatsAppError(null)}
                  className="text-slate-400 hover:text-slate-600 text-sm leading-none"
                  title="Dismiss"
                >
                  ×
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-1">{whatsAppError}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

