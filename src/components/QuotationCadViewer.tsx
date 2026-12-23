"use client";

import React, { useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Edit2,
  Layers,
  X,
  RotateCcw,
} from "lucide-react";
import { TechnicalDrawingSvg } from "./TechnicalDrawingSvg";
import { CadDesignPreview } from "./CadDesignPreview";
import { DrawingConfig } from "@/lib/drawing-types";

interface QuotationCadViewerProps {
  widthMm: number;
  heightMm: number;
  drawingType: string;
  drawingConfig?: DrawingConfig | null;
  drawingConfigJson?: string | null;
  customImageUrl?: string | null;
  profileColour?: string | null;
  location?: string;
  code?: string;
  onEditDrawing?: () => void;
}

export function QuotationCadViewer({
  widthMm,
  heightMm,
  drawingType,
  drawingConfig,
  drawingConfigJson,
  customImageUrl,
  profileColour,
  location,
  code,
  onEditDrawing,
}: QuotationCadViewerProps) {
  const isCadUpload = Boolean(customImageUrl?.startsWith("/api/cad-files/"));
  const [zoom, setZoom] = useState(1);
  const [viewSource, setViewSource] = useState<"CAD" | "UPLOADED">(isCadUpload ? "UPLOADED" : "CAD");
  const [fullOpen, setFullOpen] = useState(false);
  const [modalZoom, setModalZoom] = useState(1);
  const cadFmt = isCadUpload
    ? (customImageUrl || "").split("?")[0].split(".").pop()?.toUpperCase() || null
    : null;
  const downloadUrl = isCadUpload
    ? customImageUrl!.includes("?")
      ? `${customImageUrl}&download=1`
      : `${customImageUrl}?download=1`
    : null;

  const renderSvg = (z: number) => (
    <div
      style={{
        transform: `scale(${z})`,
        transformOrigin: "center center",
        width: "100%",
      }}
      className="transition-transform duration-150"
    >
      {isCadUpload && viewSource === "UPLOADED" ? (
        <CadDesignPreview
          cadFileUrl={customImageUrl!}
          cadFileName={location || code || "Uploaded CAD"}
          cadFileFormat={cadFmt}
          productCode={code}
        />
      ) : (
        <TechnicalDrawingSvg
          widthMm={widthMm}
          heightMm={heightMm}
          drawingType={drawingType}
          drawingConfig={drawingConfig}
          drawingConfigJson={drawingConfigJson}
          customImageUrl={!isCadUpload ? customImageUrl : null}
          profileColour={profileColour}
          location={location}
          code={code}
        />
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      {/* CAD Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
            className="p-1 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-slate-700"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-1.5 py-0.5 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-[10px] font-mono font-semibold text-slate-700"
            title="Fit to Screen"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
            className="p-1 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-slate-700"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {isCadUpload && (
            <button
              type="button"
              onClick={() => setViewSource((v) => (v === "CAD" ? "UPLOADED" : "CAD"))}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold transition ${
                viewSource === "UPLOADED"
                  ? "bg-[#5D7043] text-white border-[#5D7043]"
                  : "bg-white text-[#252820] border-[#E2E5DC] hover:bg-[#E9EDE3]"
              }`}
              title="Switch between Dynamic CAD Drawing and Uploaded CAD File"
            >
              <Layers className="w-3 h-3" /> {viewSource === "CAD" ? "Uploaded File" : "CAD Drawing"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setModalZoom(1);
              setFullOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E5DC] bg-[#F6F7F3] hover:bg-[#E9EDE3] text-[#252820] text-[10px] font-semibold transition"
          >
            <Maximize2 className="w-3 h-3" /> View Full Drawing
          </button>
          {downloadUrl && (
            <a
              href={downloadUrl}
              download
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#5D7043] hover:bg-[#465633] text-white text-[10px] font-semibold transition"
            >
              <Download className="w-3 h-3" /> Download CAD
            </a>
          )}
        </div>
      </div>

      {/* Main Drawing Canvas */}
      <div className="bg-white rounded-xl border border-[#E2E5DC] p-2 overflow-auto max-h-[380px] flex items-center justify-center">
        {renderSvg(zoom)}
      </div>

      {/* Edit Drawing & Panels Button (when in QuotationBuilder) */}
      {onEditDrawing && (
        <button
          type="button"
          onClick={onEditDrawing}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5D7043]/10 text-[#5D7043] text-xs font-semibold hover:bg-[#5D7043] hover:text-white transition"
        >
          <Edit2 className="w-3.5 h-3.5" /> Edit Drawing &amp; Panels
        </button>
      )}

      {/* Full Drawing Zoom Modal */}
      {fullOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFullOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E5DC] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#5D7043] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {code && (
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/15">
                    {code}
                  </span>
                )}
                <span className="font-bold text-sm truncate">
                  {location || "CAD Technical Drawing"} ({widthMm} × {heightMm} mm)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setModalZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono px-1.5">{Math.round(modalZoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setModalZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setModalZoom(1)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  title="Fit to Screen"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#5D7043] text-xs font-bold hover:bg-[#E9EDE3]"
                  >
                    <Download className="w-3.5 h-3.5" /> Download CAD
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setFullOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/20"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#F6F7F3] p-6 flex items-center justify-center min-h-[420px]">
              <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm w-full max-w-2xl">
                {renderSvg(modalZoom)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
