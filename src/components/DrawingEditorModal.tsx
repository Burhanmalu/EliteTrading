"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Plus,
  Trash2,
  Check,
  Eye,
  Sliders,
  Layers,
  Ruler,
  Upload,
  ArrowRight,
  Maximize2,
  FileText,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Grid,
  Copy,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { TechnicalDrawingSvg } from "./TechnicalDrawingSvg";
import {
  DRAWING_TYPE_LABELS,
  DrawingConfig,
  DrawingPanelConfig,
  PanelKind,
  PanelMaterial,
  PanelSectionConfig,
  SlideDirection,
  convertAutoPanelsToFreeform,
  getDefaultDrawingConfig,
  getProductFrameDepthMm,
  inferPanelMaterial,
  isFreeformLayout,
  parseDrawingConfig,
  validatePanelLayout,
} from "@/lib/drawing-types";

const PANEL_MATERIALS: Array<{ value: PanelMaterial; label: string }> = [
  { value: "GLASS", label: "Glass" },
  { value: "WOOD", label: "Wood" },
  { value: "ALUMINIUM", label: "Aluminium" },
  { value: "MESH", label: "Mesh" },
  { value: "UPVC_PANEL", label: "uPVC Solid Panel" },
  { value: "LOUVER", label: "Louver / Vent" },
];

const PANEL_KINDS: Array<{ value: PanelKind; label: string }> = [
  { value: "SLIDE_GLASS", label: "Sliding Glass (G)" },
  { value: "SLIDE_MESH", label: "Sliding Mesh (M)" },
  { value: "FIXED", label: "Fixed Glass (F)" },
  { value: "OPENABLE_LEFT", label: "Openable Left (O-L)" },
  { value: "OPENABLE_RIGHT", label: "Openable Right (O-R)" },
  { value: "TILT_TURN", label: "Tilt and Turn (TT)" },
  { value: "TOP_HUNG", label: "Top Hung Awning (TH)" },
  { value: "VENTILATION", label: "Ventilation Louver (V)" },
  { value: "FRENCH_DOOR", label: "French Door Muntin Grid (FD)" },
  { value: "GLASS_PANEL", label: "Architectural Glass Panel" },
  { value: "SHOWER_DOOR", label: "Shower Hinged Door (SD)" },
  { value: "CORNER_POST", label: "90° Corner Post (POST)" },
];

const SLIDE_DIRECTIONS: Array<{ value: SlideDirection; label: string }> = [
  { value: "NONE", label: "None (Fixed/Swing)" },
  { value: "LEFT", label: "Slide Left (←)" },
  { value: "RIGHT", label: "Slide Right (→)" },
  { value: "BOTH", label: "Slide Both Ways (↔)" },
];

export interface DrawingEditorModalProps {
  open: boolean;
  onClose: () => void;
  product: {
    id?: string;
    code: string;
    name: string;
    categoryId: string;
    brandId?: string | null;
    drawingType: string;
    defaultPanelsJson?: string;
    defaultWidthMm: number;
    defaultHeightMm: number;
    defaultRatePerSqFt: number;
    showUpvcFields?: boolean | null;
    description?: string | null;
    isActive?: boolean;
    designMode?: string;
    cadFileUrl?: string | null;
    cadFileName?: string | null;
    cadFileFormat?: string | null;
    cadFileSize?: number | null;
    images?: Array<{ id: string; url: string; viewType: string; isDefault: boolean }>;
  } | null;
  categories: Array<{ id: string; name: string }>;
  brands: Array<{ id: string; name: string }>;
  submitLabel?: string;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function DrawingEditorModal({
  open,
  onClose,
  product,
  categories,
  brands,
  submitLabel,
  onSave,
}: DrawingEditorModalProps) {
  const [form, setForm] = useState({
    code: "",
    name: "",
    categoryId: "",
    brandId: "",
    drawingType: "SLIDING_3_TRACK_WINDOW",
    defaultWidthMm: 1800,
    defaultHeightMm: 1500,
    defaultRatePerSqFt: 550,
    description: "",
    isActive: true,
    designMode: "MANUAL" as "MANUAL" | "UPLOAD",
    cadFileUrl: null as string | null,
    cadFileName: null as string | null,
    cadFileFormat: null as string | null,
    cadFileSize: null as number | null,
  });

  const [drawingConfig, setDrawingConfig] = useState<DrawingConfig>({
    viewSide: "INSIDE",
    trackCount: 3,
    frameDepthMm: 112,
    frameStyle: "UPVC",
    panels: [],
  });

  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"PANELS" | "SPECS" | "VENTILATION">("PANELS");
  const [uploadingCad, setUploadingCad] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const cadFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      if (product) {
        setForm({
          code: product.code || "",
          name: product.name || "",
          categoryId: product.categoryId || categories[0]?.id || "",
          brandId: product.brandId || "",
          drawingType: product.drawingType || "SLIDING_3_TRACK_WINDOW",
          defaultWidthMm: product.defaultWidthMm || 1800,
          defaultHeightMm: product.defaultHeightMm || 1500,
          defaultRatePerSqFt: product.defaultRatePerSqFt || 550,
          description: product.description || "",
          isActive: product.isActive ?? true,
          designMode: product.designMode === "UPLOAD" ? "UPLOAD" : "MANUAL",
          cadFileUrl: product.cadFileUrl || null,
          cadFileName: product.cadFileName || null,
          cadFileFormat: product.cadFileFormat || null,
          cadFileSize: product.cadFileSize ?? null,
        });
        setUploadError(null);
        setUploadProgress(0);

        const cfg = parseDrawingConfig(
          product.defaultPanelsJson,
          product.drawingType || "SLIDING_3_TRACK_WINDOW",
          product.defaultWidthMm || 1800
        );
        setDrawingConfig(cfg);
      } else {
        const defaultType = "SLIDING_3_TRACK_WINDOW";
        setForm({
          code: "",
          name: "",
          categoryId: categories[0]?.id || "",
          brandId: "",
          drawingType: defaultType,
          defaultWidthMm: 1800,
          defaultHeightMm: 1500,
          defaultRatePerSqFt: 550,
          description: "",
          isActive: true,
          designMode: "MANUAL",
          cadFileUrl: null,
          cadFileName: null,
          cadFileFormat: null,
          cadFileSize: null,
        });
        setUploadError(null);
        setUploadProgress(0);
        setDrawingConfig(getDefaultDrawingConfig(defaultType, 1800));
      }
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id, product?.code]);

  if (!open) return null;

  const handleDrawingTypeChange = (newType: string) => {
    const defaultCfg = getDefaultDrawingConfig(newType, form.defaultWidthMm);
    setForm((f) => ({ ...f, drawingType: newType }));
    setDrawingConfig(defaultCfg);
  };

  const updatePanel = (idx: number, patch: Partial<DrawingPanelConfig>) => {
    setDrawingConfig((prev) => {
      const nextPanels = [...prev.panels];
      nextPanels[idx] = { ...nextPanels[idx], ...patch };
      return { ...prev, panels: nextPanels };
    });
  };

  const freeformMode = isFreeformLayout(drawingConfig);
  const layoutValidation = freeformMode
    ? validatePanelLayout(drawingConfig.panels, form.defaultWidthMm, form.defaultHeightMm)
    : null;

  const toggleLayoutMode = (mode: "AUTO" | "FREEFORM") => {
    setDrawingConfig((prev) => {
      if (mode === "FREEFORM") {
        return {
          ...prev,
          layoutMode: "FREEFORM",
          panels: convertAutoPanelsToFreeform(prev.panels, form.defaultWidthMm, form.defaultHeightMm),
        };
      }
      return {
        ...prev,
        layoutMode: "AUTO",
      };
    });
  };

  const movePanelOrder = (idx: number, dir: -1 | 1) => {
    setDrawingConfig((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.panels.length) return prev;
      const next = [...prev.panels];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, panels: next };
    });
  };

  const duplicatePanel = (idx: number) => {
    setDrawingConfig((prev) => {
      const src = prev.panels[idx];
      if (!src) return prev;
      const nextX =
        src.xMm !== undefined
          ? Math.min(Math.max(0, form.defaultWidthMm - (src.widthMm ?? 400)), (src.xMm ?? 0) + (src.widthMm ?? 400))
          : undefined;
      const copy: DrawingPanelConfig = {
        ...src,
        id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: `${src.label}-C`,
        xMm: nextX,
      };
      const next = [...prev.panels];
      next.splice(idx + 1, 0, copy);
      return { ...prev, panels: next };
    });
  };

  const resetPanelDimensions = () => {
    setDrawingConfig((prev) => {
      const count = Math.max(1, prev.panels.length);
      const eachW = Math.round(form.defaultWidthMm / count);
      let cursorX = 0;
      const nextPanels = prev.panels.map((p, idx) => {
        const w = idx === count - 1 ? Math.max(50, form.defaultWidthMm - cursorX) : eachW;
        const nextP: DrawingPanelConfig = {
          ...p,
          widthRatio: Number((1 / count).toFixed(3)),
          widthMm: w,
          heightMm: form.defaultHeightMm,
          xMm: cursorX,
          yMm: 0,
        };
        cursorX += w;
        return nextP;
      });
      return { ...prev, panels: nextPanels };
    });
  };

  const packPanelsHorizontally = () => {
    let cursorX = 0;
    const nextPanels = drawingConfig.panels.map((p) => {
      const w = Math.max(50, Number(p.widthMm) || 400);
      const updated = { ...p, xMm: cursorX, yMm: p.yMm ?? 0, widthMm: w };
      cursorX += w;
      return updated;
    });
    setForm((f) => ({ ...f, defaultWidthMm: Math.max(100, cursorX) }));
    setDrawingConfig((prev) => ({ ...prev, layoutMode: "FREEFORM", panels: nextPanels }));
  };

  const addSectionToPanel = (panelIdx: number) => {
    setDrawingConfig((prev) => {
      const next = [...prev.panels];
      const target = next[panelIdx];
      if (!target) return prev;
      const existing = target.sections || [];
      const newSec: PanelSectionConfig = {
        id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: `S${existing.length + 1}`,
        material: existing.length % 2 === 1 ? "WOOD" : "GLASS",
        heightMm: Math.max(100, Math.round((target.heightMm || form.defaultHeightMm) / Math.max(2, existing.length + 1))),
        rows: 1,
        cols: 1,
      };
      next[panelIdx] = { ...target, sections: [...existing, newSec] };
      return { ...prev, panels: next };
    });
  };

  const updateSectionInPanel = (panelIdx: number, secIdx: number, patch: Partial<PanelSectionConfig>) => {
    setDrawingConfig((prev) => {
      const next = [...prev.panels];
      const target = next[panelIdx];
      if (!target || !target.sections) return prev;
      const nextSecs = [...target.sections];
      nextSecs[secIdx] = { ...nextSecs[secIdx], ...patch };
      next[panelIdx] = { ...target, sections: nextSecs };
      return { ...prev, panels: next };
    });
  };

  const removeSectionFromPanel = (panelIdx: number, secIdx: number) => {
    setDrawingConfig((prev) => {
      const next = [...prev.panels];
      const target = next[panelIdx];
      if (!target || !target.sections) return prev;
      next[panelIdx] = { ...target, sections: target.sections.filter((_, i) => i !== secIdx) };
      return { ...prev, panels: next };
    });
  };

  const loadMixedDoorSample = () => {
    setForm((f) => ({ ...f, defaultWidthMm: 1800, defaultHeightMm: 2400 }));
    setDrawingConfig((prev) => ({
      ...prev,
      layoutMode: "FREEFORM",
      panels: [
        { id: `p-${Date.now()}-1`, label: "G1", kind: "FIXED", material: "GLASS", widthRatio: 1, widthMm: 400, heightMm: 400, xMm: 0, yMm: 0, thicknessMm: 24 },
        { id: `p-${Date.now()}-2`, label: "G2", kind: "FIXED", material: "GLASS", widthRatio: 1, widthMm: 500, heightMm: 400, xMm: 400, yMm: 0, thicknessMm: 24 },
        { id: `p-${Date.now()}-3`, label: "G3", kind: "FIXED", material: "GLASS", widthRatio: 1, widthMm: 400, heightMm: 400, xMm: 900, yMm: 0, thicknessMm: 24 },
        { id: `p-${Date.now()}-4`, label: "G4", kind: "FIXED", material: "GLASS", widthRatio: 1, widthMm: 500, heightMm: 400, xMm: 1300, yMm: 0, thicknessMm: 24 },
        { id: `p-${Date.now()}-5`, label: "G5", kind: "FIXED", material: "GLASS", widthRatio: 1, widthMm: 900, heightMm: 400, xMm: 0, yMm: 400, thicknessMm: 24 },
        { id: `p-${Date.now()}-6`, label: "W1", kind: "FIXED", material: "WOOD", widthRatio: 1, widthMm: 900, heightMm: 800, xMm: 0, yMm: 800, thicknessMm: 35 },
        { id: `p-${Date.now()}-7`, label: "W2", kind: "FIXED", material: "WOOD", widthRatio: 1, widthMm: 900, heightMm: 800, xMm: 900, yMm: 800, thicknessMm: 35 },
      ],
    }));
  };

  const addPanel = () => {
    setDrawingConfig((prev) => {
      const count = prev.panels.length + 1;
      if (isFreeformLayout(prev)) {
        const last = prev.panels[prev.panels.length - 1];
        const nextX = last ? (last.xMm ?? 0) + (last.widthMm ?? 400) : 0;
        const fitsSameRow = nextX + 400 <= form.defaultWidthMm;
        const newP: DrawingPanelConfig = {
          id: `p-${Date.now()}`,
          label: `P${count}`,
          kind: "FIXED",
          material: "GLASS",
          widthRatio: 1,
          widthMm: Math.min(400, form.defaultWidthMm),
          heightMm: form.defaultHeightMm,
          xMm: fitsSameRow ? nextX : 0,
          yMm: fitsSameRow ? (last?.yMm ?? 0) : Math.min(form.defaultHeightMm - 400, (last?.yMm ?? 0) + (last?.heightMm ?? 400)),
          thicknessMm: 24,
          slideDirection: "NONE",
        };
        return { ...prev, layoutMode: "FREEFORM", panels: [...prev.panels, newP] };
      }
      const newP: DrawingPanelConfig = {
        id: `p-${Date.now()}`,
        label: `P${count}`,
        kind: "SLIDE_GLASS",
        widthRatio: 1,
        slideDirection: "NONE",
      };
      return { ...prev, panels: [...prev.panels, newP] };
    });
  };

  const removePanel = (idx: number) => {
    setDrawingConfig((prev) => {
      if (prev.panels.length <= 1) return prev;
      return {
        ...prev,
        panels: prev.panels.filter((_, i) => i !== idx),
      };
    });
  };

  const handleCadFileUpload = (file: File) => {
    setUploadError(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const allowedExts = ["dwg", "dxf", "svg", "pdf", "png", "jpg", "jpeg"];
    if (!allowedExts.includes(ext)) {
      setUploadError(`Unsupported format ".${ext}". Allowed formats: DWG, DXF, SVG, PDF, PNG, JPG, JPEG.`);
      return;
    }
    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadError("File exceeds the 25 MB maximum size limit.");
      return;
    }
    if (file.size === 0) {
      setUploadError("Cannot upload an empty file.");
      return;
    }

    setUploadingCad(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/cad-upload");

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploadingCad(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          setForm((prev) => ({
            ...prev,
            cadFileUrl: data.cadFileUrl,
            cadFileName: data.cadFileName,
            cadFileFormat: data.cadFileFormat,
            cadFileSize: data.cadFileSize,
          }));
          setUploadProgress(100);
        } catch {
          setUploadError("Invalid server response after CAD upload.");
        }
      } else {
        try {
          const errData = JSON.parse(xhr.responseText);
          setUploadError(errData.error || "Failed to upload CAD file.");
        } catch {
          setUploadError("Failed to upload CAD file.");
        }
      }
    };

    xhr.onerror = () => {
      setUploadingCad(false);
      setUploadError("Network error while uploading CAD file.");
    };

    xhr.send(formData);
  };

  const handleRemoveCadFile = () => {
    setForm((prev) => ({
      ...prev,
      cadFileUrl: null,
      cadFileName: null,
      cadFileFormat: null,
      cadFileSize: null,
    }));
    setUploadError(null);
    setUploadProgress(0);
    if (cadFileInputRef.current) {
      cadFileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.designMode === "UPLOAD" && !form.cadFileUrl) {
      setUploadError("Please upload a CAD design file before saving, or switch to Create Design Manually.");
      return;
    }
    if (form.designMode === "MANUAL" && freeformMode && layoutValidation && !layoutValidation.valid) {
      alert(`Please fix panel layout errors before saving:\n\n${layoutValidation.errors.join("\n")}`);
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: product?.id,
        ...form,
        defaultPanelsJson: JSON.stringify(drawingConfig),
      });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Failed to save product drawing template.");
    } finally {
      setSaving(false);
    }
  };

  const isVentilationType =
    form.drawingType.includes("VENTILATION") || Boolean(drawingConfig.hasSectionDimensions);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#E2E5DC] w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E5DC] flex items-center justify-between bg-[#5D7043] text-white">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-emerald-300" />
            <div>
              <h2 className="text-base font-bold">
                {product?.id ? "Product CAD Drawing & Template Editor" : "Create New Product Design Template"}
              </h2>
              <p className="text-xs text-emerald-100">
                Configure architectural SVG vectors, panel arrangements, dimensions and CAD views
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body: Left Controls, Right Live SVG CAD Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E5DC]">
          {/* Left Column: Form & Configuration (7 cols) */}
          <form onSubmit={handleSubmit} id="drawing-editor-form" className="lg:col-span-7 p-5 space-y-4 overflow-y-auto">
            {/* Design Creation Method Selection */}
            <div className="bg-[#F6F7F3] border border-[#E2E5DC] rounded-xl p-3">
              <div className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider mb-2">
                Design Creation Method
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, designMode: "MANUAL" }))}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition ${
                    form.designMode === "MANUAL"
                      ? "bg-white border-[#5D7043] ring-1 ring-[#5D7043] shadow-sm"
                      : "bg-white/60 border-[#E2E5DC] hover:bg-white"
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      form.designMode === "MANUAL"
                        ? "bg-[#5D7043] text-white"
                        : "bg-[#E9EDE3] text-[#5D7043]"
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#252820]">Create Design Manually</div>
                    <div className="text-[10px] text-[#73786D] leading-snug">
                      Configure SVG panels, tracks &amp; frame depth
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, designMode: "UPLOAD" }))}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition ${
                    form.designMode === "UPLOAD"
                      ? "bg-white border-[#5D7043] ring-1 ring-[#5D7043] shadow-sm"
                      : "bg-white/60 border-[#E2E5DC] hover:bg-white"
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      form.designMode === "UPLOAD"
                        ? "bg-[#5D7043] text-white"
                        : "bg-[#E9EDE3] text-[#5D7043]"
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#252820]">Upload Existing CAD Design</div>
                    <div className="text-[10px] text-[#73786D] leading-snug">
                      DWG, DXF, SVG, PDF, PNG or JPG/JPEG
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Product Code</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. UPVC-4T-01"
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-[#E2E5DC] rounded-lg text-[#252820]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Product Design Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. 4 Track Sliding Window with Mesh"
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E2E5DC] rounded-lg text-[#252820]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2E5DC] rounded-lg text-[#252820]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Brand / System</label>
                <select
                  value={form.brandId}
                  onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E2E5DC] rounded-lg text-[#252820]"
                >
                  <option value="">No Brand</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Rate / Sq.Ft. (INR)</label>
                <input
                  type="number"
                  value={form.defaultRatePerSqFt}
                  onChange={(e) => setForm({ ...form, defaultRatePerSqFt: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-white border border-[#E2E5DC] rounded-lg text-[#5D7043]"
                />
              </div>
            </div>

            {/* CAD Upload Interface (when Upload Existing CAD Design is selected) */}
            {form.designMode === "UPLOAD" && (
              <div className="bg-[#F6F7F3] border border-[#E2E5DC] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-[#5D7043] uppercase tracking-wider">
                    Upload CAD Design File (Base Drawing)
                  </label>
                  <span className="text-[10px] font-medium text-[#73786D]">
                    DWG, DXF, SVG, PDF, PNG, JPG (Max 25 MB)
                  </span>
                </div>

                <input
                  ref={cadFileInputRef}
                  type="file"
                  accept=".dwg,.dxf,.svg,.pdf,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleCadFileUpload(file);
                  }}
                />

                {!form.cadFileUrl ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleCadFileUpload(file);
                    }}
                    onClick={() => cadFileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition ${
                      isDragging
                        ? "border-[#5D7043] bg-[#E9EDE3]/60"
                        : "border-[#CBD2C0] bg-white hover:border-[#5D7043] hover:bg-[#E9EDE3]/20"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#E9EDE3] text-[#5D7043] flex items-center justify-center mx-auto mb-2">
                      <Upload className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-bold text-[#252820]">
                      Drag and drop your CAD file here
                    </p>
                    <p className="text-[11px] text-[#73786D] mt-0.5 mb-2.5">
                      Supports DWG, DXF, SVG, PDF, PNG, JPG / JPEG
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        cadFileInputRef.current?.click();
                      }}
                      className="px-4 py-1.5 text-xs font-semibold bg-[#5D7043] hover:bg-[#465633] text-white rounded-lg transition"
                    >
                      Browse Files
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-[#E2E5DC] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#E9EDE3] text-[#5D7043] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#252820] truncate">
                            {form.cadFileName || "Uploaded CAD File"}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#E9EDE3] text-[#5D7043] shrink-0">
                            {form.cadFileFormat || "CAD"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[#73786D] mt-0.5">
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Uploaded
                          </span>
                          {form.cadFileSize ? (
                            <span>
                              •{" "}
                              {form.cadFileSize >= 1024 * 1024
                                ? `${(form.cadFileSize / (1024 * 1024)).toFixed(2)} MB`
                                : `${Math.max(1, Math.round(form.cadFileSize / 1024))} KB`}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => cadFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold border border-[#E2E5DC] bg-[#F6F7F3] hover:bg-[#E9EDE3] text-[#252820] rounded-lg transition"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Replace File
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveCadFile}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                {uploadingCad && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium text-[#5D7043]">
                      <span>Uploading CAD design...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E2E5DC] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5D7043] transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadError && (
                  <div
                    role="alert"
                    data-auto-scroll="true"
                    className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{uploadError}</span>
                  </div>
                )}
              </div>
            )}

            {/* Drawing Model & Template Selector (Shared by both Manual and Upload modes) */}
            <div className="bg-[#F6F7F3] border border-[#E2E5DC] rounded-xl p-3.5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5D7043] mb-1">
                  CAD Template Architecture
                </label>
                <select
                  value={form.drawingType}
                  onChange={(e) => handleDrawingTypeChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E2E5DC] rounded-lg text-[#252820]"
                >
                  {Object.entries(DRAWING_TYPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dimensions & CAD Parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Width (mm)</label>
                  <input
                    type="number"
                    value={form.defaultWidthMm}
                    onChange={(e) =>
                      setForm({ ...form, defaultWidthMm: Number(e.target.value) || 100 })
                    }
                    className="w-full px-2.5 py-1.5 font-mono text-xs rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Height (mm)</label>
                  <input
                    type="number"
                    value={form.defaultHeightMm}
                    onChange={(e) =>
                      setForm({ ...form, defaultHeightMm: Number(e.target.value) || 100 })
                    }
                    className="w-full px-2.5 py-1.5 font-mono text-xs rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Tracks</label>
                  <select
                    value={drawingConfig.trackCount || 1}
                    onChange={(e) =>
                      setDrawingConfig({
                        ...drawingConfig,
                        trackCount: Number(e.target.value),
                        frameDepthMm: getProductFrameDepthMm(null, Number(e.target.value), drawingConfig.frameStyle),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    <option value={1}>1 Track (Single)</option>
                    <option value={2}>2 Track</option>
                    <option value={3}>3 Track</option>
                    <option value={4}>4 Track</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Frame Depth</label>
                  <input
                    type="number"
                    value={drawingConfig.frameDepthMm || 60}
                    onChange={(e) =>
                      setDrawingConfig({ ...drawingConfig, frameDepthMm: Number(e.target.value) || 60 })
                    }
                    className="w-full px-2.5 py-1.5 font-mono text-xs rounded border border-slate-300"
                  />
                </div>
              </div>

              {/* View Side & Style */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Elevation View Orientation</label>
                  <select
                    value={drawingConfig.viewSide || "INSIDE"}
                    onChange={(e) =>
                      setDrawingConfig({ ...drawingConfig, viewSide: e.target.value as "INSIDE" | "OUTSIDE" })
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    <option value="INSIDE">Inside View</option>
                    <option value="OUTSIDE">Outside View</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Frame Visual Style</label>
                  <select
                    value={drawingConfig.frameStyle || "UPVC"}
                    onChange={(e) =>
                      setDrawingConfig({
                        ...drawingConfig,
                        frameStyle: e.target.value as DrawingConfig["frameStyle"],
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white"
                  >
                    <option value="UPVC">uPVC Chambered Profile</option>
                    <option value="ALUMINIUM">Aluminium Slim Frame</option>
                    <option value="DOMAL">Domal European Profile</option>
                    <option value="METAL">Infinity Metal Steel</option>
                    <option value="FRAMELESS">Frameless Safety Glass</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Sub-Editor Navigation: Panels vs Ventilation Settings */}
            <div className="border-b border-slate-200 flex items-center justify-between pt-1">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("PANELS")}
                  className={`pb-2 px-1 text-xs font-bold border-b-2 transition-colors ${
                    activeTab === "PANELS"
                      ? "border-[#5D7043] text-[#5D7043]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Panel Layout ({drawingConfig.panels.length})
                </button>
                {isVentilationType && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("VENTILATION")}
                    className={`pb-2 px-1 text-xs font-bold border-b-2 transition-colors ${
                      activeTab === "VENTILATION"
                        ? "border-[#5D7043] text-[#5D7043]"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    Ventilation Section Dimensions
                  </button>
                )}
              </div>
              {activeTab === "PANELS" && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={resetPanelDimensions}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md border border-[#E2E5DC] bg-white text-slate-700 hover:bg-slate-100"
                    title="Reset panel dimensions equally"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Dimensions
                  </button>
                  <button
                    type="button"
                    onClick={addPanel}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#5D7043] text-white hover:bg-[#465633]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Panel
                  </button>
                </div>
              )}
            </div>

            {/* Panels Configuration Table */}
            {activeTab === "PANELS" && (
              <div className="space-y-2.5">
                {/* Layout Mode Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#F6F7F3] border border-[#E2E5DC] rounded-lg">
                  <div className="flex items-center gap-1.5">
                    <Grid className="w-3.5 h-3.5 text-[#5D7043]" />
                    <span className="text-[11px] font-bold text-[#252820]">INDIVIDUAL PANEL DIMENSIONS:</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleLayoutMode("AUTO")}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                        !freeformMode
                          ? "bg-[#5D7043] text-white"
                          : "bg-white border border-[#E2E5DC] text-[#252820] hover:bg-[#E9EDE3]"
                      }`}
                    >
                      Auto Split
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLayoutMode("FREEFORM")}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                        freeformMode
                          ? "bg-[#5D7043] text-white"
                          : "bg-white border border-[#E2E5DC] text-[#252820] hover:bg-[#E9EDE3]"
                      }`}
                    >
                      Independent Size
                    </button>
                    {freeformMode && (
                      <>
                        <button
                          type="button"
                          onClick={packPanelsHorizontally}
                          className="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-[#5D7043]/40 text-[#5D7043] hover:bg-[#E9EDE3]"
                          title="Align panels edge-to-edge horizontally and sync overall width"
                        >
                          Pack Adjacent (→)
                        </button>
                        <button
                          type="button"
                          onClick={loadMixedDoorSample}
                          className="px-2 py-1 rounded text-[10px] font-semibold bg-white border border-[#5D7043]/40 text-[#5D7043] hover:bg-[#E9EDE3]"
                          title="Load 1800×2400 Mixed Glass + Wood Door Example"
                        >
                          Load Door Sample
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Quick Individual Panel Dimensions Table (always visible & editable) */}
                <div className="bg-white border border-[#E2E5DC] rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F6F7F3] border-b border-[#E2E5DC] text-[10px] font-bold text-[#5D7043] uppercase">
                      <tr>
                        <th className="px-2.5 py-1.5 text-left">Panel</th>
                        <th className="px-2.5 py-1.5 text-right">Width (mm)</th>
                        <th className="px-2.5 py-1.5 text-right">Height (mm)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E5DC]">
                      {drawingConfig.panels.map((p, idx) => {
                        const totalR = drawingConfig.panels.reduce((s, item) => s + (item.widthRatio || 1), 0) || 1;
                        const curW = freeformMode
                          ? p.widthMm ?? 400
                          : p.widthMm ?? Math.round((form.defaultWidthMm * (p.widthRatio || 1)) / totalR);
                        const curH = freeformMode ? p.heightMm ?? form.defaultHeightMm : p.heightMm ?? form.defaultHeightMm;
                        return (
                          <tr key={`dim-row-${p.id || idx}`} className="hover:bg-[#F6F7F3]/50">
                            <td className="px-2.5 py-1 font-mono font-bold text-[#252820]">
                              {p.label || `P${idx + 1}`}
                            </td>
                            <td className="px-2.5 py-1 text-right">
                              <input
                                type="number"
                                min="10"
                                value={curW}
                                onChange={(e) => {
                                  const nextW = Number(e.target.value) || 0;
                                  if (!freeformMode) {
                                    const converted = convertAutoPanelsToFreeform(
                                      drawingConfig.panels,
                                      form.defaultWidthMm,
                                      form.defaultHeightMm
                                    );
                                    converted[idx] = { ...converted[idx], widthMm: nextW };
                                    setDrawingConfig((prev) => ({
                                      ...prev,
                                      layoutMode: "FREEFORM",
                                      panels: converted,
                                    }));
                                  } else {
                                    updatePanel(idx, { widthMm: nextW });
                                  }
                                }}
                                className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-right font-semibold"
                              />
                            </td>
                            <td className="px-2.5 py-1 text-right">
                              <input
                                type="number"
                                min="10"
                                value={curH}
                                onChange={(e) => {
                                  const nextH = Number(e.target.value) || 0;
                                  if (!freeformMode) {
                                    const converted = convertAutoPanelsToFreeform(
                                      drawingConfig.panels,
                                      form.defaultWidthMm,
                                      form.defaultHeightMm
                                    );
                                    converted[idx] = { ...converted[idx], heightMm: nextH };
                                    setDrawingConfig((prev) => ({
                                      ...prev,
                                      layoutMode: "FREEFORM",
                                      panels: converted,
                                    }));
                                  } else {
                                    updatePanel(idx, { heightMm: nextH });
                                  }
                                }}
                                className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-right font-semibold"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Live Freeform Validation & Area Summary */}
                {freeformMode && layoutValidation && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                      !layoutValidation.valid
                        ? "bg-rose-50 border-rose-200 text-rose-800"
                        : layoutValidation.hasGaps
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                      <span>
                        Occupied Area: {(layoutValidation.occupiedAreaMm2 / 1_000_000).toFixed(3)} m² /{" "}
                        {(layoutValidation.totalAreaMm2 / 1_000_000).toFixed(3)} m² ({layoutValidation.occupancyPct}%)
                      </span>
                      <span>
                        Gap Area: {(layoutValidation.gapAreaMm2 / 1_000_000).toFixed(3)} m²
                      </span>
                    </div>
                    {layoutValidation.errors.map((err, ei) => (
                      <div key={ei} className="flex items-start gap-1 text-rose-700 font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{err}</span>
                      </div>
                    ))}
                    {layoutValidation.valid &&
                      layoutValidation.warnings.map((w, wi) => (
                        <div key={wi} className="flex items-start gap-1 text-amber-700">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </div>
                      ))}
                  </div>
                )}

                {drawingConfig.panels.map((p, idx) =>
                  freeformMode ? (
                    <div
                      key={p.id || idx}
                      className={`p-3 bg-white border rounded-lg shadow-xs space-y-2 text-xs ${
                        layoutValidation?.invalidPanelIndices.includes(idx)
                          ? "border-rose-400 bg-rose-50/30"
                          : "border-[#E2E5DC]"
                      }`}
                    >
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-2">
                          <label className="block text-[9px] font-bold text-slate-400">Label</label>
                          <input
                            value={p.label}
                            onChange={(e) => updatePanel(idx, { label: e.target.value })}
                            className="w-full px-2 py-1 rounded border border-slate-300 font-bold font-mono text-center"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="block text-[9px] font-bold text-slate-400">Panel Type</label>
                          <select
                            value={p.kind}
                            onChange={(e) => updatePanel(idx, { kind: e.target.value as PanelKind })}
                            className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                          >
                            {PANEL_KINDS.map((k) => (
                              <option key={k.value} value={k.value}>
                                {k.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-3">
                          <label className="block text-[9px] font-bold text-slate-400">Material</label>
                          <select
                            value={inferPanelMaterial(p)}
                            onChange={(e) => updatePanel(idx, { material: e.target.value as PanelMaterial })}
                            className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                          >
                            {PANEL_MATERIALS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-3 flex items-center justify-end gap-1 pt-3">
                          <button
                            type="button"
                            onClick={() => movePanelOrder(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePanelOrder(idx, 1)}
                            disabled={idx === drawingConfig.panels.length - 1}
                            className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicatePanel(idx)}
                            className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100"
                            title="Duplicate Panel"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePanel(idx)}
                            disabled={drawingConfig.panels.length <= 1}
                            className="p-1 rounded border border-rose-200 text-rose-500 hover:bg-rose-50 disabled:opacity-20"
                            title="Delete panel"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
                        <div>
                          <label className="block text-[9px] font-bold text-[#5D7043]">Width (mm)</label>
                          <input
                            type="number"
                            min="10"
                            value={p.widthMm ?? 400}
                            onChange={(e) => updatePanel(idx, { widthMm: Number(e.target.value) || 0 })}
                            className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-bold text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-[#5D7043]">Height (mm)</label>
                          <input
                            type="number"
                            min="10"
                            value={p.heightMm ?? 400}
                            onChange={(e) => updatePanel(idx, { heightMm: Number(e.target.value) || 0 })}
                            className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-bold text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500">X Pos (mm)</label>
                          <input
                            type="number"
                            min="0"
                            value={p.xMm ?? 0}
                            onChange={(e) => updatePanel(idx, { xMm: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-1.5 py-1 rounded border border-slate-300 font-mono text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500">Y Pos (mm)</label>
                          <input
                            type="number"
                            min="0"
                            value={p.yMm ?? 0}
                            onChange={(e) => updatePanel(idx, { yMm: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-1.5 py-1 rounded border border-slate-300 font-mono text-center"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
                        <div className="col-span-2">
                          <label className="block text-[9px] font-bold text-slate-500">Opening / Slide</label>
                          <select
                            value={p.slideDirection || "NONE"}
                            onChange={(e) => updatePanel(idx, { slideDirection: e.target.value as SlideDirection })}
                            className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                          >
                            {SLIDE_DIRECTIONS.map((d) => (
                              <option key={d.value} value={d.value}>
                                {d.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500">Grid Rows</label>
                          <input
                            type="number"
                            min="1"
                            max="12"
                            value={p.rows ?? 1}
                            onChange={(e) => updatePanel(idx, { rows: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-full px-1.5 py-1 rounded border border-slate-300 font-mono text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-500">Grid Cols</label>
                          <input
                            type="number"
                            min="1"
                            max="12"
                            value={p.cols ?? 1}
                            onChange={(e) => updatePanel(idx, { cols: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-full px-1.5 py-1 rounded border border-slate-300 font-mono text-center"
                          />
                        </div>
                      </div>

                      {/* Internal Vertical Sections */}
                      <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-500">
                            Internal Vertical Sections ({p.sections?.length || 0})
                          </span>
                          <button
                            type="button"
                            onClick={() => addSectionToPanel(idx)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E9EDE3] text-[#5D7043] text-[10px] font-bold hover:bg-[#5D7043] hover:text-white transition"
                          >
                            <Plus className="w-3 h-3" /> Add Section
                          </button>
                        </div>
                        {(p.sections || []).map((sec, sIdx) => (
                          <div key={sec.id || sIdx} className="grid grid-cols-12 gap-1.5 items-center bg-[#F6F7F3] p-1.5 rounded border border-[#E2E5DC]">
                            <input
                              value={sec.label}
                              onChange={(e) => updateSectionInPanel(idx, sIdx, { label: e.target.value })}
                              placeholder="S1"
                              className="col-span-2 px-1.5 py-0.5 rounded border border-slate-300 font-mono text-[10px] font-bold text-center bg-white"
                            />
                            <select
                              value={sec.material}
                              onChange={(e) => updateSectionInPanel(idx, sIdx, { material: e.target.value as PanelMaterial })}
                              className="col-span-4 px-1.5 py-0.5 rounded border border-slate-300 text-[10px] bg-white"
                            >
                              {PANEL_MATERIALS.map((m) => (
                                <option key={m.value} value={m.value}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min="10"
                              value={sec.heightMm}
                              onChange={(e) => updateSectionInPanel(idx, sIdx, { heightMm: Math.max(10, Number(e.target.value) || 0) })}
                              title="Section Height (mm)"
                              className="col-span-3 px-1.5 py-0.5 rounded border border-slate-300 font-mono text-[10px] font-bold text-center bg-white"
                            />
                            <input
                              type="number"
                              min="1"
                              max="12"
                              value={sec.rows ?? 1}
                              onChange={(e) => updateSectionInPanel(idx, sIdx, { rows: Math.max(1, Number(e.target.value) || 1) })}
                              title="Rows"
                              className="col-span-2 px-1 py-0.5 rounded border border-slate-300 font-mono text-[10px] text-center bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => removeSectionFromPanel(idx, sIdx)}
                              className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                              title="Remove section"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                  <div
                    key={p.id || idx}
                    className="p-3 bg-white border border-[#E2E5DC] rounded-lg shadow-xs grid grid-cols-12 gap-2 items-center text-xs"
                  >
                    <div className="col-span-2">
                      <label className="block text-[9px] font-bold text-slate-400">Label</label>
                      <input
                        value={p.label}
                        onChange={(e) => updatePanel(idx, { label: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 font-bold font-mono text-center"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[9px] font-bold text-slate-400">Type</label>
                      <select
                        value={p.kind}
                        onChange={(e) => updatePanel(idx, { kind: e.target.value as PanelKind })}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                      >
                        {PANEL_KINDS.map((k) => (
                          <option key={k.value} value={k.value}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[9px] font-bold text-slate-400">Ratio</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        value={p.widthRatio || 1}
                        onChange={(e) => updatePanel(idx, { widthRatio: parseFloat(e.target.value) || 1 })}
                        className="w-full px-2 py-1 rounded border border-slate-300 font-mono text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-[9px] font-bold text-slate-400">Opening / Slide</label>
                      <select
                        value={p.slideDirection || "NONE"}
                        onChange={(e) => updatePanel(idx, { slideDirection: e.target.value as SlideDirection })}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                      >
                        {SLIDE_DIRECTIONS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-0.5 pt-3">
                      <button
                        type="button"
                        onClick={() => movePanelOrder(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePanelOrder(idx, 1)}
                        disabled={idx === drawingConfig.panels.length - 1}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicatePanel(idx)}
                        className="p-1 text-slate-400 hover:text-[#5D7043]"
                        title="Duplicate Panel"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePanel(idx)}
                        disabled={drawingConfig.panels.length <= 1}
                        className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-20"
                        title="Delete panel"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Grid Divisions (Rows & Cols for any panel) */}
                    <div className="col-span-12 pt-1 border-t border-slate-100 flex items-center gap-3 text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-500">Grid Divisions:</span>
                      <label className="inline-flex items-center gap-1">
                        Rows:
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={p.rows ?? (p.kind === "FRENCH_DOOR" ? 4 : 1)}
                          onChange={(e) => updatePanel(idx, { rows: Math.max(1, Number(e.target.value) || 1) })}
                          className="w-12 px-1.5 py-0.5 rounded border border-slate-300 text-center font-mono"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1">
                        Cols:
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={p.cols ?? (p.kind === "FRENCH_DOOR" ? 2 : 1)}
                          onChange={(e) => updatePanel(idx, { cols: Math.max(1, Number(e.target.value) || 1) })}
                          className="w-12 px-1.5 py-0.5 rounded border border-slate-300 text-center font-mono"
                        />
                      </label>
                    </div>
                  </div>
                  )
                )}
              </div>
            )}

            {/* Ventilation Section Dimensions */}
            {activeTab === "VENTILATION" && isVentilationType && (
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-3 text-xs">
                <div className="font-bold text-[#5D7043]">Dedicated Fan &amp; Glass Section Heights</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 mb-1">Fan Section Height (mm)</label>
                    <input
                      type="number"
                      value={drawingConfig.topHeightMm || 450}
                      onChange={(e) => setDrawingConfig({ ...drawingConfig, topHeightMm: Number(e.target.value) || 450 })}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 mb-1">Glass Section Height (mm)</label>
                    <input
                      type="number"
                      value={drawingConfig.bottomHeightMm || 1700}
                      onChange={(e) => setDrawingConfig({ ...drawingConfig, bottomHeightMm: Number(e.target.value) || 1700 })}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 mb-1">Fan Section Width (mm)</label>
                    <input
                      type="number"
                      value={drawingConfig.fanWidthMm || 400}
                      onChange={(e) => setDrawingConfig({ ...drawingConfig, fanWidthMm: Number(e.target.value) || 400 })}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-700 mb-1">Top Glass Width (mm)</label>
                    <input
                      type="number"
                      value={drawingConfig.glassWidthMm || 400}
                      onChange={(e) => setDrawingConfig({ ...drawingConfig, glassWidthMm: Number(e.target.value) || 400 })}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono font-bold"
                    />
                  </div>
                </div>
                <div className="text-[11px] text-slate-500 italic">
                  Note: Total Height = Fan Section Height ({drawingConfig.topHeightMm || 450} mm) + Glass Section Height ({drawingConfig.bottomHeightMm || 1700} mm) = {(drawingConfig.topHeightMm || 450) + (drawingConfig.bottomHeightMm || 1700)} mm.
                </div>
              </div>
            )}
          </form>

          {/* Right Column: Dynamic Live Technical Drawing CAD Preview (5 cols) */}
          <div className="lg:col-span-5 p-5 bg-[#F6F7F3] flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold tracking-wide uppercase text-[#5D7043] flex items-center gap-1.5">
                  <Eye className="w-4 h-4" /> Live Dynamic Drawing
                </span>
                <div className="flex items-center gap-1">
                  {form.designMode === "UPLOAD" && form.cadFileUrl && (
                    <button
                      type="button"
                      onClick={() => setShowOverlay((v) => !v)}
                      className={`px-2 py-1 rounded text-[10px] font-semibold border transition ${
                        showOverlay
                          ? "bg-[#5D7043] text-white border-[#5D7043]"
                          : "bg-white text-[#252820] border-[#E2E5DC]"
                      }`}
                    >
                      {showOverlay ? "Overlay On" : "Overlay Off"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                    className="p-1 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-slate-700"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom(1)}
                    className="px-1.5 py-0.5 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-[10px] font-mono font-semibold text-slate-700"
                    title="Fit to Screen"
                  >
                    {Math.round(previewZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
                    className="p-1 rounded border border-[#E2E5DC] bg-white hover:bg-[#E9EDE3] text-slate-700"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {form.designMode === "UPLOAD" && !form.cadFileUrl && (
                <div className="mb-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  Upload a CAD file on the left to use it as the base drawing under this editable layout.
                </div>
              )}

              {/* Live Canvas */}
              <div className="bg-white border border-[#E2E5DC] rounded-xl p-3 shadow-sm overflow-auto max-h-[430px] flex items-center justify-center">
                <div
                  style={{
                    transform: `scale(${previewZoom})`,
                    transformOrigin: "center center",
                    width: "100%",
                  }}
                  className="transition-transform duration-150"
                >
                  <TechnicalDrawingSvg
                    widthMm={form.defaultWidthMm}
                    heightMm={form.defaultHeightMm}
                    drawingType={form.drawingType}
                    drawingConfig={drawingConfig}
                    backgroundCadUrl={form.designMode === "UPLOAD" ? form.cadFileUrl : null}
                    backgroundCadFormat={form.cadFileFormat}
                    showOverlay={form.designMode === "UPLOAD" ? showOverlay : true}
                    showValidationErrors
                    code={form.code || "PREVIEW"}
                    location={form.designMode === "UPLOAD" ? "Uploaded CAD + Overlay" : "Admin CAD Preview"}
                  />
                </div>
              </div>

              {/* Specifications summary */}
              <div className="mt-4 p-3 bg-white border border-[#E2E5DC] rounded-xl text-xs space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-400">Design Mode:</span>
                  <span className="font-semibold text-[#5D7043]">
                    {form.designMode === "UPLOAD"
                      ? `Uploaded CAD (${form.cadFileFormat || "Pending"}) + Overlay`
                      : "Manual CAD Editor"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Panels:</span>
                  <span className="font-semibold text-slate-800">{drawingConfig.panels.length} sashes</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tracks / Frame Depth:</span>
                  <span className="font-semibold text-slate-800">
                    {drawingConfig.trackCount || 1} Track • {drawingConfig.frameDepthMm || 60} mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Orientation:</span>
                  <span className="font-semibold text-slate-800">{drawingConfig.viewSide || "INSIDE"} View</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status:</span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-emerald-700">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    Active in Catalogue
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-[#E2E5DC] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#E2E5DC] bg-white text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="drawing-editor-form"
                disabled={saving}
                className="px-5 py-2 text-xs font-bold rounded-lg bg-[#5D7043] text-white hover:bg-[#465633] transition-colors shadow-sm inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving ? "Saving..." : <><Check className="w-4 h-4" /> {submitLabel || "Save Drawing Template"}</>}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

