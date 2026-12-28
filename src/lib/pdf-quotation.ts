import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";
import React from "react";
import { TechnicalDrawingSvgCore } from "@/components/TechnicalDrawingSvgCore";
import { drawSvgToPdfKit, renderReactElementToSvg } from "./svg-to-pdfkit";
import { readStoredFile } from "./file-storage";
import {
  DrawingPanelConfig,
  computeVentilationFanMetrics,
  getProductFrameDepthMm,
  inferPanelMaterial,
  isFreeformLayout,
  parseDrawingConfig,
  resolveProfileColors,
} from "./drawing-types";
import { formatDate, formatNumber } from "./format";
import { resolveQuotationTheme } from "./quotation-theme";
import {
  ADDITIONAL_ITEM_CATEGORIES,
  parseAdditionalItemsJson,
  sumAdditionalItemsTotal,
} from "./quotation-additional-items";

function pdfMoney(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  return `INR ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isNaN(num) ? 0 : num)}`;
}

export interface PdfQuotationData {
  quotationNumber: string;
  quotationDate: Date | string;
  validUntil?: Date | string | null;
  referenceNumber?: string | null;
  salesperson?: string | null;
  profileColour?: string | null;
  companyBrand?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerAddress?: string | null;
  siteName?: string | null;
  siteLocation: string;
  siteContactPerson?: string | null;
  siteContactNumber?: string | null;
  referredBy?: string | null;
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
  taxableAmount: number;
  gstAmount: number;
  grandTotal: number;
  additionalItemsJson?: string | null;
  termsText?: string | null;
  customer?: {
    name: string;
    contactPerson: string;
    mobile: string;
    email?: string | null;
    billingAddress: string;
    city?: string | null;
    state?: string | null;
    gstNumber?: string | null;
  } | null;
  project?: {
    name: string;
    siteName?: string | null;
    siteAddress?: string | null;
  } | null;
  components: Array<{
    code: string;
    name: string;
    location: string;
    categoryName: string;
    brandName?: string | null;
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
}

export interface PdfCompanyData {
  companyKey?: string | null;
  companyName: string;
  tagline: string;
  website: string;
  email: string;
  phone: string;
  address: string;
  gstNumber: string;
  logoUrl?: string | null;
  defaultTermsText?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankIfsc?: string | null;
  branchName?: string | null;
  pdfHeaderLogoUrl?: string | null;
  pdfCompanyName?: string | null;
  pdfCompanyAddress?: string | null;
  pdfFooterText?: string | null;
  authorizedSignatory?: string | null;
  signatureImageUrl?: string | null;
  stampImageUrl?: string | null;
  pdfPrimaryColor?: string | null;
}

export async function generateQuotationPdfBuffer(
  quotation: PdfQuotationData,
  company: PdfCompanyData
): Promise<Buffer> {
  // Preload PostgreSQL/disk stored assets so PDFKit works in serverless environments
  const assetCache = new Map<string, Buffer>();
  const candidateUrls = [
    company.logoUrl,
    company.pdfHeaderLogoUrl,
    company.signatureImageUrl,
    company.stampImageUrl,
    ...quotation.components.map((c) => c.customImageUrl),
  ].filter((u): u is string => Boolean(u && typeof u === "string"));

  await Promise.all(
    Array.from(new Set(candidateUrls)).map(async (rawUrl) => {
      const cleanUrl = rawUrl.split("?")[0];
      const safeName = path.basename(decodeURIComponent(cleanUrl));
      if (!safeName) return;
      if (cleanUrl.startsWith("/api/cad-files/")) {
        const found = await readStoredFile(
          `cad-uploads/${safeName}`,
          path.join(process.cwd(), "storage", "cad-uploads", safeName)
        );
        if (found) assetCache.set(cleanUrl, found.data);
      } else if (cleanUrl.startsWith("/api/uploads/") || cleanUrl.startsWith("/uploads/")) {
        const found = await readStoredFile(
          `uploads/${safeName}`,
          path.join(process.cwd(), "public", "uploads", safeName)
        );
        if (found) assetCache.set(cleanUrl, found.data);
      }
    })
  );

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 32, bottom: 15, left: 32, right: 32 },
      bufferPages: true,
      info: {
        Title: `Quotation ${quotation.quotationNumber} - ${company.companyName}`,
        Author: company.companyName,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    const PAGE_W = 595.28;
    const PAGE_H = 841.89;
    const MARGIN = 32;
    const CONTENT_W = PAGE_W - MARGIN * 2; // 531.28

    const theme = resolveQuotationTheme(quotation.companyBrand, company);
    const isNational = theme.isNational;

    const NAVY = isNational ? theme.primary : "#465633";
    const ACCENT = theme.accent;
    const BAND_BG = isNational ? "#EFF6FF" : "#E9EDE3";
    const SLATE_DARK = isNational ? "#0F172A" : "#252820";
    const SLATE_MID = isNational ? "#475569" : "#73786D";
    const SLATE_LIGHT = isNational ? "#F8FAFC" : "#F6F7F3";
    const BORDER = isNational ? "#CBD5E1" : "#E2E5DC";

    const displayCompanyName = company.pdfCompanyName || company.companyName || (isNational ? "NATIONAL" : "ELITETRADING");
    const displayCompanyAddress = company.pdfCompanyAddress || company.address || "";
    const displayLogoUrl = company.pdfHeaderLogoUrl || company.logoUrl || null;
    const companyInitials = isNational ? "NT" : "ET";

    const custName = quotation.customerName || quotation.customer?.name || "Direct Customer";
    const custPhone = quotation.customerPhone || quotation.customer?.mobile || "";
    const custAddress = quotation.customerAddress || quotation.customer?.billingAddress || "";
    const quotationProfileColour =
      quotation.profileColour ||
      quotation.components.find((c) => c.profileColour)?.profileColour ||
      null;

    const drawAssetImage = (imgUrl: string | null | undefined, x: number, y: number, w: number, h: number): boolean => {
      if (!imgUrl || imgUrl.endsWith(".svg")) return false;
      const cleanUrl = imgUrl.split("?")[0];
      const cached = assetCache.get(cleanUrl);
      if (cached) {
        try {
          doc.image(cached, x, y, { fit: [w, h] });
          return true;
        } catch {
          return false;
        }
      }
      const localPath = path.join(process.cwd(), "public", cleanUrl.replace(/^\//, ""));
      if (!fs.existsSync(localPath)) return false;
      try {
        doc.image(localPath, x, y, { fit: [w, h] });
        return true;
      } catch {
        return false;
      }
    };

    const drawHeader = () => {
      if (isNational) {
        // NATIONAL TEMPLATE HEADER: Clean white header with thick navy top stripe + right-aligned logo + gold rule
        doc.rect(MARGIN, 20, CONTENT_W, 6).fill(NAVY);
        doc.rect(MARGIN, 26, CONTENT_W, 2).fill(ACCENT);

        const logoDrawn = drawAssetImage(displayLogoUrl, PAGE_W - MARGIN - 54, 34, 48, 48);
        if (!logoDrawn) {
          doc.rect(PAGE_W - MARGIN - 52, 34, 44, 44).fillAndStroke(NAVY, ACCENT);
          doc
            .fillColor("#FFFFFF")
            .font("Helvetica-Bold")
            .fontSize(15)
            .text(companyInitials, PAGE_W - MARGIN - 52, 48, { width: 44, align: "center" });
        }

        doc
          .fillColor(NAVY)
          .font("Helvetica-Bold")
          .fontSize(17)
          .text(displayCompanyName.toUpperCase(), MARGIN, 34, { width: 320 });
        doc
          .fillColor(ACCENT)
          .font("Helvetica-Bold")
          .fontSize(8)
          .text(company.tagline || "", MARGIN, 54, { width: 320 });
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica")
          .fontSize(7.5)
          .text(
            [company.phone, company.email, company.website].filter(Boolean).join("  |  "),
            MARGIN,
            66,
            { width: 380 }
          )
          .text(`GSTIN: ${company.gstNumber || "-"}  |  ${displayCompanyAddress}`, MARGIN, 77, {
            width: 460,
            ellipsis: true,
          });

        // Quotation Metadata Bar
        const metaY = 92;
        doc.rect(MARGIN, metaY, CONTENT_W, 22).fill(NAVY);
        doc
          .fillColor("#FFFFFF")
          .font("Helvetica-Bold")
          .fontSize(9)
          .text(`QUOTATION NO: ${quotation.quotationNumber}`, MARGIN + 10, metaY + 6, { width: 220 });
        doc
          .fillColor("#FDE68A")
          .font("Helvetica-Bold")
          .fontSize(8)
          .text(`DATE: ${formatDate(quotation.quotationDate)}   |   STATUS: ${quotation.status.toUpperCase()}`, MARGIN + 230, metaY + 6, {
            width: CONTENT_W - 240,
            align: "right",
          });

        // Two-card Customer & Site Grid
        const infoY = 120;
        const cardW = (CONTENT_W - 10) / 2;
        doc.rect(MARGIN, infoY, cardW, 56).fillAndStroke(SLATE_LIGHT, BORDER);
        doc.rect(MARGIN + cardW + 10, infoY, cardW, 56).fillAndStroke(SLATE_LIGHT, BORDER);

        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(7.5).text("BILL TO / CUSTOMER", MARGIN + 8, infoY + 6);
        doc.fillColor(SLATE_DARK).font("Helvetica-Bold").fontSize(9).text(custName, MARGIN + 8, infoY + 17, { width: cardW - 16, ellipsis: true });
        doc.fillColor(SLATE_MID).font("Helvetica").fontSize(7.5);
        doc.text(custPhone ? `Mob: ${custPhone}` : "Direct Customer", MARGIN + 8, infoY + 29, { width: cardW - 16, ellipsis: true });
        doc.text(custAddress || "-", MARGIN + 8, infoY + 40, { width: cardW - 16, ellipsis: true });

        const rightCardX = MARGIN + cardW + 18;
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(7.5).text("SITE CONTACT & QUOTATION", rightCardX, infoY + 6);
        doc.fillColor(SLATE_DARK).font("Helvetica-Bold").fontSize(9).text(
          quotation.siteContactPerson
            ? `${quotation.siteContactPerson}${quotation.siteContactNumber ? ` (${quotation.siteContactNumber})` : ""}`
            : (quotation.salesperson || "-"),
          rightCardX,
          infoY + 17,
          { width: cardW - 16, ellipsis: true }
        );
        doc.fillColor(SLATE_MID).font("Helvetica").fontSize(7.5);
        doc.text(
          quotationProfileColour
            ? `Salesperson: ${quotation.salesperson || "-"}  |  Colour: ${quotationProfileColour}`
            : `Salesperson: ${quotation.salesperson || "-"}`,
          rightCardX,
          infoY + 29,
          { width: cardW - 16, ellipsis: true }
        );
        doc.text(quotation.remarks ? `Remarks: ${quotation.remarks}` : `Ref: ${quotation.referenceNumber || "-"}`, rightCardX, infoY + 40, { width: cardW - 16, ellipsis: true });

        return infoY + 64;
      }

      // ELITETRADING TEMPLATE HEADER
      doc.rect(MARGIN, 24, CONTENT_W, 64).fill(NAVY);

      const logoDrawn = drawAssetImage(displayLogoUrl, MARGIN + 10, 32, 48, 48);
      if (!logoDrawn) {
        doc.rect(MARGIN + 12, 34, 42, 42).lineWidth(1.5).stroke("#93c5fd");
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(16)
          .text(companyInitials, MARGIN + 12, 47, { width: 42, align: "center" });
      }

      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(16)
        .text(displayCompanyName.toUpperCase(), MARGIN + 64, 33);
      doc
        .fillColor("#cbd5e1")
        .font("Helvetica")
        .fontSize(8)
        .text(company.tagline || "", MARGIN + 64, 52);
      doc
        .fontSize(7.5)
        .text(
          [company.phone, company.email, company.website].filter(Boolean).join("  |  "),
          MARGIN + 64,
          64
        );
      doc.text(`GSTIN: ${company.gstNumber || "-"}`, MARGIN + 64, 75);

      doc
        .fillColor("#E9EDE3")
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("TECHNICAL QUOTATION", MARGIN + 340, 33, {
          width: 180,
          align: "right",
        });
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(13)
        .text(quotation.quotationNumber, MARGIN + 340, 45, {
          width: 180,
          align: "right",
        });
      doc
        .fillColor("#e2e8f0")
        .font("Helvetica")
        .fontSize(8)
        .text(`Date: ${formatDate(quotation.quotationDate)}`, MARGIN + 340, 63, {
          width: 180,
          align: "right",
        });
      doc.text(`Status: ${quotation.status}`, MARGIN + 340, 74, {
        width: 180,
        align: "right",
      });

      const infoY = 94;
      doc
        .rect(MARGIN, infoY, CONTENT_W, 54)
        .fill("#f8fafc")
        .strokeColor(BORDER)
        .lineWidth(0.75)
        .stroke();

      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .text("CUSTOMER DETAILS", MARGIN + 8, infoY + 6);
      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(custName, MARGIN + 8, infoY + 17, { width: 250, ellipsis: true });
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica")
        .fontSize(7.5)
        .text(
          custPhone ? `Mob: ${custPhone}` : "Direct Customer",
          MARGIN + 8,
          infoY + 29,
          { width: 250, ellipsis: true }
        );
      doc.text(custAddress || "-", MARGIN + 8, infoY + 40, { width: 250, ellipsis: true });

      doc
        .moveTo(MARGIN + 265, infoY + 6)
        .lineTo(MARGIN + 265, infoY + 48)
        .strokeColor(BORDER)
        .stroke();

      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .text("SITE CONTACT & QUOTATION", MARGIN + 274, infoY + 6);
      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(
          quotation.siteContactPerson
            ? `${quotation.siteContactPerson}${quotation.siteContactNumber ? ` (${quotation.siteContactNumber})` : ""}`
            : (quotation.salesperson || "-"),
          MARGIN + 274,
          infoY + 17,
          { width: 248, ellipsis: true }
        );
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica")
        .fontSize(7.5)
        .text(
          [
            `Salesperson: ${quotation.salesperson || "-"}`,
            `Ref: ${quotation.referenceNumber || "-"}`,
            quotationProfileColour ? `Colour: ${quotationProfileColour}` : null,
          ]
            .filter(Boolean)
            .join("  |  "),
          MARGIN + 274,
          infoY + 29,
          { width: 248, ellipsis: true }
        );
      if (quotation.remarks) {
        doc.text(`Remarks: ${quotation.remarks}`, MARGIN + 274, infoY + 40, {
          width: 248,
          ellipsis: true,
        });
      }

      return infoY + 62;
    };

    const drawVectorComponentDiagram = (
      comp: PdfQuotationData["components"][0],
      boxX: number,
      boxY: number,
      boxW: number,
      boxH: number
    ) => {
      // If custom CAD file or raster image exists, embed or render CAD reference
      if (comp.customImageUrl) {
        const cleanUrl = comp.customImageUrl.split("?")[0];
        const isCadUpload = cleanUrl.startsWith("/api/cad-files/");
        const localPath = isCadUpload
          ? path.join(process.cwd(), "storage", "cad-uploads", path.basename(cleanUrl))
          : path.join(process.cwd(), "public", cleanUrl.replace(/^\//, ""));
        const cachedBuf = assetCache.get(cleanUrl);
        const lowerUrl = cleanUrl.toLowerCase();
        const isRaster = lowerUrl.endsWith(".png") || lowerUrl.endsWith(".jpg") || lowerUrl.endsWith(".jpeg");

        if (lowerUrl.endsWith(".svg") && cachedBuf) {
          if (drawSvgToPdfKit(doc, cachedBuf.toString("utf8"), boxX + 8, boxY + 8, boxW - 16, boxH - 22)) {
            doc
              .fillColor(SLATE_DARK)
              .font("Helvetica-Bold")
              .fontSize(7.5)
              .text(`${comp.widthMm} mm (W) x ${comp.heightMm} mm (H)`, boxX, boxY + boxH - 14, {
                width: boxW,
                align: "center",
              });
            return;
          }
        }

        if (isRaster && (cachedBuf || fs.existsSync(localPath))) {
          try {
            doc.image(cachedBuf ?? localPath, boxX + 20, boxY + 18, {
              fit: [boxW - 30, boxH - 40],
              align: "center",
              valign: "center",
            });
            doc
              .fillColor(SLATE_DARK)
              .font("Helvetica-Bold")
              .fontSize(7.5)
              .text(`${comp.widthMm} mm (W) x ${comp.heightMm} mm (H)`, boxX, boxY + boxH - 14, {
                width: boxW,
                align: "center",
              });
            return;
          } catch {
            // fallback below
          }
        }

        if (isCadUpload) {
          const ext = path.extname(cleanUrl).replace(".", "").toUpperCase() || "CAD";
          doc
            .save()
            .roundedRect(boxX + 16, boxY + 18, boxW - 32, boxH - 40, 4)
            .lineWidth(0.8)
            .strokeColor("#CBD5E1")
            .fillAndStroke("#F8FAFC", "#CBD5E1")
            .restore();
          doc
            .fillColor("#5D7043")
            .font("Helvetica-Bold")
            .fontSize(9)
            .text(`CUSTOM ${ext} CAD DRAWING`, boxX + 20, boxY + boxH / 2 - 14, {
              width: boxW - 40,
              align: "center",
            });
          doc
            .fillColor(SLATE_DARK)
            .font("Helvetica")
            .fontSize(7.5)
            .text(path.basename(cleanUrl), boxX + 20, boxY + boxH / 2 + 2, {
              width: boxW - 40,
              align: "center",
            });
          doc
            .fillColor(SLATE_DARK)
            .font("Helvetica-Bold")
            .fontSize(7.5)
            .text(`${comp.widthMm} mm (W) x ${comp.heightMm} mm (H)`, boxX, boxY + boxH - 14, {
              width: boxW,
              align: "center",
            });
          return;
        }
      }

      const effectiveProfileColour = quotationProfileColour || comp.profileColour || null;

      // Single Source of Truth: render the exact TechnicalDrawingSvgCore SVG into PDFKit
      try {
        const svgMarkup = renderReactElementToSvg(
          React.createElement(TechnicalDrawingSvgCore, {
            widthMm: comp.widthMm,
            heightMm: comp.heightMm,
            drawingType: comp.drawingType,
            drawingConfigJson: comp.drawingConfigJson,
            profileColour: effectiveProfileColour,
            location: comp.location,
            code: comp.code,
            compact: false,
            activeViewTab: "ALL",
            svgOnly: true,
          })
        );
        if (drawSvgToPdfKit(doc, svgMarkup, boxX + 4, boxY + 4, boxW - 8, boxH - 8)) {
          return;
        }
      } catch (err) {
        console.error("SVG-to-PDF rendering fallback:", err);
      }

      const cfg = parseDrawingConfig(comp.drawingConfigJson, comp.drawingType, comp.widthMm);
      const { frameFill, frameStroke, sashFill } = resolveProfileColors(effectiveProfileColour, cfg.frameStyle);

      const drawPanelPatternPdf = (
        panel: DrawingPanelConfig,
        gx: number,
        gy: number,
        gw: number,
        gh: number,
        totalPanels: number,
        panelIdx: number
      ) => {
        if (!panel.pattern) return false;
        const cx = gx + gw / 2;
        const cy = gy + gh / 2;
        doc.save();

        if (panel.pattern === "STEPPED_DIAGONAL_L" || panel.pattern === "STEPPED_DIAGONAL_R") {
          doc.strokeColor("#1e293b").lineWidth(0.95);
          for (let ci = 1; ci <= 3; ci++) {
            const vx = gx + (ci * gw) / 4;
            doc.moveTo(vx, gy).lineTo(vx, gy + gh).stroke();
          }
          for (let colIdx = 0; colIdx < 4; colIdx++) {
            const cx1 = gx + (colIdx * gw) / 4;
            const cx2 = gx + ((colIdx + 1) * gw) / 4;
            const isLeftPattern = panel.pattern === "STEPPED_DIAGONAL_L";
            const slopeDown = isLeftPattern ? colIdx % 2 === 0 : colIdx % 2 === 1;
            const steps = 5;
            const stepH = gh / (steps + 0.5);
            const staggerOffset = (colIdx % 2) * (stepH * 0.45);
            for (let sIdx = 0; sIdx < steps; sIdx++) {
              const yTop = gy + staggerOffset + sIdx * stepH + 1.5;
              const yBot = yTop + stepH * 0.48;
              if (yBot > gy + gh - 1.5) continue;
              if (slopeDown) {
                doc.moveTo(cx1, yTop).lineTo(cx2, yBot).stroke();
              } else {
                doc.moveTo(cx1, yBot).lineTo(cx2, yTop).stroke();
              }
            }
          }
          if (totalPanels === 4 && panelIdx === 1) {
            doc.rect(gx + gw - 4.5, cy - 6, 3, 12).fillAndStroke("#cbd5e1", "#0f172a");
          }
          if (totalPanels === 4 && panelIdx === 2) {
            doc.rect(gx + 1.5, cy - 7, 3.2, 14).fill("#0f172a");
            doc.circle(gx + 3.1, cy + 3, 1).fill("#f59e0b");
          }
          doc.restore();
          return true;
        }

        if (panel.pattern === "CNC_HOURGLASS") {
          doc.strokeColor("#334155").lineWidth(0.6).fillColor("#94a3b8").fillOpacity(0.35);
          for (let colIdx = 0; colIdx < 3; colIdx++) {
            const colW = gw / 3;
            const cxCol = gx + colIdx * colW + colW / 2;
            const rowsCount = 10;
            const rowH = gh / rowsCount;
            for (let rIdx = 0; rIdx < rowsCount; rIdx++) {
              const ry = gy + rIdx * rowH + rowH * 0.15;
              const rh = rowH * 0.7;
              const rx = colW * 0.34;
              const waist = colW * 0.14;
              doc
                .moveTo(cxCol - rx, ry)
                .lineTo(cxCol + rx, ry)
                .lineTo(cxCol + waist, ry + rh / 2)
                .lineTo(cxCol + rx, ry + rh)
                .lineTo(cxCol - rx, ry + rh)
                .lineTo(cxCol - waist, ry + rh / 2)
                .closePath()
                .fillAndStroke("#94a3b8", "#334155");
            }
          }
          doc.restore();
          return true;
        }

        if (panel.pattern === "CHEVRON_WOOD") {
          doc.strokeColor("#1e293b").lineWidth(0.95);
          doc.moveTo(cx, gy).lineTo(cx, gy + gh).stroke();
          for (let rIdx = 0; rIdx < 10; rIdx++) {
            const rowH = gh / 10;
            const yTop = gy + rIdx * rowH + 1.2;
            const yMid = gy + rIdx * rowH + rowH / 2;
            const yBot = gy + (rIdx + 1) * rowH - 1.2;
            doc.moveTo(gx + 1.5, yTop).lineTo(cx - 1.2, yMid).lineTo(gx + 1.5, yBot).stroke();
            doc.moveTo(gx + gw - 1.5, yTop).lineTo(cx + 1.2, yMid).lineTo(gx + gw - 1.5, yBot).stroke();
          }
          doc.restore();
          return true;
        }

        if (panel.pattern === "MESH_TOP_METAL_BOTTOM") {
          doc.rect(gx, gy, gw, gh * 0.42).fillAndStroke("#f8fafc", "#334155");
          doc.strokeColor("#94a3b8").lineWidth(0.3);
          for (let mx = gx; mx < gx + gw; mx += 4) {
            doc.moveTo(mx, gy).lineTo(mx, gy + gh * 0.42).stroke();
          }
          for (let my = gy; my < gy + gh * 0.42; my += 4) {
            doc.moveTo(gx, my).lineTo(gx + gw, my).stroke();
          }
          doc.strokeColor("#2b2e33").lineWidth(1.1);
          for (let rIdx = 0; rIdx < 6; rIdx++) {
            const ly = gy + ((rIdx + 1) * (gh * 0.42)) / 7;
            doc.moveTo(gx, ly).lineTo(gx + gw, ly).stroke();
          }
          doc.rect(gx, gy + gh * 0.42, gw, gh * 0.08).fillAndStroke("#334155", "#0f172a");
          doc.rect(gx, gy + gh * 0.50, gw, gh * 0.50).fillAndStroke("#475569", "#1e293b");
          doc.strokeColor("#1e293b").lineWidth(0.8);
          for (let rIdx = 0; rIdx < 7; rIdx++) {
            const ly = gy + gh * 0.50 + ((rIdx + 1) * (gh * 0.50)) / 8;
            doc.moveTo(gx + 1.5, ly).lineTo(gx + gw - 1.5, ly).stroke();
          }
          doc.restore();
          return true;
        }

        if (
          panel.pattern === "GEO_PARQUET_1" ||
          panel.pattern === "GEO_PARQUET_2" ||
          panel.pattern === "GEO_PARQUET_3"
        ) {
          const blocks: Record<string, Array<[string, string]>> = {
            GEO_PARQUET_1: [
              ["H", "V"],
              ["V", "D2"],
              ["H", "V"],
              ["D1", "D2"],
              ["H", "V"],
              ["V", "D1"],
            ],
            GEO_PARQUET_2: [
              ["D1", "V"],
              ["H", "V"],
              ["V", "D2"],
              ["H", "V"],
              ["D1", "V"],
              ["H", "D1"],
            ],
            GEO_PARQUET_3: [
              ["H", "V"],
              ["D2", "D1"],
              ["V", "H"],
              ["D1", "V"],
              ["H", "V"],
              ["V", "D2"],
            ],
          };
          const grid = blocks[panel.pattern] || blocks.GEO_PARQUET_1;
          const bw = gw / 2;
          const bh = gh / 6;
          doc.strokeColor("#1e293b").lineWidth(0.75);
          doc.moveTo(gx + bw, gy).lineTo(gx + bw, gy + gh).stroke();
          grid.forEach((rowPair, rIdx) => {
            const by = gy + rIdx * bh;
            if (rIdx > 0) doc.moveTo(gx, by).lineTo(gx + gw, by).stroke();
            rowPair.forEach((kind, cIdx) => {
              const bx = gx + cIdx * bw;
              if (kind === "H") {
                for (let k = 1; k <= 3; k++) {
                  doc.moveTo(bx, by + (k * bh) / 4).lineTo(bx + bw, by + (k * bh) / 4).stroke();
                }
              } else if (kind === "V") {
                for (let k = 1; k <= 2; k++) {
                  doc.moveTo(bx + (k * bw) / 3, by).lineTo(bx + (k * bw) / 3, by + bh).stroke();
                }
              } else if (kind === "D1") {
                doc.moveTo(bx, by + bh * 0.5).lineTo(bx + bw * 0.5, by).stroke();
                doc.moveTo(bx, by + bh).lineTo(bx + bw, by).stroke();
                doc.moveTo(bx + bw * 0.5, by + bh).lineTo(bx + bw, by + bh * 0.5).stroke();
              } else {
                doc.moveTo(bx + bw * 0.5, by).lineTo(bx + bw, by + bh * 0.5).stroke();
                doc.moveTo(bx, by).lineTo(bx + bw, by + bh).stroke();
                doc.moveTo(bx, by + bh * 0.5).lineTo(bx + bw * 0.5, by + bh).stroke();
              }
            });
          });
          if (totalPanels === 3 && panelIdx === 1) {
            doc.rect(gx + 1.5, cy - 8, 3.2, 16).fill("#0f172a");
            doc.rect(gx + 2, cy - 2.5, 9, 2).fillAndStroke("#cbd5e1", "#0f172a");
          }
          doc.restore();
          return true;
        }

        if (
          panel.pattern === "CHEVRON_4P_OUTER_L" ||
          panel.pattern === "CHEVRON_4P_INNER_L" ||
          panel.pattern === "CHEVRON_4P_INNER_R" ||
          panel.pattern === "CHEVRON_4P_OUTER_R"
        ) {
          doc.strokeColor("#1e293b").lineWidth(0.85);
          for (let ci = 1; ci <= 2; ci++) {
            doc.moveTo(gx + (ci * gw) / 3, gy).lineTo(gx + (ci * gw) / 3, gy + gh).stroke();
          }
          for (let rIdx = 0; rIdx < 11; rIdx++) {
            const rowH = gh / 11;
            const yA = gy + rIdx * rowH + 1.5;
            const yB = yA + rowH * 0.85;
            if (yB > gy + gh - 1.5) continue;
            const x1 = gx;
            const x2 = gx + gw / 3;
            const x3 = gx + (2 * gw) / 3;
            const x4 = gx + gw;
            if (panel.pattern === "CHEVRON_4P_OUTER_L") {
              doc.moveTo(x1, yB).lineTo(x3, yA).stroke();
              doc.moveTo(x3, yA).lineTo(x4, yB).stroke();
            } else if (panel.pattern === "CHEVRON_4P_OUTER_R") {
              doc.moveTo(x1, yB).lineTo(x2, yA).stroke();
              doc.moveTo(x2, yA).lineTo(x4, yB).stroke();
            } else if (panel.pattern === "CHEVRON_4P_INNER_L") {
              doc.moveTo(x1, yA).lineTo(x3, yB).stroke();
              doc.moveTo(x3, yB).lineTo(x4, yA).stroke();
            } else {
              doc.moveTo(x1, yB).lineTo(x2, yA).stroke();
              doc.moveTo(x2, yB).lineTo(x4, yA).stroke();
            }
          }
          doc.restore();
          return true;
        }

        doc.restore();
        return false;
      };

      if (isFreeformLayout(cfg)) {
        const safeW = Math.max(100, Number(comp.widthMm) || 1800);
        const safeH = Math.max(100, Number(comp.heightMm) || 1500);
        const hasTopView =
          comp.drawingType.includes("TRACK") ||
          comp.drawingType.includes("SLIDING") ||
          comp.drawingType.includes("OPENABLE") ||
          comp.drawingType.includes("FIXED") ||
          Boolean(comp.track);
        const padL = 32;
        const padR = 12;
        const padT = 18;
        const padB = 14;
        const topViewBoxH = hasTopView ? Math.min(64, Math.max(48, boxH * 0.25)) : 0;
        const availW = boxW - padL - padR;
        const availH = boxH - padT - padB - (hasTopView ? topViewBoxH + 16 : 0);
        const aspect = Math.max(0.32, Math.min(3.2, safeW / safeH));
        let drawW = availW;
        let drawH = drawW / aspect;
        if (drawH > availH) {
          drawH = availH;
          drawW = drawH * aspect;
        }
        const startX = boxX + padL + (availW - drawW) / 2;
        const startY = boxY + padT + (availH - drawH) / 2;
        const frameT = cfg.frameStyle === "FRAMELESS" ? 2 : 5;
        const innerX = startX + frameT;
        const innerY = startY + frameT;
        const innerW = Math.max(14, drawW - frameT * 2);
        const innerH = Math.max(14, drawH - frameT * 2);

        doc.rect(startX, startY, drawW, drawH).fillAndStroke(frameFill, frameStroke);

        cfg.panels.forEach((p, pIdx) => {
          const px = innerX + ((p.xMm ?? 0) / safeW) * innerW;
          const py = innerY + ((p.yMm ?? 0) / safeH) * innerH;
          const pw = Math.max(4, ((p.widthMm ?? 400) / safeW) * innerW);
          const ph = Math.max(4, ((p.heightMm ?? 400) / safeH) * innerH);
          const sashT = 2.5;
          const mat = inferPanelMaterial(p);
          const fill =
            mat === "WOOD"
              ? "#e6c79c"
              : mat === "ALUMINIUM"
                ? "#cbd5e1"
                : mat === "UPVC_PANEL"
                  ? "#f1f5f9"
                  : mat === "MESH"
                    ? "#f8fafc"
                    : "#e0f2fe";
          const stroke = mat === "WOOD" ? "#7c4a1d" : "#64748b";

          doc.rect(px, py, pw, ph).lineWidth(0.8).fillAndStroke(sashFill, frameStroke);
          const gx = px + sashT;
          const gy = py + sashT;
          const gw = Math.max(4, pw - sashT * 2);
          const gh = Math.max(4, ph - sashT * 2);

          if (Array.isArray(p.sections) && p.sections.length > 0) {
            const pH = p.heightMm ?? safeH;
            const totalSecH = p.sections.reduce((s, sec) => s + (sec.heightMm || 0), 0) || pH;
            let sy = gy;
            for (const sec of p.sections) {
              const sh = Math.max(2, ((sec.heightMm || 100) / Math.max(pH, totalSecH)) * gh);
              const sf =
                sec.material === "WOOD"
                  ? "#e6c79c"
                  : sec.material === "ALUMINIUM"
                    ? "#cbd5e1"
                    : sec.material === "UPVC_PANEL"
                      ? "#f1f5f9"
                      : sec.material === "MESH"
                        ? "#f8fafc"
                        : "#e0f2fe";
              const ss = sec.material === "WOOD" ? "#7c4a1d" : "#334155";
              doc.rect(gx, sy, gw, sh).lineWidth(0.8).fillAndStroke(sf, ss);
              if (gw >= 26 && sh >= 12) {
                doc
                  .fillColor("#0f172a")
                  .font("Helvetica")
                  .fontSize(5)
                  .text(`${sec.label || ""} ${p.widthMm ?? 0}x${sec.heightMm}`, gx + 1, sy + sh / 2 - 3, {
                    width: gw - 2,
                    align: "center",
                  });
              }
              sy += sh;
            }
          } else {
            doc.rect(gx, gy, gw, gh).lineWidth(0.6).fillAndStroke(fill, stroke);
            const drewPattern = drawPanelPatternPdf(p, gx, gy, gw, gh, cfg.panels.length, pIdx);
            if (!drewPattern && p.kind === "FRENCH_DOOR") {
              const rows = p.rows || 4;
              const cols = p.cols || 2;
              doc.strokeColor("#1e293b").lineWidth(0.8);
              for (let r = 1; r < rows; r++) {
                doc.moveTo(gx, gy + (r * gh) / rows).lineTo(gx + gw, gy + (r * gh) / rows).stroke();
              }
              for (let c = 1; c < cols; c++) {
                doc.moveTo(gx + (c * gw) / cols, gy).lineTo(gx + (c * gw) / cols, gy + gh).stroke();
              }
            }
            if (pw >= 18 && ph >= 14) {
              doc.rect(px + pw / 2 - 12, py + ph / 2 - 7, 24, 14).fillOpacity(0.85).fill("#ffffff").fillOpacity(1);
              doc
                .fillColor("#0f172a")
                .font("Helvetica-Bold")
                .fontSize(6)
                .text(p.label, px + 2, py + ph / 2 - 5.5, { width: pw - 4, align: "center" });
              if (pw >= 28 && ph >= 22) {
                doc
                  .fillColor("#334155")
                  .font("Helvetica")
                  .fontSize(4.8)
                  .text(`${p.widthMm ?? 0}×${p.heightMm ?? 0}`, px + 1, py + ph / 2 + 1.5, {
                    width: pw - 2,
                    align: "center",
                  });
              }
            }
          }

          // Top width annotation for top-row panels
          if ((p.yMm ?? 0) < 10 && pw >= 16) {
            doc
              .fillColor("#475569")
              .font("Helvetica")
              .fontSize(5.5)
              .text(`${p.widthMm ?? 0}`, px, startY - 9, { width: pw, align: "center" });
          }
        });

        // Bottom Width Dimension Line
        const dimY = startY + drawH + 7;
        doc.strokeColor(NAVY).lineWidth(0.6);
        doc.moveTo(startX, startY + drawH + 1).lineTo(startX, dimY + 2).stroke();
        doc.moveTo(startX + drawW, startY + drawH + 1).lineTo(startX + drawW, dimY + 2).stroke();
        doc.moveTo(startX, dimY).lineTo(startX + drawW, dimY).stroke();
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(6.8).text(`${safeW} mm`, startX, dimY + 1.5, {
          width: drawW,
          align: "center",
        });

        // Left Height Dimension Line
        const dimX = startX - 8;
        doc.strokeColor(NAVY).lineWidth(0.6);
        doc.moveTo(startX - 2, startY).lineTo(dimX - 2, startY).stroke();
        doc.moveTo(startX - 2, startY + drawH).lineTo(dimX - 2, startY + drawH).stroke();
        doc.moveTo(dimX, startY).lineTo(dimX, startY + drawH).stroke();
        doc.save();
        doc.translate(dimX - 6, startY + drawH / 2);
        doc.rotate(-90);
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(6.8).text(`${safeH} mm`, -25, 0, { width: 50, align: "center" });
        doc.restore();

        doc.fillColor(SLATE_MID).font("Helvetica-Bold").fontSize(6).text(`FRONT ELEVATION (${cfg.viewSide || "INSIDE"} VIEW)`, boxX, dimY + 10, {
          width: boxW,
          align: "center",
        });
        return;
      }

      if (
        comp.drawingType === "VENTILATION_FAN" ||
        comp.drawingType === "VENTILATION" ||
        /ventilation/i.test(comp.name) ||
        cfg.hasSectionDimensions
      ) {
        const { safeW, safeH, topMm, bottomMm, fanMm, rightTopMm } =
          computeVentilationFanMetrics(comp.widthMm, comp.heightMm, cfg);

        const padL = 42;
        const padR = 12;
        const padT = 14;
        const padB = 36;
        const availW = boxW - padL - padR;
        const availH = boxH - padT - padB;
        const rawAspect = safeW / safeH;
        const aspect = Math.max(0.32, Math.min(3.2, rawAspect));

        let drawW = availW;
        let drawH = drawW / aspect;
        if (drawH > availH) {
          drawH = availH;
          drawW = drawH * aspect;
        }

        const startX = boxX + padL + (availW - drawW) / 2;
        const startY = boxY + padT + (availH - drawH) / 2;
        const frameT = 4.5;
        const barT = 4;

        const innerX = startX + frameT;
        const innerY = startY + frameT;
        const innerW = Math.max(14, drawW - frameT * 2);
        const innerH = Math.max(14, drawH - frameT * 2);

        const topH = Math.max(14, innerH * (topMm / safeH));
        const transomY = innerY + topH - barT / 2;
        const fanW = Math.max(14, innerW * (fanMm / safeW));
        const mullionX = innerX + fanW - barT / 2;

        const topPaneH = Math.max(10, transomY - innerY);
        const fanPaneW = Math.max(10, mullionX - innerX);
        const rightTopPaneX = mullionX + barT;
        const rightTopPaneW = Math.max(10, innerX + innerW - rightTopPaneX);
        const botPaneY = transomY + barT;
        const botPaneH = Math.max(12, innerY + innerH - botPaneY);

        // Outer Frame + Mitre corners
        doc.rect(startX, startY, drawW, drawH).fillAndStroke("#f1f5f9", "#1e293b");
        doc.strokeColor("#334155").lineWidth(0.5);
        doc.moveTo(startX, startY).lineTo(innerX, innerY).stroke();
        doc.moveTo(startX + drawW, startY).lineTo(innerX + innerW, innerY).stroke();
        doc.moveTo(startX, startY + drawH).lineTo(innerX, innerY + innerH).stroke();
        doc.moveTo(startX + drawW, startY + drawH).lineTo(innerX + innerW, innerY + innerH).stroke();

        // Top-Left: Exhaust Fan
        doc.rect(innerX, innerY, fanPaneW, topPaneH).fillAndStroke("#ffffff", "#334155");
        const fanCx = innerX + fanPaneW / 2;
        const fanCy = innerY + topPaneH / 2;
        const fanR = Math.max(5, Math.min(fanPaneW, topPaneH) * 0.42);
        doc.circle(fanCx, fanCy, fanR).fillAndStroke("#f8fafc", "#2563eb");
        doc.circle(fanCx, fanCy, fanR * 0.84).strokeColor("#64748b").lineWidth(0.5).stroke();

        for (let i = 0; i < 5; i++) {
          const a1 = ((i * 72 - 90) * Math.PI) / 180;
          const a2 = ((i * 72 - 52) * Math.PI) / 180;
          doc
            .moveTo(fanCx, fanCy)
            .lineTo(fanCx + Math.cos(a1) * fanR * 0.78, fanCy + Math.sin(a1) * fanR * 0.78)
            .lineTo(fanCx + Math.cos(a2) * fanR * 0.78, fanCy + Math.sin(a2) * fanR * 0.78)
            .closePath()
            .fillAndStroke("#cbd5e1", "#334155");
        }
        doc.circle(fanCx, fanCy, Math.max(2, fanR * 0.22)).fillAndStroke("#94a3b8", "#334155");

        // FAN badge & circled 2
        doc.rect(innerX + 2, innerY + 2, 16, 8).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.5).text("FAN", innerX + 2, innerY + 4, { width: 16, align: "center" });
        doc.circle(fanCx, innerY + 6.5, 4).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.2).text("2", fanCx - 3, innerY + 4.3, { width: 6, align: "center" });

        // Top-Right: Fixed Glass + (3)
        doc.rect(rightTopPaneX, innerY, rightTopPaneW, topPaneH).fillAndStroke("#bfe6f7", "#334155");
        const rtCx = rightTopPaneX + rightTopPaneW / 2;
        const rtCy = innerY + topPaneH / 2;
        doc.strokeColor("#64748b").lineWidth(0.6).moveTo(rtCx - 5, rtCy + 4).lineTo(rtCx + 5, rtCy + 4).stroke();
        doc.moveTo(rtCx, rtCy - 1).lineTo(rtCx, rtCy + 9).stroke();
        doc.circle(rtCx, rtCy - 5, 4).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.2).text("3", rtCx - 3, rtCy - 7.2, { width: 6, align: "center" });

        // Bottom: Fixed Glass F1 + (1)
        doc.rect(innerX, botPaneY, innerW, botPaneH).fillAndStroke("#bfe6f7", "#334155");
        const bCx = innerX + innerW / 2;
        const bCy = botPaneY + botPaneH / 2;
        doc.strokeColor("#64748b").lineWidth(0.7).moveTo(bCx - 6, bCy + 4).lineTo(bCx + 6, bCy + 4).stroke();
        doc.moveTo(bCx, bCy - 2).lineTo(bCx, bCy + 10).stroke();
        doc.circle(bCx, bCy - 6, 4.5).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.5).text("1", bCx - 3, bCy - 8.5, { width: 6, align: "center" });
        doc.rect(innerX + innerW - 16, botPaneY + botPaneH - 12, 13, 9).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.8).text("F1", innerX + innerW - 16, botPaneY + botPaneH - 9.5, { width: 13, align: "center" });

        // Mullion M1 & Transom T1
        doc.rect(mullionX, innerY, barT, topPaneH).fillAndStroke("#f1f5f9", "#334155");
        doc.rect(innerX, transomY, innerW, barT).fillAndStroke("#f1f5f9", "#334155");
        doc.rect(mullionX - 4, innerY + topPaneH / 2 - 4.5, barT + 8, 9).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.2).text("M1", mullionX - 4, innerY + topPaneH / 2 - 2.2, { width: barT + 8, align: "center" });
        doc.rect(innerX + innerW / 2 - 6, transomY - 2.5, 12, barT + 5).fillAndStroke("#ffffff", "#334155");
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(5.2).text("T1", innerX + innerW / 2 - 6, transomY - 0.5, { width: 12, align: "center" });

        // Left Sub-Height & Total Height Dimensions
        doc.strokeColor("#64748b").lineWidth(0.7);
        // Inner vertical line with tick marks
        doc.moveTo(startX - 12, startY).lineTo(startX - 12, transomY).stroke();
        doc.moveTo(startX - 15, startY).lineTo(startX - 9, startY).stroke();
        doc.moveTo(startX - 15, transomY).lineTo(startX - 9, transomY).stroke();

        doc.moveTo(startX - 12, transomY + barT).lineTo(startX - 12, startY + drawH).stroke();
        doc.moveTo(startX - 15, transomY + barT).lineTo(startX - 9, transomY + barT).stroke();
        doc.moveTo(startX - 15, startY + drawH).lineTo(startX - 9, startY + drawH).stroke();

        doc.save();
        doc.fillColor("#1e40af").font("Helvetica-Bold").fontSize(5.5);
        doc.rotate(-90, { origin: [startX - 15, startY + topH / 2] });
        doc.text(`Fan ${topMm}`, startX - 30, startY + topH / 2 - 3, { width: 30, align: "center" });
        doc.restore();

        doc.save();
        doc.fillColor("#0f766e").font("Helvetica-Bold").fontSize(5.5);
        doc.rotate(-90, { origin: [startX - 15, botPaneY + botPaneH / 2] });
        doc.text(`Glass ${bottomMm}`, startX - 32, botPaneY + botPaneH / 2 - 3, { width: 34, align: "center" });
        doc.restore();

        // Outer vertical line for Total Height
        doc.strokeColor("#1e293b").lineWidth(0.8);
        doc.moveTo(startX - 30, startY).lineTo(startX - 30, startY + drawH).stroke();
        doc.moveTo(startX - 33, startY).lineTo(startX - 27, startY).stroke();
        doc.moveTo(startX - 33, startY + drawH).lineTo(startX - 27, startY + drawH).stroke();
        doc.save();
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(6.5);
        doc.rotate(-90, { origin: [startX - 33, startY + drawH / 2] });
        doc.text(`Total ${safeH} mm`, startX - 52, startY + drawH / 2 - 3, { width: 44, align: "center" });
        doc.restore();

        // Bottom Sub-Width & Total Width Dimensions
        const dimY1 = startY + drawH + 8;
        const dimY2 = startY + drawH + 21;
        doc.strokeColor("#64748b").lineWidth(0.7);
        doc.moveTo(startX, dimY1).lineTo(mullionX, dimY1).stroke();
        doc.moveTo(startX, dimY1 - 2.5).lineTo(startX, dimY1 + 2.5).stroke();
        doc.moveTo(mullionX, dimY1 - 2.5).lineTo(mullionX, dimY1 + 2.5).stroke();

        doc.moveTo(mullionX + barT, dimY1).lineTo(startX + drawW, dimY1).stroke();
        doc.moveTo(mullionX + barT, dimY1 - 2.5).lineTo(mullionX + barT, dimY1 + 2.5).stroke();
        doc.moveTo(startX + drawW, dimY1 - 2.5).lineTo(startX + drawW, dimY1 + 2.5).stroke();

        doc.fillColor("#1e40af").font("Helvetica-Bold").fontSize(5.5);
        doc.text(`Fan ${fanMm}`, startX, dimY1 - 6, { width: Math.max(20, fanW), align: "center" });
        doc.fillColor("#0f766e").font("Helvetica-Bold").fontSize(5.5);
        doc.text(`Glass ${rightTopMm}`, rightTopPaneX, dimY1 - 6, { width: Math.max(20, rightTopPaneW), align: "center" });

        doc.strokeColor("#1e293b").lineWidth(0.8).moveTo(startX, dimY2).lineTo(startX + drawW, dimY2).stroke();
        doc.moveTo(startX, dimY2 - 3).lineTo(startX, dimY2 + 3).stroke();
        doc.moveTo(startX + drawW, dimY2 - 3).lineTo(startX + drawW, dimY2 + 3).stroke();
        doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(6.8);
        doc.text(`Total ${safeW} mm`, startX, dimY2 + 2, { width: drawW, align: "center" });

        doc.fillColor("#73786D").font("Helvetica-Bold").fontSize(5.5).text(
          `${cfg.viewSide || "INSIDE"} VIEW • Fan: ${fanMm}×${topMm} mm | Glass: ${rightTopMm}×${bottomMm} mm`,
          boxX,
          boxY + boxH - 8,
          { width: boxW, align: "center" }
        );
        return;
      }

      const padL = 28;
      const padR = 12;
      const padT = 16;
      const padB = 14;

      // Allocate space between Front/Inside View and Upper/Top View
      const hasTopView =
        comp.drawingType.includes("TRACK") ||
        comp.drawingType.includes("SLIDING") ||
        comp.drawingType.includes("OPENABLE") ||
        comp.drawingType.includes("FIXED") ||
        Boolean(comp.track);

      const topViewBoxH = hasTopView ? Math.min(68, Math.max(52, boxH * 0.26)) : 0;
      const frontAvailH = boxH - padT - padB - (hasTopView ? topViewBoxH + 16 : 0);
      const availW = boxW - padL - padR;

      const rawAspect = Math.max(100, comp.widthMm) / Math.max(100, comp.heightMm);
      const aspect = Math.max(0.35, Math.min(3.2, rawAspect));

      let drawW = availW;
      let drawH = drawW / aspect;
      if (drawH > frontAvailH) {
        drawH = frontAvailH;
        drawW = drawH * aspect;
      }

      const startX = boxX + padL + (availW - drawW) / 2;
      const startY = boxY + padT + (frontAvailH - drawH) / 2;
      const frameT = cfg.frameStyle === "FRAMELESS" ? 2 : 5;

      // Outer Frame
      doc
        .rect(startX, startY, drawW, drawH)
        .fillAndStroke(frameFill, frameStroke);

      const innerX = startX + frameT;
      const innerY = startY + frameT;
      const innerW = Math.max(14, drawW - frameT * 2);
      const innerH = Math.max(14, drawH - frameT * 2);

      const panels = cfg.panels || [];
      const totalRatio = panels.reduce((s, p) => s + (p.widthRatio || 1), 0) || 1;
      let cursorX = innerX;

      panels.forEach((panel, idx) => {
        const ratio = (panel.widthRatio || 1) / totalRatio;
        const pw = idx === panels.length - 1 ? innerX + innerW - cursorX : innerW * ratio;
        const sashT = 2.5;
        const panelMmW = panel.widthMm ?? Number(((comp.widthMm || 1800) * ratio).toFixed(0));

        // Individual panel width label above frame
        if (pw >= 16) {
          doc
            .fillColor("#475569")
            .font("Helvetica")
            .fontSize(5.5)
            .text(`${panelMmW}`, cursorX, startY - 9, { width: pw, align: "center" });
        }

        // Sash
        doc.rect(cursorX, innerY, pw, innerH).fillAndStroke(sashFill, frameStroke);

        const gx = cursorX + sashT;
        const gy = innerY + sashT;
        const gw = Math.max(6, pw - sashT * 2);
        const gh = Math.max(6, innerH - sashT * 2);
        const cx = gx + gw / 2;
        const cy = gy + gh / 2;

        // Glass / Material fill
        const mat = inferPanelMaterial(panel);
        const glassFill =
          mat === "WOOD"
            ? "#e6c79c"
            : mat === "ALUMINIUM"
              ? "#cbd5e1"
              : mat === "UPVC_PANEL"
                ? "#f1f5f9"
                : panel.kind === "SLIDE_MESH"
                  ? "#f8fafc"
                  : "#e0f2fe";
        doc
          .rect(gx, gy, gw, gh)
          .fillAndStroke(glassFill, "#64748b");

        const drewPattern = drawPanelPatternPdf(panel, gx, gy, gw, gh, panels.length, idx);

        // Mesh cross lines
        if (!drewPattern && panel.kind === "SLIDE_MESH") {
          doc.save();
          doc.strokeColor("#94a3b8").lineWidth(0.35);
          for (let mx = gx; mx < gx + gw; mx += 5) {
            doc.moveTo(mx, gy).lineTo(mx, gy + gh).stroke();
          }
          for (let my = gy; my < gy + gh; my += 5) {
            doc.moveTo(gx, my).lineTo(gx + gw, my).stroke();
          }
          doc.restore();
        }

        // Ventilation louvers
        if (!drewPattern && panel.kind === "VENTILATION") {
          const rows = panel.rows || 5;
          doc.strokeColor("#334155").lineWidth(0.7);
          for (let r = 1; r <= rows; r++) {
            const ly = gy + (r * gh) / (rows + 1);
            doc.moveTo(gx + 2, ly).lineTo(gx + gw - 2, ly - 2).stroke();
          }
        }

        // French Door Grid
        if (!drewPattern && panel.kind === "FRENCH_DOOR") {
          const rows = panel.rows || 4;
          const cols = panel.cols || 2;
          doc.strokeColor("#1e293b").lineWidth(0.9);
          for (let r = 1; r < rows; r++) {
            const ry = gy + (r * gh) / rows;
            doc.moveTo(gx, ry).lineTo(gx + gw, ry).stroke();
          }
          for (let c = 1; c < cols; c++) {
            const colX = gx + (c * gw) / cols;
            doc.moveTo(colX, gy).lineTo(colX, gy + gh).stroke();
          }
        }

        // Openable swing lines
        if (panel.kind === "OPENABLE_LEFT") {
          doc
            .save()
            .dash(3, { space: 2 })
            .strokeColor("#334155")
            .lineWidth(0.7)
            .moveTo(gx, gy)
            .lineTo(gx + gw, cy)
            .lineTo(gx, gy + gh)
            .stroke()
            .undash()
            .restore();
          doc.rect(gx + gw - 4, cy - 6, 2.5, 12).fillAndStroke("#0f172a", "#0f172a");
        } else if (panel.kind === "OPENABLE_RIGHT") {
          doc
            .save()
            .dash(3, { space: 2 })
            .strokeColor("#334155")
            .lineWidth(0.7)
            .moveTo(gx + gw, gy)
            .lineTo(gx, cy)
            .lineTo(gx + gw, gy + gh)
            .stroke()
            .undash()
            .restore();
          doc.rect(gx + 1.5, cy - 6, 2.5, 12).fillAndStroke("#0f172a", "#0f172a");
        } else if (panel.kind === "TILT_TURN") {
          doc
            .save()
            .dash(3, { space: 2 })
            .strokeColor("#334155")
            .lineWidth(0.7)
            .moveTo(gx, gy)
            .lineTo(gx + gw, cy)
            .lineTo(gx, gy + gh)
            .stroke()
            .strokeColor("#0284c7")
            .moveTo(gx, gy + gh)
            .lineTo(cx, gy)
            .lineTo(gx + gw, gy + gh)
            .stroke()
            .undash()
            .restore();
          doc.rect(gx + gw - 4, cy - 6, 2.5, 12).fillAndStroke("#0f172a", "#0f172a");
        } else if (panel.kind === "TOP_HUNG") {
          doc.rect(gx + gw * 0.2 - 3, gy - 1.5, 6, 2.5).fill("#1e293b");
          doc.rect(gx + gw * 0.8 - 3, gy - 1.5, 6, 2.5).fill("#1e293b");
          doc
            .save()
            .dash(3, { space: 2 })
            .strokeColor("#334155")
            .lineWidth(0.7)
            .moveTo(gx, gy)
            .lineTo(cx, gy + gh)
            .lineTo(gx + gw, gy)
            .stroke()
            .undash()
            .restore();
          doc.rect(cx - 6, gy + gh - 3, 12, 2.5).fill("#0f172a");
        } else if (panel.kind === "SHOWER_DOOR") {
          doc.rect(gx + gw - 3, gy + gh * 0.25 - 4, 3, 8).fill("#475569");
          doc.rect(gx + gw - 3, gy + gh * 0.75 - 4, 3, 8).fill("#475569");
          doc.strokeColor("#1e293b").lineWidth(1.8).moveTo(gx + 5, cy - 14).lineTo(gx + 5, cy + 14).stroke();
        } else if (panel.kind === "CORNER_POST") {
          doc.rect(cursorX, innerY, pw, innerH).fillAndStroke("#334155", "#0f172a");
          doc.strokeColor("#64748b").lineWidth(0.5).moveTo(cursorX, innerY).lineTo(cursorX + pw, innerY + innerH).stroke();
          doc.moveTo(cursorX + pw, innerY).lineTo(cursorX, innerY + innerH).stroke();
        }

        // Sliding direction arrow
        if (panel.slideDirection === "RIGHT" || panel.slideDirection === "BOTH") {
          const ay = cy + gh * 0.22;
          doc
            .strokeColor("#0f172a")
            .lineWidth(0.9)
            .moveTo(cx - gw * 0.2, ay)
            .lineTo(cx + gw * 0.22, ay)
            .stroke();
          doc
            .moveTo(cx + gw * 0.15, ay - 2.5)
            .lineTo(cx + gw * 0.22, ay)
            .lineTo(cx + gw * 0.15, ay + 2.5)
            .stroke();
        }
        if (panel.slideDirection === "LEFT" || panel.slideDirection === "BOTH") {
          const ay = cy + gh * 0.22;
          doc
            .strokeColor("#0f172a")
            .lineWidth(0.9)
            .moveTo(cx + gw * 0.2, ay)
            .lineTo(cx - gw * 0.22, ay)
            .stroke();
          doc
            .moveTo(cx - gw * 0.15, ay - 2.5)
            .lineTo(cx - gw * 0.22, ay)
            .lineTo(cx - gw * 0.15, ay + 2.5)
            .stroke();
        }

        // Panel Label (with subtle pill background so it stays crisp over patterns)
        doc.rect(cx - 9, cy - 5, 18, 10).fillOpacity(0.85).fill("#ffffff").fillOpacity(1);
        doc
          .fillColor("#0f172a")
          .font("Helvetica-Bold")
          .fontSize(7)
          .text(panel.label, cx - 9, cy - 3.5, { width: 18, align: "center" });

        cursorX += pw;
      });

      // Bottom Width Dimension Line for Front View
      const dimY = startY + drawH + 7;
      doc.strokeColor(NAVY).lineWidth(0.6);
      doc.moveTo(startX, startY + drawH + 1).lineTo(startX, dimY + 2).stroke();
      doc.moveTo(startX + drawW, startY + drawH + 1).lineTo(startX + drawW, dimY + 2).stroke();
      doc.moveTo(startX, dimY).lineTo(startX + drawW, dimY).stroke();

      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(6.8)
        .text(`${comp.widthMm} mm`, startX, dimY + 1.5, {
          width: drawW,
          align: "center",
        });

      // Left Height Dimension Line for Front View
      const dimX = startX - 8;
      doc.strokeColor(NAVY).lineWidth(0.6);
      doc.moveTo(startX - 2, startY).lineTo(dimX - 2, startY).stroke();
      doc.moveTo(startX - 2, startY + drawH).lineTo(dimX - 2, startY + drawH).stroke();
      doc.moveTo(dimX, startY).lineTo(dimX, startY + drawH).stroke();

      doc.save();
      doc.translate(dimX - 6, startY + drawH / 2);
      doc.rotate(-90);
      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(6.8)
        .text(`${comp.heightMm} mm`, -25, 0, { width: 50, align: "center" });
      doc.restore();

      // Front View Label
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica-Bold")
        .fontSize(6)
        .text(`${cfg.viewSide || "INSIDE"} VIEW`, boxX, dimY + 10, {
          width: boxW,
          align: "center",
        });

      // B. UPPER / TOP VIEW (Frame depth & Track / Sash Arrangement)
      if (hasTopView) {
        const topY = dimY + 22;
        const trackCount =
          cfg.trackCount ??
          (comp.drawingType.includes("4_TRACK")
            ? 4
            : comp.drawingType.includes("3_TRACK") || (comp.track && comp.track.includes("3 Track"))
              ? 3
              : comp.drawingType.includes("2_TRACK") || (comp.track && comp.track.includes("2 Track"))
                ? 2
                : 1);

        const frameDepthMm = cfg.frameDepthMm ?? getProductFrameDepthMm(comp.track, trackCount, cfg.frameStyle);
        const topH = Math.min(26, Math.max(16, topViewBoxH * 0.45));
        const topStartX = startX;
        const topW = drawW;

        // Outer Top-View Frame
        doc
          .rect(topStartX, topY, topW, topH)
          .fillAndStroke("#ffffff", "#1e293b");

        // End Caps
        doc.rect(topStartX, topY, 3, topH).fillAndStroke("#cbd5e1", "#1e293b");
        doc.rect(topStartX + topW - 3, topY, 3, topH).fillAndStroke("#cbd5e1", "#1e293b");

        // Tracks
        const trackSpacing = topH / (trackCount + 1);
        for (let t = 1; t <= trackCount; t++) {
          const ty = topY + t * trackSpacing;
          doc
            .strokeColor("#94a3b8")
            .lineWidth(0.5)
            .moveTo(topStartX + 3, ty)
            .lineTo(topStartX + topW - 3, ty)
            .stroke();
        }

        // Sliding Sash Segments on Tracks
        let tCursorX = topStartX + 4;
        panels.forEach((p, pIdx) => {
          const ratio = (p.widthRatio || 1) / totalRatio;
          const pw = pIdx === panels.length - 1 ? topStartX + topW - 4 - tCursorX : (topW - 8) * ratio;
          const assignedTrack =
            trackCount === 4
              ? (pIdx % 4) + 1
              : trackCount === 3
                ? (pIdx % 3) + 1
                : trackCount === 2
                  ? (pIdx % 2) + 1
                  : 1;
          const ty = topY + assignedTrack * trackSpacing;
          const isMesh = p.kind === "SLIDE_MESH";

          doc
            .rect(tCursorX, ty - 2, pw, 4)
            .fillAndStroke(isMesh ? "#f1f5f9" : sashFill, frameStroke);

          if (!isMesh) {
            // Glass centerline
            doc
              .strokeColor("#38bdf8")
              .lineWidth(0.7)
              .moveTo(tCursorX + 1, ty)
              .lineTo(tCursorX + pw - 1, ty)
              .stroke();
          }

          tCursorX += pw;
        });

        // Frame Depth Dimension on right
        doc.strokeColor("#64748b").lineWidth(0.5);
        doc.moveTo(topStartX + topW + 2, topY).lineTo(topStartX + topW + 6, topY).stroke();
        doc.moveTo(topStartX + topW + 2, topY + topH).lineTo(topStartX + topW + 6, topY + topH).stroke();
        doc.moveTo(topStartX + topW + 5, topY).lineTo(topStartX + topW + 5, topY + topH).stroke();
        doc
          .fillColor("#0f172a")
          .font("Helvetica-Bold")
          .fontSize(5.5)
          .text(`${frameDepthMm}mm`, topStartX + topW + 7, topY + topH / 2 - 3, {
            width: 32,
          });

        // Top View Label
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica-Bold")
          .fontSize(6)
          .text(
            trackCount > 1
              ? `TOP VIEW (${trackCount} TRACK - ${frameDepthMm}mm FRAME DEPTH)`
              : `TOP VIEW (FRAME DEPTH ${frameDepthMm}mm)`,
            boxX,
            topY + topH + 4,
            { width: boxW, align: "center" }
          );
      }
    };

    const drawComponentCard = (
      comp: PdfQuotationData["components"][0],
      index: number,
      startY: number
    ): number => {
      const splitMultiEntries = (label: string, raw?: string | null): Array<[string, string]> => {
        if (!raw || !raw.trim()) return [];
        const parts = raw
          .split(/\r?\n|\|\||;/)
          .map((s) => s.trim())
          .filter(Boolean);
        return parts.map((p) => [label, p]);
      };

      const compCfg = parseDrawingConfig(
        comp.drawingConfigJson,
        comp.drawingType,
        comp.widthMm
      );

      // Part 1A: Product Details
      const detailRows: Array<[string, string]> = [
        ["Name", comp.name || "-"],
        ["Size", `W = ${comp.widthMm.toFixed(2)}; H = ${comp.heightMm.toFixed(2)}`],
        ["Profile System", comp.profileSystem || "-"],
        ["Location", comp.location || "-"],
        ["Glass", comp.glassType || "-"],
        ["Quantity", `${comp.quantity} Pcs`],
      ];

      if (
        comp.drawingType === "VENTILATION_FAN" ||
        comp.drawingType === "VENTILATION" ||
        /ventilation/i.test(comp.name) ||
        compCfg.hasSectionDimensions
      ) {
        const vMetrics = computeVentilationFanMetrics(comp.widthMm, comp.heightMm, compCfg);
        detailRows.splice(2, 0, [
          "Sections",
          `Fan: ${vMetrics.fanMm}W × ${vMetrics.topMm}H | Glass: ${vMetrics.rightTopMm}W × ${vMetrics.bottomMm}H mm`,
        ]);
      }

      // Part 2: Profile
      const profileRows: Array<[string, string]> = [];
      if (comp.meshType?.trim()) profileRows.push(["MeshType", comp.meshType.trim()]);
      if (comp.track?.trim()) profileRows.push(["Track", comp.track.trim()]);
      if (comp.trackRi?.trim()) profileRows.push(["Track RI", comp.trackRi.trim()]);
      if (comp.slidingSash?.trim()) profileRows.push(["Sliding Sash", comp.slidingSash.trim()]);
      if (comp.slidingSashRi?.trim()) profileRows.push(["Sliding Sash RI", comp.slidingSashRi.trim()]);
      if (comp.flymeshSash?.trim()) profileRows.push(["Flymesh Sash", comp.flymeshSash.trim()]);
      if (comp.mullionRi?.trim()) profileRows.push(["Mullion RI", comp.mullionRi.trim()]);

      // Part 3: Accessories (supports multiple entries per field)
      const accessoryRows: Array<[string, string]> = [
        ...splitMultiEntries("Locking", comp.locking),
        ...splitMultiEntries("Handle color", comp.handleColour),
        ...splitMultiEntries("Handle Type", comp.handleType),
        ...splitMultiEntries("Lockable Espag", comp.lockableEspag),
        ...splitMultiEntries("Roller", comp.rollerType),
        ...splitMultiEntries("Additional Accessories", comp.additionalAccess),
        ...splitMultiEntries("Remarks", comp.remarks),
      ];

      const headerH = 24;
      const sectionBarH = 15;
      const leftW = Math.round(CONTENT_W * 0.40); // 40% left drawing section
      const rightX = MARGIN + leftW + 5;
      const rightW = CONTENT_W - leftW - 10; // 60% right spec column
      const labelColW = 98;
      const valColW = rightW - labelColW - 12;

      const measure2Col = (rows: Array<[string, string]>) =>
        rows.map(([label, value]) => {
          doc.font("Helvetica").fontSize(7.5);
          const textH = doc.heightOfString(value, { width: valColW });
          const rowH = Math.max(13.5, Math.ceil(textH) + 5);
          return { label, value, rowH };
        });

      const measuredDetails = measure2Col(detailRows);
      const measuredProfile = measure2Col(profileRows);
      const measuredAccessories = measure2Col(accessoryRows);

      const detailsH = sectionBarH + measuredDetails.reduce((s, r) => s + r.rowH, 0);
      const profileH =
        measuredProfile.length > 0
          ? 5 + sectionBarH + measuredProfile.reduce((s, r) => s + r.rowH, 0)
          : 0;
      const accessoriesH =
        measuredAccessories.length > 0
          ? 5 + sectionBarH + measuredAccessories.reduce((s, r) => s + r.rowH, 0)
          : 0;

      const totalRightH = detailsH + profileH + accessoriesH;
      const cardH = Math.max(260, headerH + totalRightH + 12);

      // Page break check — never split drawing from spec tables across pages
      let y = startY;
      if (y > 170 && y + cardH > PAGE_H - 42) {
        doc.addPage();
        y = drawHeader();
      }

      // Outer Card Border
      doc
        .rect(MARGIN, y, CONTENT_W, cardH)
        .fill("#ffffff")
        .strokeColor(BORDER)
        .lineWidth(0.85)
        .stroke();

      // Card Header Bar (Warm Ivory background + Dark Forest-Green text)
      doc.rect(MARGIN, y, CONTENT_W, headerH).fill(SLATE_LIGHT);
      doc
        .moveTo(MARGIN, y + headerH)
        .lineTo(MARGIN + CONTENT_W, y + headerH)
        .strokeColor(BORDER)
        .lineWidth(0.75)
        .stroke();

      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text(
          `#${index + 1} — ${comp.name}`,
          MARGIN + 10,
          y + 7,
          { width: 310, ellipsis: true }
        );

      doc
        .fillColor(ACCENT)
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(
          comp.location ? `LOCATION: ${comp.location.toUpperCase()}` : comp.categoryName.toUpperCase(),
          MARGIN + 320,
          y + 8,
          { width: CONTENT_W - 330, align: "right" }
        );

      // Vertical Divider between 40% Left Drawing and 60% Right Spec Column
      const bodyY = y + headerH;
      const bodyH = cardH - headerH;
      doc
        .moveTo(MARGIN + leftW, bodyY)
        .lineTo(MARGIN + leftW, y + cardH)
        .strokeColor(BORDER)
        .lineWidth(0.75)
        .stroke();

      // Left 40% Section: Centered Proportional Technical Drawing
      drawVectorComponentDiagram(comp, MARGIN + 6, bodyY + 6, leftW - 12, bodyH - 12);

      // Helper to render a Forest-Green Section Header Bar
      const drawSectionBar = (title: string, sy: number) => {
        doc.rect(rightX, sy, rightW, sectionBarH).fill(ACCENT);
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .text(title, rightX + 6, sy + 4, { width: rightW - 12 });
      };

      // Helper to render a 2-column wrapped specification table
      const draw2ColTable = (
        measured: Array<{ label: string; value: string; rowH: number }>,
        startRowY: number
      ): number => {
        const tableH = measured.reduce((s, r) => s + r.rowH, 0);
        let ty = startRowY;
        measured.forEach(({ label, value, rowH }, rIdx) => {
          doc.rect(rightX, ty, rightW, rowH).fill(rIdx % 2 === 1 ? "#f7f9f6" : "#ffffff");
          doc
            .fillColor(SLATE_MID)
            .font("Helvetica-Bold")
            .fontSize(7.2)
            .text(label, rightX + 5, ty + 3, { width: labelColW });
          doc
            .fillColor(SLATE_DARK)
            .font("Helvetica")
            .fontSize(7.5)
            .text(value, rightX + labelColW + 8, ty + 3, { width: valColW });

          doc
            .moveTo(rightX, ty + rowH)
            .lineTo(rightX + rightW, ty + rowH)
            .strokeColor(BORDER)
            .lineWidth(0.45)
            .stroke();
          ty += rowH;
        });

        // Outer border and vertical column divider
        doc
          .rect(rightX, startRowY, rightW, tableH)
          .strokeColor(BORDER)
          .lineWidth(0.55)
          .stroke();
        doc
          .moveTo(rightX + labelColW + 4, startRowY)
          .lineTo(rightX + labelColW + 4, startRowY + tableH)
          .strokeColor(BORDER)
          .lineWidth(0.45)
          .stroke();

        return ty;
      };

      // Right 60% Section: Three-Part Specification Layout
      let ry = bodyY + 6;

      // PART 1A: PRODUCT DETAILS
      drawSectionBar("PRODUCT DETAILS", ry);
      ry += sectionBarH;
      ry = draw2ColTable(measuredDetails, ry);

      // PART 2: PROFILE (hidden if empty)
      if (measuredProfile.length > 0) {
        ry += 5;
        drawSectionBar("PROFILE", ry);
        ry += sectionBarH;
        ry = draw2ColTable(measuredProfile, ry);
      }

      // PART 3: ACCESSORIES (hidden if empty)
      if (measuredAccessories.length > 0) {
        ry += 5;
        drawSectionBar("ACCESSORIES", ry);
        ry += sectionBarH;
        ry = draw2ColTable(measuredAccessories, ry);
      }

      return y + cardH + 10;
    };

    const drawLogoImage = (x: number, y: number, size: number): boolean => {
      return drawAssetImage(displayLogoUrl, x, y, size, size);
    };

    const drawIntroductionPage = () => {
      if (isNational) {
        // NATIONAL INTRO PAGE: Split white/navy header with right-aligned logo & gold accent
        doc.rect(0, 0, PAGE_W, 12).fill(NAVY);
        doc.rect(0, 12, PAGE_W, 3).fill(ACCENT);

        const drawn = drawLogoImage(PAGE_W - MARGIN - 66, 28, 64);
        if (!drawn) {
          doc.rect(PAGE_W - MARGIN - 62, 28, 58, 58).fillAndStroke(NAVY, ACCENT);
          doc
            .fillColor("#FFFFFF")
            .font("Helvetica-Bold")
            .fontSize(20)
            .text(companyInitials, PAGE_W - MARGIN - 62, 47, { width: 58, align: "center" });
        }

        doc
          .fillColor(NAVY)
          .font("Helvetica-Bold")
          .fontSize(22)
          .text(displayCompanyName.toUpperCase(), MARGIN, 28, { width: 390 });
        doc
          .fillColor(ACCENT)
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .text(company.tagline || "Fenestration Quotation Proposal", MARGIN, 55, { width: 390 });
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica")
          .fontSize(8.5)
          .text(
            [company.website ? `Web: ${company.website}` : "", company.email ? `Email: ${company.email}` : "", company.phone ? `Phone: ${company.phone}` : ""]
              .filter(Boolean)
              .join("   |   "),
            MARGIN,
            71,
            { width: 410 }
          )
          .text(
            `Address: ${displayCompanyAddress}${company.gstNumber ? `   |   GSTIN: ${company.gstNumber}` : ""}`,
            MARGIN,
            84,
            { width: 410 }
          );

        doc.moveTo(MARGIN, 118).lineTo(PAGE_W - MARGIN, 118).strokeColor(BORDER).lineWidth(1).stroke();

        // Two-card side-by-side Proposal & Customer Info
        let y = 136;
        const cardW = (CONTENT_W - 12) / 2;
        doc.rect(MARGIN, y, cardW, 102).fillAndStroke(SLATE_LIGHT, BORDER);
        doc.rect(MARGIN + cardW + 12, y, cardW, 102).fillAndStroke(SLATE_LIGHT, BORDER);

        doc.rect(MARGIN, y, cardW, 20).fill(NAVY);
        doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8.5).text("QUOTATION & SITE CONTACT", MARGIN + 10, y + 6);

        doc.fillColor(SLATE_MID).font("Helvetica-Bold").fontSize(8)
          .text("Quotation No:", MARGIN + 10, y + 28)
          .text("Date:", MARGIN + 10, y + 44)
          .text("Site Contact:", MARGIN + 10, y + 60)
          .text("Contact No:", MARGIN + 10, y + 76);

        doc.fillColor(SLATE_DARK).font("Helvetica-Bold").fontSize(8.5)
          .text(quotation.quotationNumber, MARGIN + 82, y + 28, { width: cardW - 92, ellipsis: true })
          .text(formatDate(quotation.quotationDate), MARGIN + 82, y + 44, { width: cardW - 92 })
          .text(quotation.siteContactPerson || "-", MARGIN + 82, y + 60, { width: cardW - 92, ellipsis: true });
        doc.font("Helvetica").fontSize(8).text(quotation.siteContactNumber || "-", MARGIN + 82, y + 76, { width: cardW - 92, ellipsis: true });

        const rx = MARGIN + cardW + 12;
        doc.rect(rx, y, cardW, 20).fill(ACCENT);
        doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8.5).text("CUSTOMER DETAILS", rx + 10, y + 6);

        doc.fillColor(SLATE_MID).font("Helvetica-Bold").fontSize(8)
          .text("Customer:", rx + 10, y + 28)
          .text("Phone:", rx + 10, y + 44)
          .text("Address:", rx + 10, y + 60);

        doc.fillColor(SLATE_DARK).font("Helvetica-Bold").fontSize(8.5)
          .text(custName, rx + 68, y + 28, { width: cardW - 78, ellipsis: true });
        doc.font("Helvetica").fontSize(8)
          .text(custPhone || "-", rx + 68, y + 44, { width: cardW - 78, ellipsis: true })
          .text(custAddress || "-", rx + 68, y + 60, { width: cardW - 78, height: 22, ellipsis: true });

        if (quotation.referredBy) {
          doc.fillColor(SLATE_MID).font("Helvetica-Bold").fontSize(8).text("Referred:", rx + 10, y + 84);
          doc.fillColor(SLATE_DARK).font("Helvetica").fontSize(8).text(quotation.referredBy, rx + 68, y + 84, { width: cardW - 78, ellipsis: true });
        }

        y += 120;
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(12).text(`Dear ${custName},`, MARGIN, y);
        y += 22;
        doc.fillColor(SLATE_DARK).font("Helvetica").fontSize(9.8).text(
          `Thank you for giving ${displayCompanyName} the opportunity to submit our technical & commercial proposal for your fenestration requirements. Please find enclosed the itemized specifications, technical drawings, and pricing schedule.`,
          MARGIN,
          y,
          { width: CONTENT_W, lineGap: 4 }
        );
        y = doc.y + 18;
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(10.5).text("Why Choose Our Systems:", MARGIN, y);
        y += 18;
        const nationalHighlights = [
          "Precision-engineered uPVC & Aluminium door and window profiles",
          "Superior thermal insulation, acoustic sealing, and weather resistance",
          "Multi-point locking hardware with galvanized steel reinforcement",
          "Dedicated fabrication quality checks and professional site installation",
        ];
        for (const pt of nationalHighlights) {
          doc.rect(MARGIN + 4, y + 3, 5, 5).fill(ACCENT);
          doc.fillColor(SLATE_DARK).font("Helvetica").fontSize(9.5).text(pt, MARGIN + 16, y, { width: CONTENT_W - 16 });
          y = doc.y + 7;
        }
        y += 20;
        doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(10.5).text(company.authorizedSignatory || "Authorized Signatory", MARGIN, y);
        doc.fillColor(SLATE_MID).font("Helvetica").fontSize(9).text(`For ${displayCompanyName}`, MARGIN, y + 15);
        return;
      }

      // ELITETRADING INTRO PAGE
      doc.rect(0, 0, PAGE_W, 130).fill(BAND_BG);
      doc
        .moveTo(MARGIN, 130)
        .lineTo(PAGE_W - MARGIN, 130)
        .strokeColor(ACCENT)
        .lineWidth(2)
        .stroke();

      // Logo
      const drawn = drawLogoImage(MARGIN, 34, 62);
      if (!drawn) {
        doc.rect(MARGIN, 34, 58, 58).fill(NAVY);
        doc
          .fillColor(BAND_BG)
          .font("Helvetica-Bold")
          .fontSize(20)
          .text(companyInitials, MARGIN, 53, { width: 58, align: "center" });
      }

      // Company Name & Contact Info
      const textX = MARGIN + 76;
      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(22)
        .text(displayCompanyName.toUpperCase(), textX, 34);

      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica")
        .fontSize(8.5)
        .text(company.website ? `Website: ${company.website}` : "", textX, 62)
        .text(
          [company.email ? `Email: ${company.email}` : "", company.phone ? `Phone: ${company.phone}` : ""]
            .filter(Boolean)
            .join("   |   "),
          textX,
          75
        )
        .text(
          `Address: ${displayCompanyAddress}`,
          textX,
          88,
          { width: CONTENT_W - 76 }
        );

      // Quotation Information Box
      let y = 154;
      doc
        .rect(MARGIN, y, CONTENT_W, 92)
        .fill("#FFFFFF")
        .strokeColor(BORDER)
        .lineWidth(1)
        .stroke();

      doc.rect(MARGIN, y, 4, 92).fill(ACCENT);

      doc
        .fillColor(ACCENT)
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text("PROPOSAL & QUOTATION REFERENCE", MARGIN + 14, y + 10);

      doc
        .fillColor(SLATE_MID)
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .text("Quotation Number:", MARGIN + 14, y + 28)
        .text("Date:", MARGIN + 280, y + 28)
        .text("Customer Name:", MARGIN + 14, y + 46)
        .text("Customer Phone:", MARGIN + 280, y + 46)
        .text("Customer Address:", MARGIN + 14, y + 64)
        .text("Site Contact:", MARGIN + 280, y + 64);

      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(quotation.quotationNumber, MARGIN + 105, y + 28, { width: 165 })
        .text(formatDate(quotation.quotationDate), MARGIN + 375, y + 28, { width: 145 })
        .text(custName, MARGIN + 105, y + 46, { width: 165, ellipsis: true });

      doc
        .font("Helvetica")
        .fontSize(8.5)
        .text(custPhone || "-", MARGIN + 375, y + 46, { width: 145, ellipsis: true })
        .text(custAddress || "-", MARGIN + 105, y + 64, {
          width: 165,
          height: 22,
          ellipsis: true,
        })
        .text(
          quotation.siteContactPerson
            ? `${quotation.siteContactPerson}${quotation.siteContactNumber ? ` (${quotation.siteContactNumber})` : ""}`
            : "-",
          MARGIN + 375,
          y + 64,
          { width: 145, ellipsis: true }
        );

      if (quotation.referredBy) {
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica-Bold")
          .fontSize(8.5)
          .text("Referred By:", MARGIN + 280, y + 78);
        doc
          .fillColor(SLATE_DARK)
          .font("Helvetica")
          .fontSize(8.5)
          .text(quotation.referredBy, MARGIN + 375, y + 78, { width: 145, ellipsis: true });
      }

      // Subtle Forest-Green Divider
      y += 110;
      doc
        .moveTo(MARGIN, y)
        .lineTo(MARGIN + 90, y)
        .strokeColor(ACCENT)
        .lineWidth(2.5)
        .stroke();
      doc
        .moveTo(MARGIN + 90, y)
        .lineTo(PAGE_W - MARGIN, y)
        .strokeColor(BORDER)
        .lineWidth(0.75)
        .stroke();

      y += 28;

      // Exact Introduction Letter Content (Left-aligned)
      doc
        .fillColor(ACCENT)
        .font("Helvetica-Bold")
        .fontSize(12)
        .text("Dear Customer,", MARGIN, y);
      y += 26;

      const paragraphs = [
        "We are delighted that you are considering our range of Windows and Doors for your premises.",
        "It has gained rapid acceptance across all cities of India for the overwhelming advantages of better protection from noise, heat, rain, dust and pollution.",
        "In drawing this proposal, it has been our endeavor to suggest designs which would enhance your comfort and aesthetics from inside and improve the facade of the building.",
        "It has a well-established service network to deliver seamless service at your doorstep. Our offer comprises of the following in enclosure for your kind perusal:",
      ];

      doc.fillColor(SLATE_DARK).font("Helvetica").fontSize(10.5);
      for (const p of paragraphs) {
        doc.text(p, MARGIN, y, {
          width: CONTENT_W,
          align: "left",
          lineGap: 5,
        });
        y = doc.y + 14;
      }

      // Enclosures a & b
      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica-Bold")
        .fontSize(10.5)
        .text("a.  Window design, specification and value", MARGIN + 22, y, {
          width: CONTENT_W - 22,
        });
      y = doc.y + 8;
      doc.text("b.  Terms and Conditions", MARGIN + 22, y, {
        width: CONTENT_W - 22,
      });
      y = doc.y + 22;

      doc
        .fillColor(SLATE_DARK)
        .font("Helvetica")
        .fontSize(10.5)
        .text("We now look forward to be of service to you.", MARGIN, y, {
          width: CONTENT_W,
        });

      y = doc.y + 44;

      // Highlighted Authorized Signatory
      doc
        .moveTo(MARGIN, y)
        .lineTo(MARGIN + 150, y)
        .strokeColor(ACCENT)
        .lineWidth(1)
        .stroke();
      doc
        .fillColor(ACCENT)
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(company.authorizedSignatory || "Authorized Signatory", MARGIN, y + 8);
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica")
        .fontSize(9)
        .text(`For ${displayCompanyName}`, MARGIN, y + 24);
    };

    // PAGE 1: Introduction Letter
    drawIntroductionPage();

    // PAGE 2+: Technical Quotation Details
    doc.addPage();
    let curY = drawHeader();

    const drawProductItemsTable = (
      title: string,
      items: ReturnType<typeof parseAdditionalItemsJson>,
      totalLabel: string,
      totalAmt: number,
      yStart: number
    ): number => {
      if (items.length === 0) return yStart;
      let yPos = yStart;
      const estH = 38 + items.length * 18 + 20;
      if (yPos + Math.min(estH, 140) > PAGE_H - 42) {
        doc.addPage();
        yPos = drawHeader();
      }

      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(title, MARGIN, yPos);
      yPos += 13;

      const colW = {
        no: 24,
        desc: CONTENT_W - 24 - 40 - 76 - 38 - 80,
        unit: 40,
        rate: 76,
        qty: 38,
        amt: 80,
      };
      const hdrH = 15;

      const drawHdr = (yp: number) => {
        doc.rect(MARGIN, yp, CONTENT_W, hdrH).fill(NAVY);
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(7);
        let cx = MARGIN;
        doc.text("No.", cx + 4, yp + 4.5, { width: colW.no - 6 });
        cx += colW.no;
        doc.text("Description", cx + 4, yp + 4.5, { width: colW.desc - 8 });
        cx += colW.desc;
        doc.text("Unit", cx + 2, yp + 4.5, { width: colW.unit - 4, align: "center" });
        cx += colW.unit;
        doc.text("Rate", cx + 2, yp + 4.5, { width: colW.rate - 6, align: "right" });
        cx += colW.rate;
        doc.text("Qty", cx + 2, yp + 4.5, { width: colW.qty - 4, align: "center" });
        cx += colW.qty;
        doc.text("Amount", cx + 2, yp + 4.5, { width: colW.amt - 6, align: "right" });
      };

      drawHdr(yPos);
      yPos += hdrH;

      ADDITIONAL_ITEM_CATEGORIES.forEach((cat) => {
        const catItems = items.filter((it) => it.categoryKey === cat.key);
        if (catItems.length === 0) return;

        if (yPos + 30 > PAGE_H - 42) {
          doc.addPage();
          yPos = drawHeader();
          drawHdr(yPos);
          yPos += hdrH;
        }

        doc
          .rect(MARGIN, yPos, CONTENT_W, 14)
          .fill(BAND_BG)
          .strokeColor(BORDER)
          .lineWidth(0.5)
          .stroke();
        doc
          .fillColor(NAVY)
          .font("Helvetica-Bold")
          .fontSize(7)
          .text(cat.title.toUpperCase(), MARGIN + 6, yPos + 3.5, { width: CONTENT_W - 12 });
        yPos += 14;

        catItems.forEach((item, rIdx) => {
          doc.font("Helvetica").fontSize(7.2);
          const descH = doc.heightOfString(item.description, { width: colW.desc - 8 });
          const rowH = Math.max(15, Math.ceil(descH) + 5.5);
          if (yPos + rowH > PAGE_H - 42) {
            doc.addPage();
            yPos = drawHeader();
            drawHdr(yPos);
            yPos += hdrH;
          }
          doc
            .rect(MARGIN, yPos, CONTENT_W, rowH)
            .fill(rIdx % 2 === 1 ? SLATE_LIGHT : "#ffffff")
            .strokeColor(BORDER)
            .lineWidth(0.5)
            .stroke();

          let cx = MARGIN;
          doc.fillColor(SLATE_MID).font("Helvetica-Bold").fontSize(7.2).text(String(item.itemNo), cx + 4, yPos + 4, { width: colW.no - 6 });
          cx += colW.no;
          doc.fillColor(SLATE_DARK).font("Helvetica").fontSize(7.2).text(item.description, cx + 4, yPos + 4, { width: colW.desc - 8 });
          cx += colW.desc;
          doc.fillColor(SLATE_MID).text(item.unit, cx + 2, yPos + 4, { width: colW.unit - 4, align: "center" });
          cx += colW.unit;
          doc.fillColor(SLATE_DARK).text(pdfMoney(item.finalRate), cx + 2, yPos + 4, { width: colW.rate - 6, align: "right" });
          cx += colW.rate;
          doc.text(String(item.quantity), cx + 2, yPos + 4, { width: colW.qty - 4, align: "center" });
          cx += colW.qty;
          doc.font("Helvetica-Bold").text(pdfMoney(item.amount), cx + 2, yPos + 4, { width: colW.amt - 6, align: "right" });

          yPos += rowH;
        });
      });

      const subRowH = 17;
      if (yPos + subRowH > PAGE_H - 42) {
        doc.addPage();
        yPos = drawHeader();
      }
      doc.rect(MARGIN, yPos, CONTENT_W, subRowH).fill(BAND_BG).strokeColor(BORDER).lineWidth(0.6).stroke();
      doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(7.6).text(totalLabel, MARGIN + 8, yPos + 4.5, { width: CONTENT_W - colW.amt - 16, align: "right" });
      doc.text(pdfMoney(totalAmt), MARGIN + CONTENT_W - colW.amt + 2, yPos + 4.5, { width: colW.amt - 8, align: "right" });
      return yPos + subRowH + 12;
    };

    quotation.components.forEach((comp, idx) => {
      curY = drawComponentCard(comp, idx, curY);
      const compItems = parseAdditionalItemsJson(comp.pricingItemsJson, comp.sqFtPerUnit);
      if (compItems.length > 0) {
        const compTotal = sumAdditionalItemsTotal(compItems);
        curY = drawProductItemsTable(
          `ITEM-WISE PRICING & ADDITIONAL CHARGES — ${comp.code} ${comp.name.toUpperCase()}`,
          compItems,
          `Product Total (${comp.name})`,
          compTotal,
          curY
        );
      }
    });

    const additionalItems = parseAdditionalItemsJson(quotation.additionalItemsJson);
    const additionalItemsTotal = sumAdditionalItemsTotal(additionalItems);

    if (additionalItems.length > 0) {
      curY = drawProductItemsTable(
        "ITEM-WISE PRICING & ADDITIONAL CHARGES",
        additionalItems,
        "Additional Items Subtotal",
        additionalItemsTotal,
        curY
      );
    }

    const sumRows: Array<[string, string, boolean?]> = [
      ["No. of Components", `${quotation.totalComponents} Pcs`],
      ...quotation.components.map(
        (c, cIdx): [string, string] => [
          `#${cIdx + 1} ${c.code} — ${c.name}`,
          pdfMoney(c.totalValue),
        ]
      ),
      ["Total Project Cost", pdfMoney(quotation.subtotal), true],
    ];

    if (quotation.discountAmount > 0) {
      sumRows.push([
        `Discount (${quotation.discountType === "PERCENT" ? quotation.discountValue + "%" : "Fixed"})`,
        `- ${pdfMoney(quotation.discountAmount)}`,
      ]);
    }
    if (quotation.transportCharges > 0) {
      sumRows.push(["Transportation Charges", pdfMoney(quotation.transportCharges)]);
    }
    if (quotation.installationCharges > 0) {
      sumRows.push(["Installation Charges", pdfMoney(quotation.installationCharges)]);
    }
    if (quotation.otherCharges > 0) {
      sumRows.push(["Other Charges", pdfMoney(quotation.otherCharges)]);
    }
    if (additionalItemsTotal > 0) {
      sumRows.push(["Item-wise Additional Charges", pdfMoney(additionalItemsTotal)]);
    }

    sumRows.push([
      `GST (${quotation.gstPercent}% – ${quotation.taxTreatment})`,
      pdfMoney(quotation.gstAmount),
    ]);
    sumRows.push(["GRAND TOTAL", pdfMoney(quotation.grandTotal), true]);

    const sumBoxW = 300;
    const sumBoxX = MARGIN + CONTENT_W - sumBoxW;
    const sumLabelW = 165;
    const sumValW = sumBoxW - sumLabelW - 22;

    const measuredSumRows = sumRows.map(([label, val, isGrand]) => {
      doc.font("Helvetica-Bold").fontSize(isGrand ? 9.5 : 8);
      const labelH = doc.heightOfString(label, { width: sumLabelW });
      const rowH = Math.max(20, Math.ceil(labelH) + 10);
      return { label, val, isGrand: Boolean(isGrand), rowH };
    });

    const totalSumBoxH = measuredSumRows.reduce((s, r) => s + r.rowH, 0);
    const leftBankW = CONTENT_W - sumBoxW - 14;
    let remarksH = 0;
    if (quotation.remarks) {
      doc.font("Helvetica").fontSize(7.5);
      remarksH = Math.ceil(doc.heightOfString(quotation.remarks, { width: leftBankW - 16 })) + 24;
    }
    const leftBankMinH = 62 + remarksH;
    const summaryBlockH = Math.max(totalSumBoxH, leftBankMinH);

    // Check space dynamically before drawing QUOTE TOTAL SUMMARY
    if (curY + 18 + Math.min(summaryBlockH, 220) > PAGE_H - 42) {
      doc.addPage();
      curY = drawHeader();
    }

    // Quote Total Summary Box
    doc
      .fillColor(NAVY)
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("QUOTE TOTAL SUMMARY", MARGIN, curY);
    curY += 16;

    const bankBoxH =
      curY + summaryBlockH <= PAGE_H - 42 ? summaryBlockH : Math.max(leftBankMinH, 90);

    // Left of summary: Bank & Remarks
    doc
      .rect(MARGIN, curY, leftBankW, bankBoxH)
      .fill("#f8fafc")
      .strokeColor(BORDER)
      .lineWidth(0.75)
      .stroke();

    doc
      .fillColor(NAVY)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text("BANK & PAYMENT DETAILS", MARGIN + 8, curY + 8);
    doc
      .fillColor(SLATE_MID)
      .font("Helvetica")
      .fontSize(7.5)
      .text(`Bank: ${company.bankName || "-"}`, MARGIN + 8, curY + 22)
      .text(`A/C No: ${company.bankAccountNumber || "-"}`, MARGIN + 8, curY + 34)
      .text(`IFSC: ${company.bankIfsc || "-"}${company.branchName ? `  |  Branch: ${company.branchName}` : ""}`, MARGIN + 8, curY + 46);

    if (quotation.remarks) {
      doc
        .fillColor(NAVY)
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("REMARKS", MARGIN + 8, curY + 64);
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica")
        .fontSize(7.5)
        .text(quotation.remarks, MARGIN + 8, curY + 76, {
          width: leftBankW - 16,
        });
    }

    // Right: Totals Table (dynamic row heights + page break protection)
    let sy = curY;
    measuredSumRows.forEach(({ label, val, isGrand, rowH }) => {
      if (sy + rowH > PAGE_H - 42) {
        doc.addPage();
        sy = drawHeader();
      }
      if (isGrand) {
        doc.rect(sumBoxX, sy, sumBoxW, rowH).fill(NAVY);
        doc
          .fillColor("#ffffff")
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .text(label, sumBoxX + 10, sy + 5, { width: sumLabelW });
        doc.text(val, sumBoxX + 10 + sumLabelW, sy + 5, {
          width: sumValW + 2,
          align: "right",
        });
      } else {
        doc
          .rect(sumBoxX, sy, sumBoxW, rowH)
          .fill("#ffffff")
          .strokeColor(BORDER)
          .lineWidth(0.5)
          .stroke();
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica-Bold")
          .fontSize(8)
          .text(label, sumBoxX + 10, sy + 5, { width: sumLabelW });
        doc
          .fillColor(SLATE_DARK)
          .font("Helvetica-Bold")
          .fontSize(8.5)
          .text(val, sumBoxX + 10 + sumLabelW, sy + 5, {
            width: sumValW + 2,
            align: "right",
          });
      }
      sy += rowH;
    });

    curY = sy + 24;

    if (curY + 65 > PAGE_H - 32) {
      doc.addPage();
      curY = drawHeader() + 20;
    }

    // Signatures on Summary Page (with optional signature & stamp images)
    const sigY = Math.max(curY + 26, PAGE_H - 95);
    if (company.signatureImageUrl) {
      drawAssetImage(company.signatureImageUrl, MARGIN + CONTENT_W - 150, sigY - 36, 80, 32);
    }
    if (company.stampImageUrl) {
      drawAssetImage(company.stampImageUrl, MARGIN + CONTENT_W - 65, sigY - 40, 44, 38);
    }

    doc
      .moveTo(MARGIN, sigY)
      .lineTo(MARGIN + 180, sigY)
      .strokeColor(SLATE_MID)
      .lineWidth(0.75)
      .stroke();
    doc
      .fillColor(SLATE_DARK)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text("Customer Acceptance & Signature", MARGIN, sigY + 5);

    doc
      .moveTo(MARGIN + CONTENT_W - 180, sigY)
      .lineTo(MARGIN + CONTENT_W, sigY)
      .strokeColor(SLATE_MID)
      .lineWidth(0.75)
      .stroke();
    doc
      .fillColor(SLATE_DARK)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(
        `For ${displayCompanyName} (${company.authorizedSignatory || "Authorized Signatory"})`,
        MARGIN + CONTENT_W - 210,
        sigY + 5,
        {
          width: 210,
          align: "right",
        }
      );

    // FINAL PAGE(S): GENERAL TERMS AND CONDITIONS
    const drawTermsHeader = (isContinuation = false): number => {
      if (!isContinuation) {
        doc.rect(0, 0, PAGE_W, 56).fill(BAND_BG);
        doc
          .moveTo(MARGIN, 56)
          .lineTo(PAGE_W - MARGIN, 56)
          .strokeColor(ACCENT)
          .lineWidth(1.5)
          .stroke();

        const drawn = drawLogoImage(MARGIN, 12, 32);
        if (!drawn) {
          doc.rect(MARGIN, 12, 32, 32).fill(NAVY);
          doc
            .fillColor(BAND_BG)
            .font("Helvetica-Bold")
            .fontSize(11)
            .text(companyInitials, MARGIN, 23, { width: 32, align: "center" });
        }

        doc
          .fillColor(NAVY)
          .font("Helvetica-Bold")
          .fontSize(13)
          .text("GENERAL TERMS AND CONDITIONS", MARGIN + 42, 16);
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica")
          .fontSize(7.5)
          .text(
            `Quotation: ${quotation.quotationNumber}  |  ${displayCompanyName.toUpperCase()}${company.website ? ` (${company.website})` : ""}`,
            MARGIN + 42,
            34
          );

        return 72;
      } else {
        // Continuation page: Minimal subtle runner rule keeping main heading on the first page
        doc.rect(0, 0, PAGE_W, 24).fill("#E9EDE3");
        doc
          .moveTo(MARGIN, 24)
          .lineTo(PAGE_W - MARGIN, 24)
          .strokeColor(BORDER)
          .lineWidth(0.75)
          .stroke();
        doc
          .fillColor(SLATE_MID)
          .font("Helvetica")
          .fontSize(7.5)
          .text(
            `Quotation: ${quotation.quotationNumber}  |  General Terms and Conditions (contd.)`,
            MARGIN,
            8
          );

        return 38;
      }
    };

    interface TermSubItem {
      label: string;
      text: string;
    }

    interface TermClause {
      num: string;
      boldHeading?: string;
      text?: string;
      subItems?: TermSubItem[];
      noteText?: string;
    }

    const TERMS_CLAUSES: TermClause[] = [
      {
        num: "1.",
        text: "GST and other Levies is excluding in above rates it will charge as applicable. Any further changes thereof shall be borne by client.",
      },
      {
        num: "2.",
        text: "Any Demarcations, scratches and damages on windows & doors during masonry or any other works shall be replaced only on request and the costs incurred to be borne by the client.",
      },
      {
        num: "3.",
        boldHeading: "Warranties:",
        subItems: [
          {
            label: "i.",
            text: "White Profile Make of PROMINANCE Brand comes with a 20 years warranty, same will be provided by Original Manufacturer to End Client.",
          },
          {
            label: "ii.",
            text: "Color Laminate Profile Make of PROMINANCE Brand comes with a 20 years warranty, same will be provided by Original Manufacturer to End Client.",
          },
          {
            label: "iii.",
            text: "5 Years Hardware Performance Warranty for any kind of Manufacturing Defect Reported.",
          },
          {
            label: "iv.",
            text: "1 Year After Sales Warranty whereas No labour charges for any kind of repairing.",
          },
        ],
        noteText:
          "There is no warranty for any kind of breakage happened accidentally in window, and repairing for the same will be charge extra as per actual.",
      },
      {
        num: "4.",
        text: "There is no warranty offered on any glass breakage, Mosquito Mesh and on regular wear and tear.",
      },
      {
        num: "5.",
        text: "The quotation is valid for 15 days from the date of offer. If any changes in raw material price we will provide a supplementary quotation before finalizing the order, we request you please confirm once before finalizing any order.",
      },
      {
        num: "6.",
        text: "Window size will be 2-3mm smaller than the actual size on all 4 sides for proper installation, tolerance level upto (+) 0mm & (-) 5mm.",
      },
      {
        num: "7.",
        text: "Clear Openings of walls should be in line level and in plumb, if rectification required is to be done by client so that minimum gaps can be maintained. Pre & Post inspection of site will be jointly carried out by our and client supervisor.",
      },
      {
        num: "8.",
        text: "Quoted price and rate of an individual window will be recalculated if there is more than 50MM varies on in height or in width of a window at the time of final measurement compared to design dimension.",
      },
      {
        num: "9.",
        text: "Complete fabricated windows and doors dispatched with adequate packing from our works.",
      },
      {
        num: "10.",
        text: "Safe and lockable storage area is to be provided by the client on site at the time of delivery upto installation. Security and safety of stored material is in client's responsibility.",
      },
      {
        num: "11.",
        text: "Installation will only begin once site is cleared by our personnel. This is to ensure that windows provided will face less harsh condition at site once installed and chances of damage to windows should be minimal.",
      },
      {
        num: "12.",
        text: "Protection tape should be removed immediately while installation however tape can be kept for a maximum of 15 days after installation on the request of client. The same is to be removed by client's representative. We will not be responsible for transfer of any adhesive/glue marks on the profile and will not be liable to clean the same.",
      },
      {
        num: "13.",
        text: "Our scope is restricted to supply of windows and its installation only, no civil work, carpentry or MS Fabrication work will be done by us. If installation location is other than Indore city, freight will be charged extra as actual, and installation team lodging is in client scope or it will be charged extra as actual.",
      },
      {
        num: "14.",
        text: "We are not responsible for delay in installation cause by nature's act / any other working agency on site / from client side or any other condition such as strikes/breakdown/no entry areas / Lockdown / Force Majeure etc.",
      },
      {
        num: "15.",
        text: "Electricity and scaffolding are to be provided by client on site wherever required, or it will be charged extra cost.",
      },
      {
        num: "16.",
        text: "On completion of work from our side customer is requested to check the installed windows / doors carefully and sign on completion certificate, if any manufacturing defect reported is to communicate within 2 days of inspection.",
      },
      {
        num: "17.",
        text: "If any changes in details and drawings of window material is to be communicate before production schedule and cost of changes will be borne by client else it will not entertain without financial consideration.",
      },
      {
        num: "18.",
        text: "Transportation of Goods will be charged extra as per actual.",
      },
      {
        num: "19.",
        boldHeading: "Payment terms:",
        subItems: [
          {
            label: "i.",
            text: "50% advance payment along with confirmed order.",
          },
          {
            label: "ii.",
            text: "45% is to pay before dispatch, against inspection at our workshop with prior intimation.",
          },
          {
            label: "iii.",
            text: "Remaining after work completion.",
          },
        ],
      },
      {
        num: "20.",
        text: "Errors and Omissions expected (E & O E).",
      },
    ];

    const computeClauseHeight = (clause: TermClause): number => {
      doc.font("Helvetica").fontSize(8.5);
      let h = 0;
      if (clause.text) {
        h = doc.heightOfString(clause.text, {
          width: CONTENT_W - 22,
          lineGap: 2.2,
        });
      } else if (clause.boldHeading) {
        h += 13;
        if (clause.subItems) {
          for (const sub of clause.subItems) {
            h += doc.heightOfString(sub.text, {
              width: CONTENT_W - 54,
              lineGap: 2,
            }) + 3;
          }
        }
        if (clause.noteText) {
          h += 2;
          h += doc.heightOfString(`Note: ${clause.noteText}`, {
            width: CONTENT_W - 36,
            lineGap: 2,
          }) + 2;
        }
      }
      return h + 6;
    };

    doc.addPage();
    let ty = drawTermsHeader(false);
    const MAX_TERMS_Y = PAGE_H - 42;

    const ensureTermsSpace = (needed: number) => {
      if (ty > 60 && ty + needed > MAX_TERMS_Y) {
        doc.addPage();
        ty = drawTermsHeader(true);
      }
    };

    if (isNational) {
      const nationalTerms =
        quotation.termsText ||
        company.defaultTermsText ||
        "1. Prices are valid for 30 days from quotation date.\n2. 50% advance with confirmed order and 50% prior to dispatch.\n3. Standard warranty applies as per manufacturer terms.";
      const lines = nationalTerms.split(/\r?\n/).filter((l) => l.trim().length > 0);
      for (const line of lines) {
        doc.font("Helvetica").fontSize(9);
        const h = doc.heightOfString(line, { width: CONTENT_W - 12, lineGap: 3 }) + 8;
        ensureTermsSpace(h);
        doc
          .fillColor(SLATE_DARK)
          .font("Helvetica")
          .fontSize(9)
          .text(line, MARGIN + 6, ty, { width: CONTENT_W - 12, lineGap: 3 });
        ty = doc.y + 8;
      }
    } else {
      for (const item of TERMS_CLAUSES) {
        const clauseH = computeClauseHeight(item);
        ensureTermsSpace(clauseH);

        if (item.subItems) {
          // Draw Number & Bold Label
          doc
            .fillColor(ACCENT)
            .font("Helvetica-Bold")
            .fontSize(8.5)
            .text(item.num, MARGIN, ty, { width: 22 });
          doc
            .fillColor(NAVY)
            .font("Helvetica-Bold")
            .fontSize(8.5)
            .text(item.boldHeading || "", MARGIN + 22, ty);
          ty = doc.y + 3;

          // Draw Sub-items (i, ii, iii, iv) with clean indentation
          for (const sub of item.subItems) {
            doc
              .fillColor(ACCENT)
              .font("Helvetica-Bold")
              .fontSize(8.5)
              .text(sub.label, MARGIN + 36, ty, { width: 18 });
            doc
              .fillColor(SLATE_DARK)
              .font("Helvetica")
              .fontSize(8.5)
              .text(sub.text, MARGIN + 54, ty, {
                width: CONTENT_W - 54,
                lineGap: 2,
              });
            ty = doc.y + 3;
          }

          // Draw Note if present
          if (item.noteText) {
            ty += 2;
            doc
              .fillColor(NAVY)
              .font("Helvetica-Bold")
              .fontSize(8.5)
              .text("Note: ", MARGIN + 36, ty, { continued: true });
            doc
              .fillColor(SLATE_DARK)
              .font("Helvetica")
              .fontSize(8.5)
              .text(item.noteText, {
                width: CONTENT_W - 36,
                lineGap: 2,
              });
            ty = doc.y + 3;
          }

          ty += 4;
        } else {
          // Regular numbered clause
          doc
            .fillColor(ACCENT)
            .font("Helvetica-Bold")
            .fontSize(8.5)
            .text(item.num, MARGIN, ty, { width: 22 });

          doc
            .fillColor(SLATE_DARK)
            .font("Helvetica")
            .fontSize(8.5)
            .text(item.text || "", MARGIN + 22, ty, {
              width: CONTENT_W - 22,
              lineGap: 2.2,
            });

          ty = doc.y + 5;
        }
      }
    }

    // Page Numbers Footer on all pages
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const prevBottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // Disable bottom margin check so footer text never triggers continueOnNewPage
      const footerLeft =
        company.pdfFooterText ||
        [displayCompanyName, displayCompanyAddress, company.website].filter(Boolean).join("  |  ");
      doc
        .fillColor(SLATE_MID)
        .font("Helvetica")
        .fontSize(7)
        .text(
          footerLeft,
          MARGIN,
          PAGE_H - 24,
          { width: CONTENT_W - 80, lineBreak: false }
        );
      doc.text(
        `Page ${i + 1} of ${range.count}`,
        MARGIN + CONTENT_W - 80,
        PAGE_H - 24,
        { width: 80, align: "right", lineBreak: false }
      );
      doc.page.margins.bottom = prevBottomMargin;
    }

    doc.end();
  });
}

