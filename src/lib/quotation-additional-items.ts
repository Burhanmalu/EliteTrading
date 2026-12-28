export type AdditionalItemCategoryKey =
  | "BASIC"
  | "WINDOWS"
  | "LOCKS"
  | "GLASS_DESIGN";

export type AdditionalItemUnit = "Nos" | "Sq.Ft." | "Set" | "LS";

export interface AdditionalItemCatalogueEntry {
  itemNo: number;
  categoryKey: AdditionalItemCategoryKey;
  description: string;
  unit: AdditionalItemUnit;
  standardRate: number | null;
  minAreaSqFt: number | null;
}

export interface AdditionalItemCategoryDef {
  key: AdditionalItemCategoryKey;
  title: string;
  subtitle: string;
}

export interface SelectedAdditionalItem {
  id: string;
  itemNo: number;
  categoryKey: AdditionalItemCategoryKey;
  description: string;
  unit: AdditionalItemUnit;
  standardRate: number | null;
  minAreaSqFt: number | null;
  actualAreaSqFt: number | null;
  billableAreaSqFt: number | null;
  finalRate: number;
  quantity: number;
  amount: number;
}

export const ADDITIONAL_ITEM_CATEGORIES: AdditionalItemCategoryDef[] = [
  {
    key: "BASIC",
    title: "Basic Items",
    subtitle: "Standard French doors & site charges",
  },
  {
    key: "WINDOWS",
    title: "A) Windows",
    subtitle: "Mosquito net & openable glass windows",
  },
  {
    key: "LOCKS",
    title: "B) Locks",
    subtitle: "Mortoise dead-end & latch locks",
  },
  {
    key: "GLASS_DESIGN",
    title: "C) Glass & Design",
    subtitle: "Glass upgrade, hardware, laser & grill",
  },
];

export const ADDITIONAL_ITEM_CATALOGUE: AdditionalItemCatalogueEntry[] = [
  // Basic Items (1-6)
  {
    itemNo: 1,
    categoryKey: "BASIC",
    description: "Single leaf French door with frame & Panel in Standard design",
    unit: "Nos",
    standardRate: 11500,
    minAreaSqFt: 25,
  },
  {
    itemNo: 2,
    categoryKey: "BASIC",
    description: "Double leaf French door with frame & Panel in Standard design",
    unit: "Nos",
    standardRate: 16100,
    minAreaSqFt: 35,
  },
  {
    itemNo: 3,
    categoryKey: "BASIC",
    description: "Three leaf French door with frame & Panel in Standard design",
    unit: "Sq.Ft.",
    standardRate: 460,
    minAreaSqFt: 42,
  },
  {
    itemNo: 4,
    categoryKey: "BASIC",
    description: "Four leaf French door with frame & Panel in Standard design",
    unit: "Sq.Ft.",
    standardRate: 460,
    minAreaSqFt: 54,
  },
  {
    itemNo: 5,
    categoryKey: "BASIC",
    description: "Loading/Unloading/Lifting/Fitting charges for each set",
    unit: "Set",
    standardRate: null,
    minAreaSqFt: null,
  },
  {
    itemNo: 6,
    categoryKey: "BASIC",
    description: "Transportation from factory in your scope",
    unit: "LS",
    standardRate: null,
    minAreaSqFt: null,
  },

  // A) Windows (7-9)
  {
    itemNo: 7,
    categoryKey: "WINDOWS",
    description: "Fix mosquito net with openable glass window (upto 5 Sq.Ft.)",
    unit: "Nos",
    standardRate: 1750,
    minAreaSqFt: null,
  },
  {
    itemNo: 8,
    categoryKey: "WINDOWS",
    description: "Fix mosquito net with full openable glass window (upto 10 Sq.Ft.)",
    unit: "Nos",
    standardRate: 3400,
    minAreaSqFt: null,
  },
  {
    itemNo: 9,
    categoryKey: "WINDOWS",
    description: "Fix mosquito net with full openable glass window (beyond 10 Sq.Ft.)",
    unit: "Sq.Ft.",
    standardRate: 325,
    minAreaSqFt: null,
  },

  // B) Locks (10-12)
  {
    itemNo: 10,
    categoryKey: "LOCKS",
    description: "Mortoise dead end lock without handle for single leaf door",
    unit: "Nos",
    standardRate: 1600,
    minAreaSqFt: null,
  },
  {
    itemNo: 11,
    categoryKey: "LOCKS",
    description: "Mortoise latch lock with handle for single leaf door",
    unit: "Nos",
    standardRate: 1850,
    minAreaSqFt: null,
  },
  {
    itemNo: 12,
    categoryKey: "LOCKS",
    description: "Mortoise latch lock with handle for 2/3/4 leaf door",
    unit: "Nos",
    standardRate: 1700,
    minAreaSqFt: null,
  },

  // C) Glass & Design (13-21)
  {
    itemNo: 13,
    categoryKey: "GLASS_DESIGN",
    description: "Glass difference cost for One way/Frosted",
    unit: "Sq.Ft.",
    standardRate: 40,
    minAreaSqFt: null,
  },
  {
    itemNo: 14,
    categoryKey: "GLASS_DESIGN",
    description: "Extra Concealed Tower bolt at bottom",
    unit: "Nos",
    standardRate: 250,
    minAreaSqFt: null,
  },
  {
    itemNo: 15,
    categoryKey: "GLASS_DESIGN",
    description: "Extra SS/MS aldrop from outside",
    unit: "Nos",
    standardRate: 400,
    minAreaSqFt: null,
  },
  {
    itemNo: 16,
    categoryKey: "GLASS_DESIGN",
    description: "Movable SS finished door magnet",
    unit: "Nos",
    standardRate: 250,
    minAreaSqFt: null,
  },
  {
    itemNo: 17,
    categoryKey: "GLASS_DESIGN",
    description: "Laser cutting in 3mm MS sheet",
    unit: "Sq.Ft.",
    standardRate: 320,
    minAreaSqFt: null,
  },
  {
    itemNo: 18,
    categoryKey: "GLASS_DESIGN",
    description: "Laser cutting in 3mm MS sheet with sandwich in glass",
    unit: "Sq.Ft.",
    standardRate: 345,
    minAreaSqFt: null,
  },
  {
    itemNo: 19,
    categoryKey: "GLASS_DESIGN",
    description: "Customise grill design in sq. pipe/bars",
    unit: "Sq.Ft.",
    standardRate: 80,
    minAreaSqFt: null,
  },
  {
    itemNo: 20,
    categoryKey: "GLASS_DESIGN",
    description: "Customise grill design for vertical 4 bars",
    unit: "Sq.Ft.",
    standardRate: 50,
    minAreaSqFt: null,
  },
  {
    itemNo: 21,
    categoryKey: "GLASS_DESIGN",
    description: "Customise grill design for Warli pattern pipe",
    unit: "Sq.Ft.",
    standardRate: 100,
    minAreaSqFt: null,
  },
];

export function computeAdditionalItemAmount(
  finalRate: number,
  quantity: number,
  unit: AdditionalItemUnit = "Nos",
  actualAreaSqFt?: number | null,
  minAreaSqFt?: number | null
): { amount: number; actualAreaSqFt: number | null; billableAreaSqFt: number | null } {
  const rate = Math.max(0, Number(finalRate) || 0);
  const qty = Math.max(0, Number(quantity) || 0);
  if (unit === "Sq.Ft.") {
    const actual = Math.max(0, Number(actualAreaSqFt) || 0);
    const minArea = minAreaSqFt && minAreaSqFt > 0 ? Number(minAreaSqFt) : null;
    const billable = minArea ? Number(Math.max(actual, minArea).toFixed(2)) : Number(actual.toFixed(2));
    return {
      amount: Number((rate * billable * qty).toFixed(2)),
      actualAreaSqFt: Number(actual.toFixed(2)),
      billableAreaSqFt: billable,
    };
  }
  return {
    amount: Number((rate * qty).toFixed(2)),
    actualAreaSqFt: null,
    billableAreaSqFt: null,
  };
}

export function sumAdditionalItemsTotal(items: SelectedAdditionalItem[]): number {
  return Number(
    items.reduce((s, item) => s + Math.max(0, Number(item.amount) || 0), 0).toFixed(2)
  );
}

export function getCategorySubtotals(items: SelectedAdditionalItem[]): {
  BASIC: number;
  WINDOWS: number;
  LOCKS: number;
  GLASS_DESIGN: number;
  total: number;
} {
  const sub = { BASIC: 0, WINDOWS: 0, LOCKS: 0, GLASS_DESIGN: 0, total: 0 };
  for (const item of items) {
    const amt = Math.max(0, Number(item.amount) || 0);
    if (item.categoryKey in sub) {
      sub[item.categoryKey] = Number((sub[item.categoryKey] + amt).toFixed(2));
    }
    sub.total = Number((sub.total + amt).toFixed(2));
  }
  return sub;
}

export function normalizeAdditionalItems(
  raw: unknown,
  componentActualSqFt?: number | null
): SelectedAdditionalItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const itemNo = Number(item.itemNo) || idx + 1;
      const catalogueMatch = ADDITIONAL_ITEM_CATALOGUE.find((c) => c.itemNo === itemNo);
      const unit = (item.unit as AdditionalItemUnit) || catalogueMatch?.unit || "Nos";
      const minAreaSqFt =
        item.minAreaSqFt === null
          ? null
          : item.minAreaSqFt !== undefined
          ? Number(item.minAreaSqFt)
          : catalogueMatch?.minAreaSqFt ?? null;
      const finalRate = Math.max(0, Number(item.finalRate) || 0);
      const quantity = Math.max(0, Number(item.quantity) || 0);
      const actualSqFt =
        componentActualSqFt !== undefined && componentActualSqFt !== null
          ? Number(componentActualSqFt)
          : item.actualAreaSqFt !== null && item.actualAreaSqFt !== undefined
          ? Number(item.actualAreaSqFt)
          : null;
      const calc = computeAdditionalItemAmount(
        finalRate,
        quantity,
        unit,
        actualSqFt,
        minAreaSqFt
      );
      return {
        id: String(item.id || `item-${itemNo}-${idx}`),
        itemNo,
        categoryKey:
          (item.categoryKey as AdditionalItemCategoryKey) ||
          catalogueMatch?.categoryKey ||
          "BASIC",
        description: String(item.description || catalogueMatch?.description || ""),
        unit,
        standardRate:
          item.standardRate === null
            ? null
            : item.standardRate !== undefined
            ? Number(item.standardRate)
            : catalogueMatch?.standardRate ?? null,
        minAreaSqFt,
        actualAreaSqFt: calc.actualAreaSqFt,
        billableAreaSqFt: calc.billableAreaSqFt,
        finalRate,
        quantity,
        amount: calc.amount,
      };
    });
}

export function parseAdditionalItemsJson(
  jsonStr?: string | null,
  componentActualSqFt?: number | null
): SelectedAdditionalItem[] {
  if (!jsonStr) return [];
  try {
    return normalizeAdditionalItems(JSON.parse(jsonStr), componentActualSqFt);
  } catch {
    return [];
  }
}
