export type PanelKind =
  | "SLIDE_GLASS"
  | "SLIDE_MESH"
  | "FIXED"
  | "OPENABLE_LEFT"
  | "OPENABLE_RIGHT"
  | "TILT_TURN"
  | "TOP_HUNG"
  | "VENTILATION"
  | "FRENCH_DOOR"
  | "GLASS_PANEL"
  | "SHOWER_DOOR"
  | "CORNER_POST";

export type SlideDirection = "LEFT" | "RIGHT" | "BOTH" | "NONE";

export type PanelMaterial =
  | "GLASS"
  | "WOOD"
  | "ALUMINIUM"
  | "MESH"
  | "UPVC_PANEL"
  | "LOUVER";

export interface PanelSectionConfig {
  id: string;
  label: string;
  material: PanelMaterial;
  heightMm: number;
  rows?: number;
  cols?: number;
}

export interface DrawingPanelConfig {
  id: string;
  label: string; // e.g., G, M, F, O, V, TT, TH, SD, W1
  kind: PanelKind;
  material?: PanelMaterial;
  widthRatio: number; // relative or mm
  widthMm?: number;
  heightMm?: number;
  xMm?: number;
  yMm?: number;
  thicknessMm?: number;
  slideDirection?: SlideDirection;
  rows?: number; // for French doors or louvers
  cols?: number;
  sections?: PanelSectionConfig[];
  pattern?:
    | "NONE"
    | "STEPPED_DIAGONAL_L"
    | "STEPPED_DIAGONAL_R"
    | "CNC_HOURGLASS"
    | "CHEVRON_WOOD"
    | "MESH_TOP_METAL_BOTTOM"
    | "GEO_PARQUET_1"
    | "GEO_PARQUET_2"
    | "GEO_PARQUET_3"
    | "CHEVRON_4P_OUTER_L"
    | "CHEVRON_4P_INNER_L"
    | "CHEVRON_4P_INNER_R"
    | "CHEVRON_4P_OUTER_R";
}

export interface DrawingConfig {
  panels: DrawingPanelConfig[];
  viewSide: "INSIDE" | "OUTSIDE";
  layoutMode?: "AUTO" | "FREEFORM";
  trackCount?: number;
  frameDepthMm?: number;
  isLType?: boolean;
  frameStyle?: "UPVC" | "METAL" | "ALUMINIUM" | "DOMAL" | "FRAMELESS";
  topHeightMm?: number;
  bottomHeightMm?: number;
  fanWidthMm?: number;
  glassWidthMm?: number;
  linkWidths?: boolean;
  hasSectionDimensions?: boolean;
  showTopView?: boolean;
}

export function getProductFrameDepthMm(
  trackInfo?: string | null,
  trackCount?: number,
  frameStyle?: string
): number {
  if (trackInfo) {
    const match = trackInfo.match(/(\d+)\s*(?:mm)?/i);
    if (match) {
      const val = parseInt(match[1], 10);
      if (val >= 40 && val <= 300) return val;
    }
  }
  if (trackCount === 4) return 150;
  if (trackCount === 3) return 112;
  if (trackCount === 2) return 74;
  if (frameStyle === "FRAMELESS") return 45;
  if (frameStyle === "DOMAL") return 65;
  if (frameStyle === "METAL") return 50;
  return 60;
}

export const DRAWING_TYPE_LABELS: Record<string, string> = {
  // Infinity Metal
  FRENCH_DOOR: "Infinity Metal French Door (Grid)",
  FRENCH_DOUBLE_DOOR: "French Double Door (Grid)",
  FRENCH_SINGLE_DOOR: "French Single Door (Grid)",
  FRENCH_SLIDING_DOOR: "French Sliding Door (Grid)",
  FIXED_FRENCH_WINDOW: "Fixed French Window (Grid)",
  OPENABLE_FRENCH_WINDOW: "Openable French Window (Grid)",
  COMBINATION_DOOR_WINDOW: "Combination Door and Window",
  METAL_WINDOW: "Infinity Metal Window (Grid)",

  // uPVC Designs
  SLIDING_2_TRACK: "2 Track Sliding System",
  SLIDING_2_TRACK_WINDOW: "2 Track Sliding Window",
  SLIDING_2_TRACK_DOOR: "2 Track Sliding Door",
  SLIDING_3_TRACK_WINDOW: "3 Track Sliding Window",
  SLIDING_3_TRACK_DOOR: "3 Track Sliding Door",
  SD_3_TRACK: "SD 3 Track Door/Window",
  SLIDING_3_TRACK_2G1M: "3 Track – 2 Glass 1 Mesh",
  SLIDING_4_TRACK_WINDOW: "4 Track Sliding Window",
  SLIDING_4_TRACK_DOOR: "4 Track Sliding Door",
  FIXED_WINDOW: "Fixed Window",
  OPENABLE_WINDOW: "Openable Window",
  CASEMENT_WINDOW: "Casement Window",
  TILT_TURN_WINDOW: "Tilt and Turn Window",
  TOP_HUNG_WINDOW: "Top Hung Window",
  COMBINATION_WINDOW: "Combination Window",
  L_TYPE_FIXED_3_TRACK: "L-Type Fixed 3 Track",
  OPENABLE_FIXED: "Openable – Fixed Combination",
  VENTILATION: "Ventilation Window (Louvers + Glass)",
  VENTILATION_WINDOW: "Ventilation Window",
  VENTILATION_FAN: "Ventilation with Fan (Fan + Glass Sections)",
  SLIDING_DOOR_MESH: "Sliding Door with Mesh",
  SLIDING_WINDOW_MESH: "Sliding Window with Mesh",
  LIFT_SLIDE_DOOR: "Lift and Slide Door",
  CORNER_SLIDING_WINDOW: "Corner Sliding Window",

  // Aluminium Systems
  ALU_SLIDING_WINDOW: "Aluminium Sliding Window",
  ALU_SLIDING_DOOR: "Aluminium Sliding Door",
  ALU_CASEMENT_WINDOW: "Aluminium Casement Window",
  ALU_FIXED_WINDOW: "Aluminium Fixed Window",
  ALU_OPENABLE_WINDOW: "Aluminium Openable Window",
  ALUMINIUM_PARTITION: "Aluminium Partition",
  ALU_FRENCH_DOOR: "Aluminium French Door",
  ALU_COMBINATION_WINDOW: "Aluminium Combination Window",
  OPENABLE_CASEMENT: "Openable Casement Window",

  // Domal Systems
  DOMAL_SLIDING_WINDOW: "Domal Sliding Window",
  DOMAL_SLIDING_DOOR: "Domal Sliding Door",
  DOMAL_FIXED_WINDOW: "Domal Fixed Window",
  DOMAL_OPENABLE_WINDOW: "Domal Openable Window",
  DOMAL_PARTITION: "Domal Partition",
  DOMAL_COMBINATION_WINDOW: "Domal Combination Window",

  // Glass Partitions
  FIXED_GLASS_PARTITION: "Fixed Glass Partition",
  SLIDING_GLASS_PARTITION: "Sliding Glass Partition",
  FRAMELESS_GLASS: "Frameless Glass Partition",
  FRAMELESS_GLASS_PARTITION: "Frameless Glass Partition",
  ALU_FRAME_GLASS_PARTITION: "Aluminium Frame Glass Partition",
  OFFICE_GLASS_PARTITION: "Office Glass Partition",
  TOUGHENED_GLASS_PARTITION: "Toughened Glass Partition",
  SHOWER_GLASS_PARTITION: "Shower Glass Partition",
};

export function getDefaultDrawingConfig(
  drawingType: string,
  totalWidthMm = 1800
): DrawingConfig {
  const mkPanel = (
    idx: number,
    label: string,
    kind: PanelKind,
    ratio: number,
    slideDirection: SlideDirection = "NONE",
    rows = 1,
    cols = 1
  ): DrawingPanelConfig => ({
    id: `p-${idx}`,
    label,
    kind,
    widthRatio: ratio,
    widthMm: Math.round(totalWidthMm * ratio),
    slideDirection,
    rows,
    cols,
  });

  switch (drawingType) {
    // ----------------- INFINITY METAL -----------------
    case "FRENCH_DOOR":
    case "FRENCH_DOUBLE_DOOR":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 1,
        frameDepthMm: 50,
        panels: [
          mkPanel(1, "FD-L", "FRENCH_DOOR", 0.5, "LEFT", 4, 2),
          mkPanel(2, "FD-R", "FRENCH_DOOR", 0.5, "RIGHT", 4, 2),
        ],
      };
    case "FRENCH_SINGLE_DOOR":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 1,
        frameDepthMm: 50,
        panels: [mkPanel(1, "FD", "FRENCH_DOOR", 1.0, "LEFT", 4, 2)],
      };
    case "FRENCH_SLIDING_DOOR":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 2,
        frameDepthMm: 75,
        panels: [
          mkPanel(1, "FSL-1", "FRENCH_DOOR", 0.5, "RIGHT", 4, 2),
          mkPanel(2, "FSL-2", "FRENCH_DOOR", 0.5, "LEFT", 4, 2),
        ],
      };
    case "FIXED_FRENCH_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 1,
        frameDepthMm: 50,
        panels: [
          mkPanel(1, "FFW-1", "FRENCH_DOOR", 0.5, "NONE", 3, 2),
          mkPanel(2, "FFW-2", "FRENCH_DOOR", 0.5, "NONE", 3, 2),
        ],
      };
    case "OPENABLE_FRENCH_WINDOW":
    case "METAL_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 1,
        frameDepthMm: 50,
        panels: [
          mkPanel(1, "F", "FRENCH_DOOR", 0.34, "NONE", 3, 1),
          mkPanel(2, "O", "OPENABLE_LEFT", 0.33, "LEFT", 3, 1),
          mkPanel(3, "F", "FRENCH_DOOR", 0.33, "NONE", 3, 1),
        ],
      };
    case "COMBINATION_DOOR_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "METAL",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "W", "OPENABLE_LEFT", 0.35, "NONE", 3, 1),
          mkPanel(2, "D", "FRENCH_DOOR", 0.65, "LEFT", 4, 2),
        ],
      };

    // ----------------- uPVC & SLIDING -----------------
    case "SLIDING_2_TRACK":
    case "SLIDING_2_TRACK_WINDOW":
    case "SLIDING_2_TRACK_DOOR":
    case "ALU_SLIDING_WINDOW":
    case "DOMAL_SLIDING_WINDOW":
      return {
        viewSide: "INSIDE",
        trackCount: 2,
        frameDepthMm: 74,
        frameStyle: drawingType.startsWith("ALU")
          ? "ALUMINIUM"
          : drawingType.startsWith("DOM")
          ? "DOMAL"
          : "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.5, "RIGHT"),
          mkPanel(2, "G2", "SLIDE_GLASS", 0.5, "LEFT"),
        ],
      };
    case "SLIDING_3_TRACK_DOOR":
    case "SD_3_TRACK":
    case "SLIDING_3_TRACK_WINDOW":
    case "ALU_SLIDING_DOOR":
    case "DOMAL_SLIDING_DOOR":
      return {
        viewSide: "INSIDE",
        trackCount: 3,
        frameDepthMm: 112,
        frameStyle: drawingType.startsWith("ALU")
          ? "ALUMINIUM"
          : drawingType.startsWith("DOM")
          ? "DOMAL"
          : "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.334, "RIGHT"),
          mkPanel(2, "G2", "SLIDE_GLASS", 0.333, "BOTH"),
          mkPanel(3, "G3", "SLIDE_GLASS", 0.333, "LEFT"),
        ],
      };
    case "SLIDING_3_TRACK_2G1M":
    case "SLIDING_DOOR_MESH":
    case "SLIDING_WINDOW_MESH":
      return {
        viewSide: "INSIDE",
        trackCount: 3,
        frameDepthMm: 112,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.334, "RIGHT"),
          mkPanel(2, "G2", "SLIDE_GLASS", 0.333, "LEFT"),
          mkPanel(3, "M", "SLIDE_MESH", 0.333, "LEFT"),
        ],
      };
    case "SLIDING_4_TRACK_WINDOW":
    case "SLIDING_4_TRACK_DOOR":
      return {
        viewSide: "INSIDE",
        trackCount: 4,
        frameDepthMm: 150,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.25, "RIGHT"),
          mkPanel(2, "G2", "SLIDE_GLASS", 0.25, "RIGHT"),
          mkPanel(3, "G3", "SLIDE_GLASS", 0.25, "LEFT"),
          mkPanel(4, "M", "SLIDE_MESH", 0.25, "LEFT"),
        ],
      };
    case "LIFT_SLIDE_DOOR":
      return {
        viewSide: "INSIDE",
        trackCount: 2,
        frameDepthMm: 140,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "FIXED", "FIXED", 0.5, "NONE"),
          mkPanel(2, "LIFT-SLIDE", "SLIDE_GLASS", 0.5, "LEFT"),
        ],
      };
    case "CORNER_SLIDING_WINDOW":
      return {
        viewSide: "INSIDE",
        trackCount: 2,
        frameDepthMm: 80,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.45, "RIGHT"),
          mkPanel(2, "POST", "CORNER_POST", 0.1, "NONE"),
          mkPanel(3, "G2", "SLIDE_GLASS", 0.45, "LEFT"),
        ],
      };

    // ----------------- CASEMENT & OPENABLE -----------------
    case "CASEMENT_WINDOW":
    case "OPENABLE_CASEMENT":
    case "ALU_CASEMENT_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: drawingType.startsWith("ALU") ? "ALUMINIUM" : "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "O-L", "OPENABLE_LEFT", 0.5, "NONE"),
          mkPanel(2, "O-R", "OPENABLE_RIGHT", 0.5, "NONE"),
        ],
      };
    case "OPENABLE_WINDOW":
    case "ALU_OPENABLE_WINDOW":
    case "DOMAL_OPENABLE_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: drawingType.startsWith("ALU")
          ? "ALUMINIUM"
          : drawingType.startsWith("DOM")
          ? "DOMAL"
          : "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [mkPanel(1, "O", "OPENABLE_LEFT", 1.0, "NONE")],
      };
    case "TILT_TURN_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "UPVC",
        trackCount: 1,
        frameDepthMm: 68,
        panels: [mkPanel(1, "TT", "TILT_TURN", 1.0, "NONE")],
      };
    case "TOP_HUNG_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [mkPanel(1, "TH", "TOP_HUNG", 1.0, "NONE")],
      };

    // ----------------- FIXED & COMBINATIONS -----------------
    case "FIXED_WINDOW":
    case "ALU_FIXED_WINDOW":
    case "DOMAL_FIXED_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: drawingType.startsWith("ALU")
          ? "ALUMINIUM"
          : drawingType.startsWith("DOM")
          ? "DOMAL"
          : "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [mkPanel(1, "F", "FIXED", 1.0, "NONE")],
      };
    case "OPENABLE_FIXED":
      return {
        viewSide: "INSIDE",
        frameStyle: "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "O", "OPENABLE_LEFT", 0.5, "NONE"),
          mkPanel(2, "F", "FIXED", 0.5, "NONE"),
        ],
      };
    case "COMBINATION_WINDOW":
    case "ALU_COMBINATION_WINDOW":
    case "DOMAL_COMBINATION_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: drawingType.startsWith("ALU")
          ? "ALUMINIUM"
          : drawingType.startsWith("DOM")
          ? "DOMAL"
          : "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "F", "FIXED", 0.33, "NONE"),
          mkPanel(2, "O", "OPENABLE_LEFT", 0.34, "NONE"),
          mkPanel(3, "F", "FIXED", 0.33, "NONE"),
        ],
      };
    case "L_TYPE_FIXED_3_TRACK":
      return {
        viewSide: "INSIDE",
        trackCount: 3,
        isLType: true,
        frameDepthMm: 112,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "F", "FIXED", 0.25, "NONE"),
          mkPanel(2, "G1", "SLIDE_GLASS", 0.25, "RIGHT"),
          mkPanel(3, "G2", "SLIDE_GLASS", 0.25, "BOTH"),
          mkPanel(4, "M", "SLIDE_MESH", 0.25, "LEFT"),
        ],
      };

    // ----------------- VENTILATION -----------------
    case "VENTILATION":
    case "VENTILATION_WINDOW":
      return {
        viewSide: "INSIDE",
        frameStyle: "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "LOUVER", "VENTILATION", 0.5, "NONE", 6),
          mkPanel(2, "FIXED", "FIXED", 0.5, "NONE"),
        ],
      };
    case "VENTILATION_FAN":
      return {
        viewSide: "INSIDE",
        frameStyle: "UPVC",
        trackCount: 1,
        frameDepthMm: 60,
        topHeightMm: 450,
        bottomHeightMm: 1700,
        fanWidthMm: 400,
        glassWidthMm: 400,
        linkWidths: true,
        hasSectionDimensions: true,
        panels: [
          mkPanel(1, "FAN", "VENTILATION", 0.5, "NONE"),
          mkPanel(2, "F", "FIXED", 0.5, "NONE"),
        ],
      };

    // ----------------- ALUMINIUM & DOMAL FRENCH / PARTITIONS -----------------
    case "ALU_FRENCH_DOOR":
      return {
        viewSide: "INSIDE",
        frameStyle: "ALUMINIUM",
        trackCount: 1,
        frameDepthMm: 65,
        panels: [
          mkPanel(1, "AFD-1", "FRENCH_DOOR", 0.5, "LEFT", 3, 2),
          mkPanel(2, "AFD-2", "FRENCH_DOOR", 0.5, "RIGHT", 3, 2),
        ],
      };
    case "ALUMINIUM_PARTITION":
    case "DOMAL_PARTITION":
    case "ALU_FRAME_GLASS_PARTITION":
    case "OFFICE_GLASS_PARTITION":
      return {
        viewSide: "INSIDE",
        frameStyle: drawingType.includes("DOMAL") ? "DOMAL" : "ALUMINIUM",
        trackCount: 1,
        frameDepthMm: 65,
        panels: [
          mkPanel(1, "G1", "GLASS_PANEL", 0.34, "NONE"),
          mkPanel(2, "DOOR", "OPENABLE_LEFT", 0.33, "NONE"),
          mkPanel(3, "G2", "GLASS_PANEL", 0.33, "NONE"),
        ],
      };

    // ----------------- GLASS PARTITIONS -----------------
    case "FIXED_GLASS_PARTITION":
    case "TOUGHENED_GLASS_PARTITION":
      return {
        viewSide: "INSIDE",
        frameStyle: "FRAMELESS",
        trackCount: 1,
        frameDepthMm: 45,
        panels: [
          mkPanel(1, "G1", "GLASS_PANEL", 0.5, "NONE"),
          mkPanel(2, "G2", "GLASS_PANEL", 0.5, "NONE"),
        ],
      };
    case "FRAMELESS_GLASS":
    case "FRAMELESS_GLASS_PARTITION":
      return {
        viewSide: "INSIDE",
        frameStyle: "FRAMELESS",
        trackCount: 1,
        frameDepthMm: 45,
        panels: [
          mkPanel(1, "G1", "GLASS_PANEL", 0.34, "NONE"),
          mkPanel(2, "G2", "GLASS_PANEL", 0.33, "NONE"),
          mkPanel(3, "G3", "GLASS_PANEL", 0.33, "NONE"),
        ],
      };
    case "SLIDING_GLASS_PARTITION":
      return {
        viewSide: "INSIDE",
        frameStyle: "FRAMELESS",
        trackCount: 2,
        frameDepthMm: 60,
        panels: [
          mkPanel(1, "F1", "GLASS_PANEL", 0.33, "NONE"),
          mkPanel(2, "SLIDE", "SLIDE_GLASS", 0.34, "RIGHT"),
          mkPanel(3, "F2", "GLASS_PANEL", 0.33, "NONE"),
        ],
      };
    case "SHOWER_GLASS_PARTITION":
      return {
        viewSide: "INSIDE",
        frameStyle: "FRAMELESS",
        trackCount: 1,
        frameDepthMm: 45,
        panels: [
          mkPanel(1, "FIXED", "GLASS_PANEL", 0.45, "NONE"),
          mkPanel(2, "DOOR", "SHOWER_DOOR", 0.55, "RIGHT"),
        ],
      };

    default:
      return {
        viewSide: "INSIDE",
        trackCount: 3,
        frameDepthMm: 112,
        frameStyle: "UPVC",
        panels: [
          mkPanel(1, "G1", "SLIDE_GLASS", 0.334, "RIGHT"),
          mkPanel(2, "G2", "SLIDE_GLASS", 0.333, "LEFT"),
          mkPanel(3, "M", "SLIDE_MESH", 0.333, "LEFT"),
        ],
      };
  }
}

export function parseDrawingConfig(
  jsonStr: string | null | undefined,
  drawingType: string,
  widthMm: number
): DrawingConfig {
  if (jsonStr && jsonStr !== "{}") {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed && Array.isArray(parsed.panels) && parsed.panels.length > 0) {
        return parsed as DrawingConfig;
      }
    } catch {
      // fallback to default
    }
  }
  return getDefaultDrawingConfig(drawingType, widthMm);
}

export function computeVentilationFanMetrics(
  widthMm: number,
  heightMm: number,
  config?: DrawingConfig | null
) {
  const safeW = Math.max(200, Number(widthMm) || 800);
  const safeH = Math.max(300, Number(heightMm) || 2150);

  // Fan Height (Top section)
  const topMm =
    config?.topHeightMm && config.topHeightMm >= 50
      ? Math.round(config.topHeightMm)
      : Math.min(650, Math.max(200, Math.round(safeH * 0.25)));

  // Glass Height (Bottom section)
  const bottomMm =
    config?.bottomHeightMm && config.bottomHeightMm >= 50
      ? Math.round(config.bottomHeightMm)
      : Math.max(150, safeH - topMm);

  // Fan Width (Top left section)
  const fanMm =
    config?.fanWidthMm && config.fanWidthMm >= 50
      ? Math.round(config.fanWidthMm)
      : Math.min(topMm, Math.round(safeW * 0.5));

  // Glass Width (Top right section)
  const rightTopMm =
    config?.glassWidthMm && config.glassWidthMm >= 50
      ? Math.round(config.glassWidthMm)
      : Math.max(100, safeW - fanMm);

  return {
    safeW,
    safeH,
    topMm,
    bottomMm,
    fanMm,
    rightTopMm,
    linkWidths: config?.linkWidths ?? true,
  };
}

export function isVentilationProduct(
  drawingType?: string | null,
  name?: string | null,
  config?: DrawingConfig | null
): boolean {
  if (config?.hasSectionDimensions) return true;
  if (
    drawingType === "VENTILATION" ||
    drawingType === "VENTILATION_WINDOW" ||
    drawingType === "VENTILATION_FAN"
  )
    return true;
  if (name && /ventilation/i.test(name)) return true;
  return false;
}

export function inferPanelMaterial(panel: DrawingPanelConfig): PanelMaterial {
  if (panel.material) return panel.material;
  if (panel.kind === "SLIDE_MESH") return "MESH";
  if (panel.kind === "VENTILATION") return "LOUVER";
  if (panel.kind === "CORNER_POST") return "ALUMINIUM";
  return "GLASS";
}

export function isFreeformLayout(config?: DrawingConfig | null): boolean {
  if (!config) return false;
  if (config.layoutMode === "AUTO") return false;
  if (config.layoutMode === "FREEFORM") return true;
  return (config.panels || []).some(
    (p) => p.xMm !== undefined && p.yMm !== undefined && p.heightMm !== undefined
  );
}

export function convertAutoPanelsToFreeform(
  panels: DrawingPanelConfig[],
  totalWidthMm: number,
  totalHeightMm: number
): DrawingPanelConfig[] {
  const safeW = Math.max(1, Number(totalWidthMm) || 1800);
  const safeH = Math.max(1, Number(totalHeightMm) || 1500);
  const scaled = scaleAutoPanelWidths(safeW, panels, safeH);
  let cursorX = 0;

  return scaled.map((p, idx) => {
    const orig = panels[idx];
    const w = orig?.widthMm && orig.widthMm > 0 ? orig.widthMm : (p.widthMm ?? 400);
    const res: DrawingPanelConfig = {
      ...p,
      material: inferPanelMaterial(p),
      xMm: Number(cursorX.toFixed(2)),
      yMm: p.yMm ?? 0,
      widthMm: w,
      heightMm: orig?.heightMm && orig.heightMm > 0 ? orig.heightMm : safeH,
      thicknessMm: p.thicknessMm ?? 24,
    };
    cursorX += w;
    return res;
  });
}

export interface PanelLayoutValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  totalAreaMm2: number;
  occupiedAreaMm2: number;
  gapAreaMm2: number;
  occupancyPct: number;
  hasGaps: boolean;
  invalidPanelIndices: number[];
  overlappingPairs: Array<[number, number]>;
}

/**
 * Validates independent X, Y, Width, Height panel layout against overall dimensions.
 * Panels sharing a boundary edge (touching) are NOT treated as overlapping.
 */
export function validatePanelLayout(
  panels: DrawingPanelConfig[],
  totalWidthMm: number,
  totalHeightMm: number
): PanelLayoutValidation {
  const safeW = Math.max(1, Number(totalWidthMm) || 0);
  const safeH = Math.max(1, Number(totalHeightMm) || 0);
  const totalAreaMm2 = safeW * safeH;
  const errors: string[] = [];
  const warnings: string[] = [];
  const invalidSet = new Set<number>();
  const overlappingPairs: Array<[number, number]> = [];

  const rects = panels.map((p, idx) => {
    const x = Number(p.xMm ?? 0);
    const y = Number(p.yMm ?? 0);
    const w = Number(p.widthMm ?? 0);
    const h = Number(p.heightMm ?? 0);
    const label = p.label || `Panel #${idx + 1}`;

    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
      errors.push(`${label}: Width and Height must be greater than 0 mm.`);
      invalidSet.add(idx);
    }
    if (!Number.isFinite(x) || x < 0 || !Number.isFinite(y) || y < 0) {
      errors.push(`${label}: X and Y positions cannot be negative.`);
      invalidSet.add(idx);
    }
    if (x + w > safeW + 0.01) {
      errors.push(`${label}: Extends beyond right boundary (${x + w} mm > ${safeW} mm).`);
      invalidSet.add(idx);
    }
    if (y + h > safeH + 0.01) {
      errors.push(`${label}: Extends beyond bottom boundary (${y + h} mm > ${safeH} mm).`);
      invalidSet.add(idx);
    }

    // Validate internal vertical sections if defined
    if (Array.isArray(p.sections) && p.sections.length > 0) {
      let secSum = 0;
      for (const sec of p.sections) {
        const sh = Number(sec.heightMm || 0);
        if (!Number.isFinite(sh) || sh <= 0) {
          errors.push(`${label} → ${sec.label || "Section"}: Height must be greater than 0 mm.`);
          invalidSet.add(idx);
        } else {
          secSum += sh;
        }
      }
      if (secSum > h + 0.5) {
        errors.push(`${label}: Internal sections total (${secSum} mm) exceeds panel height (${h} mm).`);
        invalidSet.add(idx);
      } else if (Math.abs(secSum - h) > 0.5) {
        warnings.push(`${label}: Internal sections total ${secSum} mm of ${h} mm panel height.`);
      }
    }

    return { idx, label, x, y, w, h };
  });

  // Check pairwise overlaps (strictly positive intersection area; touching edges allowed)
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      if (a.w <= 0 || a.h <= 0 || b.w <= 0 || b.h <= 0) continue;
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (overlapX > 0.01 && overlapY > 0.01) {
        errors.push(
          `Overlap detected between ${a.label} and ${b.label} (${Math.round(overlapX)} × ${Math.round(overlapY)} mm).`
        );
        invalidSet.add(i);
        invalidSet.add(j);
        overlappingPairs.push([i, j]);
      }
    }
  }

  // Compute exact union area inside [0, safeW] x [0, safeH] via coordinate compression
  const clipped = rects
    .filter((r) => r.w > 0 && r.h > 0)
    .map((r) => ({
      x1: Math.max(0, Math.min(safeW, r.x)),
      y1: Math.max(0, Math.min(safeH, r.y)),
      x2: Math.max(0, Math.min(safeW, r.x + r.w)),
      y2: Math.max(0, Math.min(safeH, r.y + r.h)),
    }))
    .filter((r) => r.x2 > r.x1 && r.y2 > r.y1);

  let occupiedAreaMm2 = 0;
  if (clipped.length > 0) {
    const xs = Array.from(new Set(clipped.flatMap((r) => [r.x1, r.x2]))).sort((a, b) => a - b);
    const ys = Array.from(new Set(clipped.flatMap((r) => [r.y1, r.y2]))).sort((a, b) => a - b);
    for (let xi = 0; xi < xs.length - 1; xi++) {
      const dx = xs[xi + 1] - xs[xi];
      if (dx <= 0) continue;
      for (let yi = 0; yi < ys.length - 1; yi++) {
        const dy = ys[yi + 1] - ys[yi];
        if (dy <= 0) continue;
        const cx = (xs[xi] + xs[xi + 1]) / 2;
        const cy = (ys[yi] + ys[yi + 1]) / 2;
        if (clipped.some((r) => cx >= r.x1 && cx <= r.x2 && cy >= r.y1 && cy <= r.y2)) {
          occupiedAreaMm2 += dx * dy;
        }
      }
    }
  }

  const gapAreaMm2 = Math.max(0, Math.round(totalAreaMm2 - occupiedAreaMm2));
  const occupancyPct = totalAreaMm2 > 0 ? Number(((occupiedAreaMm2 / totalAreaMm2) * 100).toFixed(1)) : 0;
  const hasGaps = gapAreaMm2 > 1;
  if (hasGaps) {
    warnings.push(
      `Uncovered gap area detected: ${(gapAreaMm2 / 1_000_000).toFixed(3)} m² (${(100 - occupancyPct).toFixed(1)}% of overall frame).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    totalAreaMm2,
    occupiedAreaMm2: Math.round(occupiedAreaMm2),
    gapAreaMm2,
    occupancyPct,
    hasGaps,
    invalidPanelIndices: Array.from(invalidSet),
    overlappingPairs,
  };
}

export function scaleFreeformConfig(
  config: DrawingConfig,
  prevW: number,
  prevH: number,
  nextW: number,
  nextH: number
): DrawingConfig {
  const sx = prevW > 0 ? nextW / prevW : 1;
  const sy = prevH > 0 ? nextH / prevH : 1;
  return {
    ...config,
    panels: (config.panels || []).map((p) => ({
      ...p,
      xMm: p.xMm !== undefined ? Number((p.xMm * sx).toFixed(2)) : undefined,
      yMm: p.yMm !== undefined ? Number((p.yMm * sy).toFixed(2)) : undefined,
      widthMm: p.widthMm !== undefined ? Math.max(1, Number((p.widthMm * sx).toFixed(2))) : undefined,
      heightMm: p.heightMm !== undefined ? Math.max(1, Number((p.heightMm * sy).toFixed(2))) : undefined,
      sections: p.sections?.map((sec) => ({
        ...sec,
        heightMm: Math.max(1, Number((sec.heightMm * sy).toFixed(2))),
      })),
    })),
  };
}

/**
 * Evenly distributes totalWidthMm across all panels using exact integer millimetres
 * when totalWidthMm is an integer (distributing remainder +1 mm to trailing panels
 * so e.g. 2099/3 -> 699, 700, 700 and 1900/3 -> 633, 633, 634), or 2-decimal precision
 * for fractional overall widths, ensuring exact sum === totalWidthMm.
 */
export function distributePanelWidths(
  totalWidthMm: number,
  panels: DrawingPanelConfig[],
  defaultHeightMm?: number
): DrawingPanelConfig[] {
  const safeTotal = Math.max(1, Number(totalWidthMm) || 100);
  const count = Math.max(1, panels.length);
  const isIntTotal = Math.abs(safeTotal - Math.round(safeTotal)) < 0.001;

  let widths: number[];
  if (isIntTotal) {
    const intTotal = Math.max(count, Math.round(safeTotal));
    const baseW = Math.floor(intTotal / count);
    const rem = intTotal % count;
    widths = panels.map((_, idx) => (idx >= count - rem ? baseW + 1 : baseW));
  } else {
    const eachW = Number((safeTotal / count).toFixed(2));
    widths = panels.map((_, idx) =>
      idx === count - 1
        ? Number(Math.max(1, safeTotal - eachW * (count - 1)).toFixed(2))
        : eachW
    );
  }

  let cursorX = 0;
  return panels.map((p, idx) => {
    const w = widths[idx];
    const updated: DrawingPanelConfig = {
      ...p,
      widthMm: w,
      widthRatio: Number((w / safeTotal).toFixed(6)),
      xMm: Number(cursorX.toFixed(2)),
      yMm: p.yMm ?? 0,
      heightMm: p.heightMm ?? defaultHeightMm,
    };
    cursorX += w;
    return updated;
  });
}

/**
 * Proportionally scales AUTO-layout panel widths according to each panel's existing
 * widthRatio using largest-remainder integer rounding when totalWidthMm is an integer
 * so the sum of panel widths equals totalWidthMm with zero 1 mm discrepancy.
 */
export function scaleAutoPanelWidths(
  totalWidthMm: number,
  panels: DrawingPanelConfig[],
  defaultHeightMm?: number
): DrawingPanelConfig[] {
  const safeTotal = Math.max(1, Number(totalWidthMm) || 100);
  if (panels.length === 0) return panels;
  const totalRatio = panels.reduce((s, p) => s + (p.widthRatio || 0), 0);
  if (totalRatio <= 0) {
    return distributePanelWidths(safeTotal, panels, defaultHeightMm);
  }

  const ratios = panels.map((p) => (p.widthRatio || 1) / totalRatio);
  const isIntTotal = Math.abs(safeTotal - Math.round(safeTotal)) < 0.001;

  let widths: number[];
  if (isIntTotal) {
    const intTotal = Math.max(panels.length, Math.round(safeTotal));
    const exact = ratios.map((r) => intTotal * r);
    const floors = exact.map((v) => Math.max(1, Math.floor(v)));
    let diff = intTotal - floors.reduce((a, b) => a + b, 0);

    if (diff > 0) {
      // Distribute remaining +1 mm to panels with largest fractional part (ties broken from trailing panels)
      const order = exact
        .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
        .sort((a, b) => (Math.abs(b.frac - a.frac) > 1e-6 ? b.frac - a.frac : b.idx - a.idx));
      for (let k = 0; k < diff; k++) {
        floors[order[k % order.length].idx] += 1;
      }
    } else if (diff < 0) {
      for (let k = floors.length - 1; k >= 0 && diff < 0; k--) {
        if (floors[k] > 1) {
          const take = Math.min(floors[k] - 1, -diff);
          floors[k] -= take;
          diff += take;
        }
      }
    }
    widths = floors;
  } else {
    let usedW = 0;
    widths = ratios.map((ratio, idx) => {
      const w =
        idx === panels.length - 1
          ? Number(Math.max(1, safeTotal - usedW).toFixed(2))
          : Number(Math.max(1, safeTotal * ratio).toFixed(2));
      usedW += w;
      return w;
    });
  }

  let cursorX = 0;
  return panels.map((p, idx) => {
    const w = widths[idx];
    const updated: DrawingPanelConfig = {
      ...p,
      widthMm: w,
      widthRatio: Number(ratios[idx].toFixed(6)),
      xMm: Number(cursorX.toFixed(2)),
      yMm: p.yMm ?? 0,
      heightMm: p.heightMm ?? defaultHeightMm,
    };
    cursorX += w;
    return updated;
  });
}

export interface ProfileColorPalette {
  frameFill: string;
  frameStroke: string;
  sashFill: string;
}

/**
 * Resolves consistent frame and sash colors from a profileColour label
 * and frameStyle across both web SVG and PDF CAD renderers.
 */
export function resolveProfileColors(
  colour?: string | null,
  frameStyle?: string | null
): ProfileColorPalette {
  const isMetal = frameStyle === "METAL";
  const isFrameless = frameStyle === "FRAMELESS";
  const defaultFrameStroke = isMetal ? "#0f172a" : "#1e293b";
  const defaultFrameFill = isMetal ? "#334155" : isFrameless ? "#f8fafc" : "#f1f5f9";
  const defaultSashFill = isMetal ? "#475569" : isFrameless ? "#ffffff" : "#ffffff";

  if (!colour || !colour.trim()) {
    return { frameFill: defaultFrameFill, frameStroke: defaultFrameStroke, sashFill: defaultSashFill };
  }
  const c = colour.trim().toLowerCase();
  if (c.includes("white")) return { frameFill: "#f8fafc", frameStroke: "#475569", sashFill: "#ffffff" };
  if (c.includes("charcoal")) return { frameFill: "#2b2e33", frameStroke: "#0f172a", sashFill: "#33373d" };
  if (c.includes("matte black") || c === "black") return { frameFill: "#18181b", frameStroke: "#09090b", sashFill: "#27272a" };
  if (c.includes("anthracite")) return { frameFill: "#3f464d", frameStroke: "#1e293b", sashFill: "#4b5563" };
  if (c.includes("silver")) return { frameFill: "#cbd5e1", frameStroke: "#475569", sashFill: "#e2e8f0" };
  if (c.includes("grey") || c.includes("gray")) return { frameFill: "#94a3b8", frameStroke: "#334155", sashFill: "#cbd5e1" };
  if (c.includes("golden oak")) return { frameFill: "#c68b59", frameStroke: "#7c4a1d", sashFill: "#d49b6a" };
  if (c.includes("dark oak")) return { frameFill: "#5c4033", frameStroke: "#2d1e17", sashFill: "#6f4e37" };
  if (c.includes("wood")) return { frameFill: "#b6834c", frameStroke: "#6b3e14", sashFill: "#c9965b" };
  if (c.includes("brown")) return { frameFill: "#6d4c41", frameStroke: "#3e2723", sashFill: "#795548" };
  return { frameFill: defaultFrameFill, frameStroke: defaultFrameStroke, sashFill: defaultSashFill };
}

export interface PanelRowMetric {
  rowIndex: number;
  yMm: number;
  widthSumMm: number;
}

export interface PanelDimensionMetrics {
  resolvedWidths: number[];
  resolvedHeights: number[];
  rows: PanelRowMetric[];
  maxRowWidthMm: number;
  minRowWidthMm: number;
  widestRowIndex: number;
  narrowestRowIndex: number;
  occupiedHeightMm: number;
  diffW: number;
  exceedsW: boolean;
  exceedsH: boolean;
}

/**
 * Computes horizontal row-by-row width sums and occupied vertical height
 * so stacked rows (e.g. transoms + main panels) validate independently against overallWidthMm.
 */
export function computePanelDimensionMetrics(
  panels: DrawingPanelConfig[],
  overallWidthMm: number,
  overallHeightMm: number,
  isFreeform: boolean
): PanelDimensionMetrics {
  const safeOverallW = Number.isFinite(Number(overallWidthMm)) && Number(overallWidthMm) > 0 ? Number(overallWidthMm) : 100;
  const safeOverallH = Number.isFinite(Number(overallHeightMm)) && Number(overallHeightMm) > 0 ? Number(overallHeightMm) : 100;
  const scaledFallback = !isFreeform
    ? scaleAutoPanelWidths(safeOverallW, panels, safeOverallH)
    : null;
  const resolvedWidths = panels.map((p, idx) => {
    if (p.widthMm !== undefined && Number.isFinite(Number(p.widthMm)) && Number(p.widthMm) > 0) {
      return Number(p.widthMm);
    }
    if (scaledFallback && scaledFallback[idx]?.widthMm) {
      return Number(scaledFallback[idx].widthMm);
    }
    return Math.round(safeOverallW / Math.max(1, panels.length));
  });
  const resolvedHeights = panels.map((p) => {
    const h = Number(p.heightMm ?? safeOverallH);
    return Number.isFinite(h) && h > 0 ? h : safeOverallH;
  });

  // Group panels by horizontal row (using yMm in freeform mode; single row in AUTO mode)
  const rowBuckets: Array<{ yMm: number; widthSumMm: number }> = [];
  if (!isFreeform) {
    const sum = Number(resolvedWidths.reduce((a, b) => a + b, 0).toFixed(2));
    rowBuckets.push({ yMm: 0, widthSumMm: sum });
  } else {
    panels.forEach((p, idx) => {
      const y = Number(p.yMm ?? 0);
      const bucket = rowBuckets.find((b) => Math.abs(b.yMm - y) < 1);
      if (bucket) {
        bucket.widthSumMm = Number((bucket.widthSumMm + resolvedWidths[idx]).toFixed(2));
      } else {
        rowBuckets.push({ yMm: y, widthSumMm: resolvedWidths[idx] });
      }
    });
    rowBuckets.sort((a, b) => a.yMm - b.yMm);
  }

  const rows: PanelRowMetric[] = rowBuckets.map((b, i) => ({
    rowIndex: i + 1,
    yMm: Number(b.yMm.toFixed(2)),
    widthSumMm: Number(b.widthSumMm.toFixed(2)),
  }));

  let maxRowWidthMm = 0;
  let minRowWidthMm = rows.length > 0 ? rows[0].widthSumMm : 0;
  let widestRowIndex = 1;
  let narrowestRowIndex = 1;

  for (const r of rows) {
    if (r.widthSumMm > maxRowWidthMm) {
      maxRowWidthMm = r.widthSumMm;
      widestRowIndex = r.rowIndex;
    }
    if (r.widthSumMm < minRowWidthMm) {
      minRowWidthMm = r.widthSumMm;
      narrowestRowIndex = r.rowIndex;
    }
  }

  const occupiedHeightMm = isFreeform
    ? Number(
        Math.max(
          ...panels.map((p, idx) => Number(p.yMm ?? 0) + resolvedHeights[idx]),
          0
        ).toFixed(2)
      )
    : Number(Math.max(...resolvedHeights, 0).toFixed(2));

  const exceedsW = maxRowWidthMm > overallWidthMm + 0.05;
  const exceedsH = occupiedHeightMm > overallHeightMm + 0.05;
  const diffW = exceedsW
    ? Number((overallWidthMm - maxRowWidthMm).toFixed(2))
    : Number((overallWidthMm - minRowWidthMm).toFixed(2));

  return {
    resolvedWidths,
    resolvedHeights,
    rows,
    maxRowWidthMm,
    minRowWidthMm,
    widestRowIndex,
    narrowestRowIndex,
    occupiedHeightMm,
    diffW,
    exceedsW,
    exceedsH,
  };
}
