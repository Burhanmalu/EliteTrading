"use client";

import React, { useEffect, useState } from "react";
import { Download, FileCode2, ExternalLink, AlertCircle, ZoomIn, ZoomOut, RotateCcw, Maximize2, X } from "lucide-react";

interface CadDesignPreviewProps {
  cadFileUrl: string;
  cadFileName?: string | null;
  cadFileFormat?: string | null;
  cadFileSize?: number | null;
  productCode?: string | null;
  showActions?: boolean;
  compact?: boolean;
  className?: string;
}

interface DxfParsedGeometry {
  viewBox: string;
  paths: string[];
  circles: Array<{ cx: number; cy: number; r: number }>;
  entityCount: number;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Lightweight ASCII DXF parser for LINE, LWPOLYLINE, CIRCLE, and ARC entities.
 * Renders real CAD geometry as SVG without faking any shapes.
 */
function parseDxfToSvg(dxfText: string): DxfParsedGeometry {
  const lines = dxfText.split(/\r?\n/);
  const paths: string[] = [];
  const circles: Array<{ cx: number; cy: number; r: number }> = [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const trackPt = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  let inEntities = false;
  let i = 0;
  while (i + 1 < lines.length) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();
    i += 2;

    if (code === "2" && val === "ENTITIES") {
      inEntities = true;
      continue;
    }
    if (code === "0" && val === "ENDSEC" && inEntities) {
      break;
    }
    if (!inEntities) continue;

    if (code === "0" && val === "LINE") {
      let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
      while (i + 1 < lines.length && lines[i].trim() !== "0") {
        const c = lines[i].trim();
        const v = parseFloat(lines[i + 1].trim());
        i += 2;
        if (c === "10") x1 = v;
        else if (c === "20") y1 = v;
        else if (c === "11") x2 = v;
        else if (c === "21") y2 = v;
      }
      trackPt(x1, -y1);
      trackPt(x2, -y2);
      paths.push(`M ${x1} ${-y1} L ${x2} ${-y2}`);
    } else if (code === "0" && val === "LWPOLYLINE") {
      const pts: Array<{ x: number; y: number }> = [];
      let curX: number | null = null;
      let closed = false;
      while (i + 1 < lines.length && lines[i].trim() !== "0") {
        const c = lines[i].trim();
        const raw = lines[i + 1].trim();
        const v = parseFloat(raw);
        i += 2;
        if (c === "70" && (parseInt(raw, 10) & 1) === 1) closed = true;
        else if (c === "10") curX = v;
        else if (c === "20" && curX !== null) {
          pts.push({ x: curX, y: -v });
          trackPt(curX, -v);
          curX = null;
        }
      }
      if (pts.length >= 2) {
        const d =
          pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ") +
          (closed ? " Z" : "");
        paths.push(d);
      }
    } else if (code === "0" && val === "CIRCLE") {
      let cx = 0, cy = 0, r = 0;
      while (i + 1 < lines.length && lines[i].trim() !== "0") {
        const c = lines[i].trim();
        const v = parseFloat(lines[i + 1].trim());
        i += 2;
        if (c === "10") cx = v;
        else if (c === "20") cy = v;
        else if (c === "40") r = v;
      }
      if (r > 0) {
        trackPt(cx - r, -cy - r);
        trackPt(cx + r, -cy + r);
        circles.push({ cx, cy: -cy, r });
      }
    } else if (code === "0" && val === "ARC") {
      let cx = 0, cy = 0, r = 0, a1 = 0, a2 = 90;
      while (i + 1 < lines.length && lines[i].trim() !== "0") {
        const c = lines[i].trim();
        const v = parseFloat(lines[i + 1].trim());
        i += 2;
        if (c === "10") cx = v;
        else if (c === "20") cy = v;
        else if (c === "40") r = v;
        else if (c === "50") a1 = v;
        else if (c === "51") a2 = v;
      }
      if (r > 0) {
        const rad1 = (a1 * Math.PI) / 180;
        const rad2 = (a2 * Math.PI) / 180;
        const x1 = cx + r * Math.cos(rad1);
        const y1 = -(cy + r * Math.sin(rad1));
        const x2 = cx + r * Math.cos(rad2);
        const y2 = -(cy + r * Math.sin(rad2));
        const diff = ((a2 - a1) + 360) % 360;
        const largeArc = diff > 180 ? 1 : 0;
        trackPt(cx - r, -cy - r);
        trackPt(cx + r, -cy + r);
        paths.push(`M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 0 ${x2} ${y2}`);
      }
    }
  }

  const entityCount = paths.length + circles.length;
  if (entityCount === 0 || !Number.isFinite(minX)) {
    return { viewBox: "0 0 100 100", paths: [], circles: [], entityCount: 0 };
  }

  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const pad = Math.max(w, h) * 0.08;
  return {
    viewBox: `${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`,
    paths,
    circles,
    entityCount,
  };
}

export function CadDesignPreview({
  cadFileUrl,
  cadFileName,
  cadFileFormat,
  cadFileSize,
  productCode,
  showActions = false,
  compact = false,
  className = "",
}: CadDesignPreviewProps) {
  const inferredFromPath =
    (cadFileUrl || cadFileName || "")
      .split("?")[0]
      .split(".")
      .pop()
      ?.toUpperCase() || "";
  const fmt = (cadFileFormat || inferredFromPath).toUpperCase();
  const [dxfResult, setDxfResult] = useState<{ url: string; geo: DxfParsedGeometry } | null>(null);
  const [dwgResult, setDwgResult] = useState<{ url: string; version: string | null } | null>(null);
  const [fullViewOpen, setFullViewOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  const dxfGeo = fmt === "DXF" && dxfResult?.url === cadFileUrl ? dxfResult.geo : null;
  const dwgVersion = fmt === "DWG" && dwgResult?.url === cadFileUrl ? dwgResult.version : null;
  const loading =
    Boolean(cadFileUrl) &&
    ((fmt === "DXF" && dxfResult?.url !== cadFileUrl) ||
      (fmt === "DWG" && dwgResult?.url !== cadFileUrl));

  useEffect(() => {
    if (!cadFileUrl) return;
    let cancelled = false;
    if (fmt === "DXF") {
      fetch(cadFileUrl)
        .then((r) => r.text())
        .then((txt) => {
          if (!cancelled) setDxfResult({ url: cadFileUrl, geo: parseDxfToSvg(txt) });
        })
        .catch(() => {
          if (!cancelled) {
            setDxfResult({
              url: cadFileUrl,
              geo: { viewBox: "0 0 100 100", paths: [], circles: [], entityCount: 0 },
            });
          }
        });
    } else if (fmt === "DWG") {
      fetch(cadFileUrl)
        .then((r) => r.arrayBuffer())
        .then((buf) => {
          const header = new TextDecoder("ascii").decode(buf.slice(0, 6));
          if (!cancelled) setDwgResult({ url: cadFileUrl, version: header.startsWith("AC10") ? header : null });
        })
        .catch(() => {
          if (!cancelled) setDwgResult({ url: cadFileUrl, version: null });
        });
    }
    return () => {
      cancelled = true;
    };
  }, [cadFileUrl, fmt]);

  const downloadUrl = cadFileUrl.includes("?") ? `${cadFileUrl}&download=1` : `${cadFileUrl}?download=1`;

  const renderActionsBar = () => {
    if (!showActions) return null;
    return (
      <div className="w-full mt-2 pt-2 border-t border-[#E2E5DC] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {productCode && (
              <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-[#F6F7F3] text-[#5D7043] border border-[#E2E5DC]">
                {productCode}
              </span>
            )}
            <span className="font-semibold text-[#252820] truncate max-w-[140px]" title={cadFileName || ""}>
              {cadFileName || "CAD Drawing"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setFullViewOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#E2E5DC] bg-[#F6F7F3] hover:bg-[#E9EDE3] text-[#252820] font-semibold transition"
          >
            <Maximize2 className="w-3 h-3" /> View Full Drawing
          </button>
          <a
            href={downloadUrl}
            download={cadFileName || undefined}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#5D7043] hover:bg-[#465633] text-white font-semibold transition"
          >
            <Download className="w-3 h-3" /> Download CAD
          </a>
        </div>
      </div>
    );
  };

  const renderFullViewModal = () => {
    if (!fullViewOpen) return null;
    return (
      <div
        className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={() => setFullViewOpen(false)}
      >
        <div
          className="bg-white rounded-2xl border border-[#E2E5DC] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-3 bg-[#5D7043] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {productCode && (
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/15">
                  {productCode}
                </span>
              )}
              <span className="font-bold text-sm truncate">{cadFileName || "CAD Drawing"}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20">{fmt || "CAD"}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {(fmt === "PNG" || fmt === "JPG" || fmt === "JPEG" || fmt === "SVG" || fmt === "DXF") && (
                <>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono px-1.5">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    title="Reset Zoom"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </>
              )}
              <a
                href={downloadUrl}
                download={cadFileName || undefined}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#5D7043] text-xs font-bold hover:bg-[#E9EDE3]"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
              <button
                type="button"
                onClick={() => setFullViewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/20"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto bg-[#F6F7F3] p-4 flex items-center justify-center min-h-[420px]">
            {(fmt === "PNG" || fmt === "JPG" || fmt === "JPEG" || fmt === "SVG") && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={cadFileUrl}
                alt={cadFileName || "Full CAD Drawing"}
                style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                className="max-w-full max-h-[70vh] object-contain transition-transform duration-150 bg-white rounded shadow-sm p-2"
              />
            )}
            {fmt === "PDF" && (
              <iframe
                src={cadFileUrl}
                title={cadFileName || "Full PDF CAD"}
                className="w-full h-[72vh] rounded-lg border border-[#E2E5DC] bg-white"
              />
            )}
            {fmt === "DXF" && dxfGeo && dxfGeo.entityCount > 0 && (
              <svg
                viewBox={dxfGeo.viewBox}
                style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
                className="w-full h-[68vh] bg-white rounded-lg border border-[#E2E5DC] p-3 transition-transform duration-150"
                preserveAspectRatio="xMidYMid meet"
              >
                <g stroke="#252820" strokeWidth="0.6%" fill="none" vectorEffect="non-scaling-stroke">
                  {dxfGeo.paths.map((d, idx) => (
                    <path key={idx} d={d} strokeWidth={1.2} />
                  ))}
                  {dxfGeo.circles.map((c, idx) => (
                    <circle key={`c-${idx}`} cx={c.cx} cy={c.cy} r={c.r} strokeWidth={1.2} />
                  ))}
                </g>
              </svg>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (fmt === "PNG" || fmt === "JPG" || fmt === "JPEG" || fmt === "SVG") {
    return (
      <div className={`flex flex-col items-center justify-center w-full h-full ${className}`}>
        <div
          className={`w-full flex items-center justify-center overflow-hidden rounded bg-white ${
            compact ? "h-44" : "h-[340px]"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cadFileUrl}
            alt={cadFileName || "Uploaded CAD Drawing"}
            className="max-h-full max-w-full object-contain"
          />
        </div>
        {renderActionsBar()}
        {renderFullViewModal()}
      </div>
    );
  }

  if (fmt === "PDF") {
    return (
      <div className={`w-full flex flex-col gap-1.5 ${className}`}>
        <div className="relative w-full overflow-hidden rounded-lg border border-[#E2E5DC] bg-white">
          <iframe
            src={`${cadFileUrl}#page=1&toolbar=0&navpanes=0&scrollbar=0`}
            title={cadFileName || "CAD PDF Preview"}
            className={compact ? "w-full h-44 bg-white" : "w-full h-[330px] bg-white"}
          />
        </div>
        {!compact && !showActions && (
          <div className="flex items-center justify-end gap-2">
            <a
              href={cadFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5D7043] hover:underline"
            >
              <ExternalLink className="w-3 h-3" /> Open Full PDF
            </a>
          </div>
        )}
        {renderActionsBar()}
        {renderFullViewModal()}
      </div>
    );
  }

  if (fmt === "DXF") {
    if (loading) {
      return <div className="text-xs text-[#73786D] p-6 text-center">Parsing DXF geometry...</div>;
    }
    if (dxfGeo && dxfGeo.entityCount > 0) {
      return (
        <div className={`w-full flex flex-col items-center ${className}`}>
          <svg
            viewBox={dxfGeo.viewBox}
            className={compact ? "w-full h-44 bg-white rounded border border-[#E2E5DC] p-1.5" : "w-full h-[320px] bg-white rounded border border-[#E2E5DC] p-2"}
            preserveAspectRatio="xMidYMid meet"
          >
            <g stroke="#252820" strokeWidth="0.6%" fill="none" vectorEffect="non-scaling-stroke">
              {dxfGeo.paths.map((d, idx) => (
                <path key={idx} d={d} strokeWidth={1.2} />
              ))}
              {dxfGeo.circles.map((c, idx) => (
                <circle key={`c-${idx}`} cx={c.cx} cy={c.cy} r={c.r} strokeWidth={1.2} />
              ))}
            </g>
          </svg>
          {!compact && (
            <div className="mt-1.5 text-[10px] text-[#73786D]">
              Rendered {dxfGeo.entityCount} DXF CAD entities from {cadFileName}
            </div>
          )}
          {renderActionsBar()}
          {renderFullViewModal()}
        </div>
      );
    }
  }

  // DWG or unparseable DXF fallback: honest file info + download option (never fake geometry)
  return (
    <div className={`flex flex-col items-center justify-center text-center p-4 gap-2 ${className}`}>
      <div className="w-11 h-11 rounded-xl bg-[#E9EDE3] text-[#5D7043] flex items-center justify-center">
        <FileCode2 className="w-6 h-6" />
      </div>
      <div className="text-xs font-bold text-[#252820] break-all max-w-[220px]">
        {cadFileName || "CAD Drawing"}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-[#73786D]">
        <span className="px-2 py-0.5 rounded bg-[#E9EDE3] text-[#465633] font-bold">{fmt || "CAD"}</span>
        {dwgVersion && <span className="font-mono">({dwgVersion})</span>}
        {cadFileSize ? <span>{formatFileSize(cadFileSize)}</span> : null}
      </div>
      {!compact && (
        <p className="text-[11px] text-[#73786D] max-w-xs flex items-center gap-1 justify-center">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          Binary {fmt || "CAD"} preview requires a desktop CAD viewer. Download the original file below.
        </p>
      )}
      <a
        href={downloadUrl}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5D7043] text-white text-[11px] font-bold hover:bg-[#465633]"
      >
        <Download className="w-3.5 h-3.5" /> Download {fmt || "CAD"}
      </a>
    </div>
  );
}
