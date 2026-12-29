"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Save,
  Send,
  Layers,
  Sliders,
  Upload,
  CheckCircle2,
  AlertCircle,
  Building2,
  DollarSign,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  calculateSqFt,
  calculateQuotationTotals,
  calculateComponentProfit,
  calculateQuotationProfitability,
  formatINR,
  formatNumber,
} from "@/lib/format";

function nextLocalId(): string {
  return `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
import {
  DrawingConfig,
  DrawingPanelConfig,
  PanelKind,
  SlideDirection,
  getDefaultDrawingConfig,
  parseDrawingConfig,
  computeVentilationFanMetrics,
  isVentilationProduct,
  isFreeformLayout,
  scaleFreeformConfig,
  convertAutoPanelsToFreeform,
  validatePanelLayout,
  computePanelDimensionMetrics,
  scaleAutoPanelWidths,
  distributePanelWidths,
} from "@/lib/drawing-types";
import { QuotationCadViewer } from "./QuotationCadViewer";
import { DrawingEditorModal } from "./DrawingEditorModal";
import { QuotationAdditionalItemsSection } from "./QuotationAdditionalItemsSection";
import {
  SelectedAdditionalItem,
  normalizeAdditionalItems,
  parseAdditionalItemsJson,
  sumAdditionalItemsTotal,
} from "@/lib/quotation-additional-items";
import {
  ProductCatalogueModal,
  CatalogueCategory,
  CatalogueBrand,
  CatalogueProduct,
} from "./ProductCatalogueModal";

interface CustomerItem {
  id: string;
  customerCode: string;
  name: string;
  contactPerson: string;
  mobile: string;
  email?: string;
  billingAddress: string;
  city?: string;
  gstNumber?: string;
}

interface MasterOptionItem {
  id: string;
  optionType: string;
  name: string;
}

export interface ComponentDraft {
  localId: string;
  code: string;
  name: string;
  location: string;
  productId?: string | null;
  categoryName: string;
  brandId?: string | null;
  brandName?: string | null;
  purchasePrice?: number;
  rawPurchasePrice?: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  sqFtPerUnit: number;
  ratePerSqFt: number;
  unitPrice: number;
  totalValue: number;
  pricingItems: SelectedAdditionalItem[];
  isPriceOverridden: boolean;
  overrideReason?: string;
  drawingType: string;
  drawingConfig: DrawingConfig;
  customImageUrl?: string | null;
  showUpvcFields: boolean;
  profileSystem: string;
  glassType: string;
  profileColour: string;
  meshType: string;
  track: string;
  trackRi: string;
  slidingSash: string;
  slidingSashRi: string;
  flymeshSash: string;
  mullionRi: string;
  locking: string;
  handleColour: string;
  handleType: string;
  lockableEspag: string;
  rollerType: string;
  additionalAccess: string;
  remarks: string;
  rawWidth?: string;
  rawHeight?: string;
  rawQuantity?: string;
  rawOverallWidth?: string;
  rawOverallHeight?: string;
  rawFanWidth?: string;
  rawFanHeight?: string;
  rawGlassWidth?: string;
  rawGlassHeight?: string;
}

interface QuotationBuilderProps {
  quotationId?: string;
  initialQuotation?: Record<string, unknown> | null;
  defaultSalesperson: string;
  canFinance?: boolean;
}

export function QuotationBuilder({
  quotationId,
  initialQuotation,
  defaultSalesperson,
  canFinance = true,
}: QuotationBuilderProps) {
  const router = useRouter();

  const [companyProfiles, setCompanyProfiles] = useState<Record<string, Record<string, unknown>>>({});
  const [categories, setCategories] = useState<CatalogueCategory[]>([]);
  const [brands, setBrands] = useState<CatalogueBrand[]>([]);
  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [masterOptions, setMasterOptions] = useState<MasterOptionItem[]>([]);

  // Company & Manual Customer State
  const [companyBrand, setCompanyBrand] = useState<string>(
    (initialQuotation?.companyBrand as string) || "ELITE_TRADING"
  );
  const [customerName, setCustomerName] = useState<string>(
    (initialQuotation?.customerName as string) ||
      ((initialQuotation?.customer as Record<string, unknown>)?.name as string) ||
      ""
  );
  const [customerPhone, setCustomerPhone] = useState<string>(
    (initialQuotation?.customerPhone as string) ||
      ((initialQuotation?.customer as Record<string, unknown>)?.mobile as string) ||
      ""
  );
  const [customerAddress, setCustomerAddress] = useState<string>(
    (initialQuotation?.customerAddress as string) ||
      ((initialQuotation?.customer as Record<string, unknown>)?.billingAddress as string) ||
      ""
  );
  const [referredBy, setReferredBy] = useState<string>(
    (initialQuotation?.referredBy as string) || ""
  );
  const [referredByOptions, setReferredByOptions] = useState<string[]>([]);
  const [referredByOpen, setReferredByOpen] = useState<boolean>(false);
  const [siteContactPerson, setSiteContactPerson] = useState<string>(
    (initialQuotation?.siteContactPerson as string) || ""
  );
  const [siteContactNumber, setSiteContactNumber] = useState<string>(
    (initialQuotation?.siteContactNumber as string) || ""
  );
  const [quotationDate, setQuotationDate] = useState<string>(
    initialQuotation?.quotationDate
      ? String(initialQuotation.quotationDate).slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );
  const [quotationNumber, setQuotationNumber] = useState<string>(
    (initialQuotation?.quotationNumber as string) || ""
  );
  const [referenceNumber, setReferenceNumber] = useState<string>(
    (initialQuotation?.referenceNumber as string) || ""
  );
  const [salesperson, setSalesperson] = useState<string>(
    (initialQuotation?.salesperson as string) || defaultSalesperson
  );
  const [status, setStatus] = useState<string>(
    (initialQuotation?.status as string) || "Draft"
  );
  const PROFILE_COLOUR_OPTIONS = [
    "White",
    "Black",
    "Matte Black",
    "Matte Charcoal Black",
    "Anthracite Grey",
    "Grey",
    "Silver",
    "Brown",
    "Wood Finish",
    "Golden Oak",
    "Dark Oak",
  ];
  const initialColour =
    (initialQuotation?.profileColour as string) ||
    ((Array.isArray(initialQuotation?.components) &&
      (initialQuotation.components[0] as Record<string, unknown>)?.profileColour) as string) ||
    "";
  const isInitialCustom =
    Boolean(initialColour) && !PROFILE_COLOUR_OPTIONS.includes(initialColour);
  const [profileColour, setProfileColour] = useState<string>(
    isInitialCustom ? "Custom Colour" : initialColour
  );
  const [customProfileColour, setCustomProfileColour] = useState<string>(
    isInitialCustom ? initialColour : ""
  );
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});
  const [additionalItems] = useState<SelectedAdditionalItem[]>([]);
  const effectiveProfileColour =
    profileColour === "Custom Colour" ? customProfileColour.trim() : profileColour;

  const applyCommonProfileColour = (colourVal: string) => {
    setComponents((prev) =>
      prev.map((c) => ({
        ...c,
        profileColour: colourVal,
      }))
    );
  };

  const [remarks, setRemarks] = useState<string>(
    (initialQuotation?.remarks as string) || ""
  );

  // Summary / Tax / Charges state
  const [gstPercent, setGstPercent] = useState<number>(
    initialQuotation?.gstPercent !== undefined ? Number(initialQuotation.gstPercent) : 18
  );
  const [taxTreatment, setTaxTreatment] = useState<string>(
    (initialQuotation?.taxTreatment as string) || "EXCLUSIVE"
  );
  const [discountType, setDiscountType] = useState<string>(
    (initialQuotation?.discountType as string) || "PERCENT"
  );
  const [discountValue, setDiscountValue] = useState<number>(
    Number(initialQuotation?.discountValue || 0)
  );
  const [transportCharges, setTransportCharges] = useState<number>(
    Number(initialQuotation?.transportCharges || 0)
  );
  const [installationCharges, setInstallationCharges] = useState<number>(
    Number(initialQuotation?.installationCharges || 0)
  );
  const [otherCharges, setOtherCharges] = useState<number>(
    Number(initialQuotation?.otherCharges || 0)
  );
  const [termsText, setTermsText] = useState<string>(
    (initialQuotation?.termsText as string) ||
      "General Terms and Conditions as per official Elite Trading 20-point policy apply (refer to the General Terms and Conditions section in the quotation document)."
  );

  // Components
  const [components, setComponents] = useState<ComponentDraft[]>(() => {
    if (Array.isArray(initialQuotation?.components)) {
      return (initialQuotation.components as Array<Record<string, unknown>>).map((c, idx) => ({
        localId: String(c.id || `comp-${idx}-${Date.now()}`),
        code: String(c.code || `W${idx + 1}`),
        name: String(c.name || ""),
        location: String(c.location || ""),
        productId: (c.productId as string) || null,
        categoryName: String(c.categoryName || ""),
        brandId: (c.brandId as string) || null,
        brandName: (c.brandName as string) || (c.brand as { name?: string } | null)?.name || null,
        purchasePrice: Math.max(0, Number(c.purchasePrice) || 0),
        widthMm: Number(c.widthMm) || 1800,
        heightMm: Number(c.heightMm) || 1500,
        quantity: Number(c.quantity) || 1,
        sqFtPerUnit: Number(c.sqFtPerUnit) || 0,
        ratePerSqFt: 0,
        pricingItems: (() => {
          const sq = Number(c.sqFtPerUnit) || 0;
          return parseAdditionalItemsJson(String(c.pricingItemsJson || "[]"), sq);
        })(),
        unitPrice: (() => {
          const sq = Number(c.sqFtPerUnit) || 0;
          const items = parseAdditionalItemsJson(String(c.pricingItemsJson || "[]"), sq);
          const tot = sumAdditionalItemsTotal(items);
          const qty = Number(c.quantity) || 1;
          return qty > 0 ? Number((tot / qty).toFixed(2)) : 0;
        })(),
        totalValue: (() => {
          const sq = Number(c.sqFtPerUnit) || 0;
          const items = parseAdditionalItemsJson(String(c.pricingItemsJson || "[]"), sq);
          return sumAdditionalItemsTotal(items);
        })(),
        isPriceOverridden: false,
        overrideReason: String(c.overrideReason || ""),
        drawingType: String(c.drawingType || "SLIDING_3_TRACK_WINDOW"),
        drawingConfig: parseDrawingConfig(
          String(c.drawingConfigJson || "{}"),
          String(c.drawingType || "SLIDING_3_TRACK_WINDOW"),
          Number(c.widthMm) || 1800
        ),
        customImageUrl: (c.customImageUrl as string) || null,
        showUpvcFields: Boolean(c.showUpvcFields),
        profileSystem: String(c.profileSystem || ""),
        glassType: String(c.glassType || ""),
        profileColour: String(c.profileColour || ""),
        meshType: String(c.meshType || ""),
        track: String(c.track || ""),
        trackRi: String(c.trackRi || ""),
        slidingSash: String(c.slidingSash || ""),
        slidingSashRi: String(c.slidingSashRi || ""),
        flymeshSash: String(c.flymeshSash || ""),
        mullionRi: String(c.mullionRi || ""),
        locking: String(c.locking || ""),
        handleColour: String(c.handleColour || ""),
        handleType: String(c.handleType || ""),
        lockableEspag: String(c.lockableEspag || ""),
        rollerType: String(c.rollerType || ""),
        additionalAccess: String(c.additionalAccess || ""),
        remarks: String(c.remarks || ""),
      }));
    }
    return [];
  });

  // Catalogue Modal State
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [expandedPanelEditor, setExpandedPanelEditor] = useState<Record<string, boolean>>({});
  const [rawPanelInputs, setRawPanelInputs] = useState<Record<string, string>>({});
  const [editingDrawingIndex, setEditingDrawingIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const customerNameRef = useRef<HTMLInputElement | null>(null);
  const quotationDateRef = useRef<HTMLInputElement | null>(null);

  // Brand Creation Modal State
  const [newBrandModalOpen, setNewBrandModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandTargetCompIndex, setNewBrandTargetCompIndex] = useState<number | null>(null);
  const [creatingBrand, setCreatingBrand] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/catalogue").then((r) => r.json()),
      fetch("/api/brands").then((r) => r.json()).catch(() => []),
    ]).then(([catData, brandData]) => {
      setCategories(catData.categories || []);
      const mergedBrands = Array.isArray(brandData) && brandData.length > 0
        ? brandData
        : catData.brands || [];
      setBrands(mergedBrands);
      setProducts(catData.products || []);
      setMasterOptions(catData.masterOptions || []);
      setReferredByOptions(Array.isArray(catData.referredByOptions) ? catData.referredByOptions : []);
      if (catData?.companies) {
        setCompanyProfiles(catData.companies);
        if (!quotationId && !initialQuotation) {
          const active = catData.companies[companyBrand];
          if (active?.defaultGstPercent !== undefined) {
            setGstPercent(Number(active.defaultGstPercent));
          }
          if (active?.defaultTermsText) {
            setTermsText(String(active.defaultTermsText));
          }
        }
      }
    });
  }, []);

  const handleCompanyBrandChange = (nextBrand: string) => {
    setCompanyBrand(nextBrand);
    if (!quotationId) {
      const profile = companyProfiles[nextBrand];
      if (profile) {
        if (profile.defaultGstPercent !== undefined) {
          setGstPercent(Number(profile.defaultGstPercent));
        }
        if (profile.defaultTermsText) {
          setTermsText(String(profile.defaultTermsText));
        }
      }
    }
  };

  const handleCreateBrand = async () => {
    if (!newBrandName.trim()) return;
    setCreatingBrand(true);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newBrandName.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Failed to create brand");
        return;
      }
      const created = await res.json();
      setBrands((prev) => {
        if (prev.some((b) => b.id === created.id)) return prev;
        return [...prev, created];
      });
      if (newBrandTargetCompIndex !== null) {
        updateComponent(newBrandTargetCompIndex, {
          brandId: created.id,
          brandName: created.name,
        });
      }
      setNewBrandName("");
      setNewBrandModalOpen(false);
    } catch (err) {
      console.error("Error creating brand:", err);
    } finally {
      setCreatingBrand(false);
    }
  };

  const recalcComponent = (comp: ComponentDraft): ComponentDraft => {
    const sqFtPerUnit = calculateSqFt(comp.widthMm, comp.heightMm);
    const pricingItems = normalizeAdditionalItems(comp.pricingItems || [], sqFtPerUnit);
    const totalValue = sumAdditionalItemsTotal(pricingItems);
    const qty = Math.max(1, comp.quantity || 1);
    const unitPrice = Number((totalValue / qty).toFixed(2));
    return {
      ...comp,
      sqFtPerUnit,
      ratePerSqFt: 0,
      isPriceOverridden: false,
      pricingItems,
      unitPrice,
      totalValue,
    };
  };

  const updateComponent = (index: number, patch: Partial<ComponentDraft>) => {
    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;
        const merged = { ...c, ...patch };
        if (
          patch.widthMm !== undefined &&
          !patch.drawingConfig &&
          merged.drawingConfig?.panels
        ) {
          if (isFreeformLayout(merged.drawingConfig)) {
            merged.drawingConfig = scaleFreeformConfig(
              merged.drawingConfig,
              c.widthMm,
              c.heightMm,
              merged.widthMm,
              merged.heightMm
            );
          } else {
            merged.drawingConfig = {
              ...merged.drawingConfig,
              panels: scaleAutoPanelWidths(merged.widthMm, merged.drawingConfig.panels, merged.heightMm),
            };
          }
        }
        return recalcComponent(merged);
      })
    );
  };

  // Helper for Width and Height typing (allows decimals, positive only, no spinners)
  const handleDimensionChange = (
    index: number,
    field: "widthMm" | "heightMm",
    rawField: "rawWidth" | "rawHeight",
    inputValue: string
  ) => {
    // Keep only numbers and at most one decimal dot
    let cleaned = inputValue.replace(/[^0-9.]/g, "");
    const dotParts = cleaned.split(".");
    if (dotParts.length > 2) {
      cleaned = dotParts[0] + "." + dotParts.slice(1).join("");
    }

    const targetCompId = components[index]?.localId;
    const parsedForClear = parseFloat(cleaned);
    if (targetCompId && !isNaN(parsedForClear) && parsedForClear > 0) {
      setRawPanelInputs((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.startsWith(`${targetCompId}:`)) delete next[k];
        }
        return next;
      });
    }

    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;

        const parsed = parseFloat(cleaned);
        const validNum = !isNaN(parsed) && parsed > 0;

        const merged: ComponentDraft = {
          ...c,
          [rawField]: cleaned,
          ...(validNum ? { [field]: parsed } : {}),
        };

        if (validNum && (field === "widthMm" || field === "heightMm") && merged.drawingConfig?.panels) {
          if (isFreeformLayout(merged.drawingConfig)) {
            merged.drawingConfig = scaleFreeformConfig(
              merged.drawingConfig,
              c.widthMm,
              c.heightMm,
              merged.widthMm,
              merged.heightMm
            );
          } else if (field === "widthMm") {
            merged.drawingConfig = {
              ...merged.drawingConfig,
              panels: scaleAutoPanelWidths(merged.widthMm, merged.drawingConfig.panels, merged.heightMm),
            };
          } else if (field === "heightMm") {
            merged.drawingConfig = {
              ...merged.drawingConfig,
              panels: merged.drawingConfig.panels.map((p) => ({
                ...p,
                heightMm: merged.heightMm,
              })),
            };
          }
        }

        return validNum ? recalcComponent(merged) : merged;
      })
    );
  };

  const handleDimensionBlur = (
    index: number,
    field: "widthMm" | "heightMm",
    rawField: "rawWidth" | "rawHeight"
  ) => {
    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;
        const currentRaw = c[rawField];
        let finalVal = c[field];

        if (currentRaw !== undefined) {
          const parsed = parseFloat(currentRaw);
          if (isNaN(parsed) || parsed <= 0) {
            finalVal = 100;
          } else {
            finalVal = parsed;
          }
        }

        const merged: ComponentDraft = {
          ...c,
          [field]: finalVal,
          [rawField]: undefined,
        };

        if ((field === "widthMm" || field === "heightMm") && merged.drawingConfig?.panels) {
          if (isFreeformLayout(merged.drawingConfig)) {
            merged.drawingConfig = scaleFreeformConfig(
              merged.drawingConfig,
              c.widthMm,
              c.heightMm,
              merged.widthMm,
              merged.heightMm
            );
          } else if (field === "widthMm") {
            merged.drawingConfig = {
              ...merged.drawingConfig,
              panels: scaleAutoPanelWidths(merged.widthMm, merged.drawingConfig.panels, merged.heightMm),
            };
          } else if (field === "heightMm") {
            merged.drawingConfig = {
              ...merged.drawingConfig,
              panels: merged.drawingConfig.panels.map((p) => ({
                ...p,
                heightMm: merged.heightMm,
              })),
            };
          }
        }

        return recalcComponent(merged);
      })
    );
  };

  // Helper for Quantity typing (integers only, positive, no spinners)
  const handleQuantityChange = (index: number, inputValue: string) => {
    // Keep only whole digits
    const cleaned = inputValue.replace(/[^0-9]/g, "");

    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;

        const parsed = parseInt(cleaned, 10);
        const validNum = !isNaN(parsed) && parsed > 0;

        const merged: ComponentDraft = {
          ...c,
          rawQuantity: cleaned,
          ...(validNum ? { quantity: parsed } : {}),
        };

        return validNum ? recalcComponent(merged) : merged;
      })
    );
  };

  const handleQuantityBlur = (index: number) => {
    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;
        let finalQty = c.quantity;

        if (c.rawQuantity !== undefined) {
          const parsed = parseInt(c.rawQuantity, 10);
          if (isNaN(parsed) || parsed <= 0) {
            finalQty = 1;
          } else {
            finalQty = parsed;
          }
        }

        const merged: ComponentDraft = {
          ...c,
          quantity: finalQty,
          rawQuantity: undefined,
        };

        return recalcComponent(merged);
      })
    );
  };

  const handleUpdateVentilationSections = (
    index: number,
    patch: {
      fanHeight?: number;
      glassHeight?: number;
      fanWidth?: number;
      glassWidth?: number;
      linkWidths?: boolean;
      overallWidth?: number;
      overallHeight?: number;
      rawOverallWidth?: string;
      rawOverallHeight?: string;
      rawFanWidth?: string;
      rawFanHeight?: string;
      rawGlassWidth?: string;
      rawGlassHeight?: string;
    }
  ) => {
    setComponents((prev) =>
      prev.map((c, idx) => {
        if (idx !== index) return c;

        const currentCfg = c.drawingConfig || ({} as DrawingConfig);
        const { topMm, bottomMm, fanMm, rightTopMm } =
          computeVentilationFanMetrics(c.widthMm, c.heightMm, currentCfg);

        const linkWidths =
          patch.linkWidths !== undefined
            ? patch.linkWidths
            : currentCfg.linkWidths ?? true;

        const newFanHeight =
          patch.fanHeight !== undefined ? Math.max(50, patch.fanHeight) : topMm;
        let newGlassHeight =
          patch.glassHeight !== undefined
            ? Math.max(50, patch.glassHeight)
            : bottomMm;

        let newFanWidth =
          patch.fanWidth !== undefined ? Math.max(50, patch.fanWidth) : fanMm;
        let newGlassWidth =
          patch.glassWidth !== undefined
            ? Math.max(50, patch.glassWidth)
            : rightTopMm;

        let newOverallHeight = c.heightMm;
        let newOverallWidth = c.widthMm;

        if (patch.overallHeight !== undefined) {
          newOverallHeight = Math.max(100, patch.overallHeight);
          newGlassHeight = Math.max(50, newOverallHeight - newFanHeight);
        } else if (patch.fanHeight !== undefined || patch.glassHeight !== undefined) {
          newOverallHeight = newFanHeight + newGlassHeight;
        }

        if (patch.overallWidth !== undefined) {
          newOverallWidth = Math.max(100, patch.overallWidth);
          if (linkWidths) {
            const ratio = newFanWidth / (newFanWidth + newGlassWidth || 1);
            newFanWidth = Math.round(newOverallWidth * ratio);
            newGlassWidth = newOverallWidth - newFanWidth;
          }
        } else if (
          linkWidths &&
          (patch.fanWidth !== undefined || patch.glassWidth !== undefined)
        ) {
          newOverallWidth = newFanWidth + newGlassWidth;
        }

        const updatedConfig: DrawingConfig = {
          ...currentCfg,
          hasSectionDimensions: true,
          linkWidths,
          topHeightMm: newFanHeight,
          bottomHeightMm: newGlassHeight,
          fanWidthMm: newFanWidth,
          glassWidthMm: newGlassWidth,
          panels: [
            {
              id: "p-1",
              label: "FAN",
              kind: "VENTILATION",
              widthRatio: newFanWidth / (newOverallWidth || 1),
              widthMm: newFanWidth,
              slideDirection: "NONE",
            },
            {
              id: "p-2",
              label: "F",
              kind: "FIXED",
              widthRatio: newGlassWidth / (newOverallWidth || 1),
              widthMm: newGlassWidth,
              slideDirection: "NONE",
            },
          ],
        };

        const merged: ComponentDraft = {
          ...c,
          widthMm: newOverallWidth,
          heightMm: newOverallHeight,
          drawingConfig: updatedConfig,
          ...(patch.rawOverallWidth !== undefined ? { rawOverallWidth: patch.rawOverallWidth } : {}),
          ...(patch.rawOverallHeight !== undefined ? { rawOverallHeight: patch.rawOverallHeight } : {}),
          ...(patch.rawFanWidth !== undefined ? { rawFanWidth: patch.rawFanWidth } : {}),
          ...(patch.rawFanHeight !== undefined ? { rawFanHeight: patch.rawFanHeight } : {}),
          ...(patch.rawGlassWidth !== undefined ? { rawGlassWidth: patch.rawGlassWidth } : {}),
          ...(patch.rawGlassHeight !== undefined ? { rawGlassHeight: patch.rawGlassHeight } : {}),
        };

        return recalcComponent(merged);
      })
    );
  };

  const handleVentilationDimensionChange = (
    index: number,
    field: "overallWidth" | "overallHeight" | "fanWidth" | "fanHeight" | "glassWidth" | "glassHeight",
    rawField: "rawOverallWidth" | "rawOverallHeight" | "rawFanWidth" | "rawFanHeight" | "rawGlassWidth" | "rawGlassHeight",
    inputValue: string
  ) => {
    let cleaned = inputValue.replace(/[^0-9.]/g, "");
    const dotParts = cleaned.split(".");
    if (dotParts.length > 2) {
      cleaned = dotParts[0] + "." + dotParts.slice(1).join("");
    }

    const parsed = parseFloat(cleaned);
    const validNum = !isNaN(parsed) && parsed > 0;

    if (validNum) {
      handleUpdateVentilationSections(index, {
        [field]: parsed,
        [rawField]: cleaned,
      });
    } else {
      setComponents((prev) =>
        prev.map((c, i) => (i === index ? { ...c, [rawField]: cleaned } : c))
      );
    }
  };

  const handleVentilationDimensionBlur = (
    index: number,
    field: "overallWidth" | "overallHeight" | "fanWidth" | "fanHeight" | "glassWidth" | "glassHeight",
    rawField: "rawOverallWidth" | "rawOverallHeight" | "rawFanWidth" | "rawFanHeight" | "rawGlassWidth" | "rawGlassHeight"
  ) => {
    setComponents((prev) =>
      prev.map((c, i) => {
        if (i !== index) return c;
        return {
          ...c,
          [rawField]: undefined,
        };
      })
    );
  };

  const handleSelectProduct = (prod: CatalogueProduct) => {
    const spec = prod.specifications[0] || {};
    const defaultImg =
      prod.designMode === "UPLOAD" && prod.cadFileUrl
        ? prod.cadFileUrl
        : prod.images.find((i) => i.isDefault)?.url || prod.images[0]?.url || null;
    const showUpvc =
      prod.showUpvcFields !== null && prod.showUpvcFields !== undefined
        ? prod.showUpvcFields
        : prod.category.showUpvcFields;

    const baseWidth =
      replacingIndex !== null && components[replacingIndex]
        ? components[replacingIndex].widthMm
        : prod.defaultWidthMm;
    const baseHeight =
      replacingIndex !== null && components[replacingIndex]
        ? components[replacingIndex].heightMm
        : prod.defaultHeightMm;

    const sqFt = calculateSqFt(baseWidth, baseHeight);
    const rate = prod.defaultRatePerSqFt;
    const unitPrice = Number((sqFt * rate).toFixed(2));

    const newComp: ComponentDraft = {
      localId:
        replacingIndex !== null && components[replacingIndex]
          ? components[replacingIndex].localId
          : nextLocalId(),
      code:
        replacingIndex !== null && components[replacingIndex]
          ? components[replacingIndex].code
          : `W${components.length + 1}`,
      name: prod.name,
      location:
        replacingIndex !== null && components[replacingIndex]
          ? components[replacingIndex].location
          : "GF FRONT ROOM",
      productId: prod.id,
      categoryName: prod.category.name,
      brandId: (prod as CatalogueProduct & { brandId?: string }).brandId || prod.brand?.id || null,
      brandName: prod.brand?.name || null,
      purchasePrice:
        replacingIndex !== null && components[replacingIndex]?.purchasePrice
          ? components[replacingIndex].purchasePrice
          : 0,
      widthMm: baseWidth,
      heightMm: baseHeight,
      quantity:
        replacingIndex !== null && components[replacingIndex]
          ? components[replacingIndex].quantity
          : 1,
      sqFtPerUnit: sqFt,
      ratePerSqFt: 0,
      pricingItems:
        replacingIndex !== null && components[replacingIndex]
          ? normalizeAdditionalItems(components[replacingIndex].pricingItems || [], sqFt)
          : [],
      unitPrice:
        replacingIndex !== null && components[replacingIndex]
          ? components[replacingIndex].unitPrice
          : 0,
      totalValue:
        replacingIndex !== null && components[replacingIndex]
          ? sumAdditionalItemsTotal(
              normalizeAdditionalItems(components[replacingIndex].pricingItems || [], sqFt)
            )
          : 0,
      isPriceOverridden: false,
      drawingType: prod.drawingType,
      drawingConfig: (() => {
        const parsedCfg = prod.defaultPanelsJson
          ? parseDrawingConfig(prod.defaultPanelsJson, prod.drawingType, prod.defaultWidthMm)
          : getDefaultDrawingConfig(prod.drawingType, prod.defaultWidthMm);
        if (isFreeformLayout(parsedCfg)) {
          if (baseWidth !== prod.defaultWidthMm || baseHeight !== prod.defaultHeightMm) {
            return scaleFreeformConfig(parsedCfg, prod.defaultWidthMm, prod.defaultHeightMm, baseWidth, baseHeight);
          }
          return parsedCfg;
        }
        return {
          ...parsedCfg,
          panels: scaleAutoPanelWidths(baseWidth, parsedCfg.panels, baseHeight),
        };
      })(),
      customImageUrl: defaultImg,
      showUpvcFields: showUpvc,
      profileSystem: spec.profileSystem || "",
      glassType: spec.glassType || "",
      profileColour: effectiveProfileColour || spec.profileColour || "",
      meshType: spec.meshType || "",
      track: spec.track || "",
      trackRi: spec.trackRi || "",
      slidingSash: spec.slidingSash || "",
      slidingSashRi: spec.slidingSashRi || "",
      flymeshSash: spec.flymeshSash || "",
      mullionRi: spec.mullionRi || "",
      locking: spec.locking || "",
      handleColour: spec.handleColour || "",
      handleType: spec.handleType || "",
      lockableEspag: spec.lockableEspag || "",
      rollerType: spec.rollerType || "",
      additionalAccess: spec.additionalAccess || "",
      remarks: "",
    };

    if (replacingIndex !== null) {
      setComponents((prev) =>
        prev.map((c, i) => (i === replacingIndex ? newComp : c))
      );
      setReplacingIndex(null);
    } else {
      setComponents((prev) => [...prev, newComp]);
    }
  };

  const moveComponent = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= components.length) return;
    setComponents((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const duplicateComponent = (index: number) => {
    const src = components[index];
    const copy: ComponentDraft = {
      ...src,
      localId: nextLocalId(),
      code: `${src.code}-COPY`,
      pricingItems: (src.pricingItems || []).map((it) => ({
        ...it,
        id: `${it.id}-copy-${Date.now().toString(36)}`,
      })),
    };
    setComponents((prev) => {
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const removeComponent = (index: number) => {
    setComponents((prev) => prev.filter((_, i) => i !== index));
  };

  const handleComponentImageUpload = async (
    index: number,
    file: File | undefined
  ) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (res.ok) {
      const data = await res.json();
      updateComponent(index, { customImageUrl: data.url });
    }
  };

  const updatePanel = (
    compIndex: number,
    panelIdx: number,
    patch: Partial<DrawingPanelConfig>
  ) => {
    const comp = components[compIndex];
    const panels = comp.drawingConfig.panels.map((p, i) =>
      i === panelIdx ? { ...p, ...patch } : p
    );
    // In Freeform (Independent Size) mode, never silently overwrite comp.widthMm or other panels
    if (isFreeformLayout(comp.drawingConfig)) {
      updateComponent(compIndex, {
        drawingConfig: { ...comp.drawingConfig, layoutMode: "FREEFORM", panels },
      });
      return;
    }
    // In Auto Split mode, if widthMm edited on a panel, sync widthRatio & total widthMm
    let nextWidthMm = comp.widthMm;
    if (patch.widthMm !== undefined) {
      const sumMm = panels.reduce((s, p) => s + (Number(p.widthMm) || 0), 0);
      if (sumMm > 100) {
        nextWidthMm = sumMm;
        panels.forEach((p) => {
          p.widthRatio = (Number(p.widthMm) || 100) / sumMm;
        });
      }
    }
    updateComponent(compIndex, {
      widthMm: nextWidthMm,
      drawingConfig: { ...comp.drawingConfig, panels },
    });
  };

  const totals = calculateQuotationTotals({
    components,
    discountType,
    discountValue,
    transportCharges,
    installationCharges,
    otherCharges,
    additionalItemsTotal: 0,
    gstPercent,
    taxTreatment,
  });

  const handleSave = async (overrideStatus?: string) => {
    setError("");
    setSuccessMsg("");
    if (!customerName.trim()) {
      setError("Please enter Customer Name.");
      customerNameRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!quotationDate) {
      setError("Please select Quotation Date.");
      quotationDateRef.current?.focus({ preventScroll: true });
      return;
    }
    if (components.length === 0) {
      setError("Please add at least one door/window component to the quotation.");
      return;
    }

    setSaving(true);
    const saveStatus = overrideStatus || status || "Draft";
    const payload = {
      companyBrand,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || null,
      customerAddress: customerAddress.trim() || null,
      referredBy: referredBy.trim() || null,
      siteContactPerson: siteContactPerson.trim() || null,
      siteContactNumber: siteContactNumber.trim() || null,
      quotationDate,
      quotationNumber: quotationNumber || undefined,
      referenceNumber,
      salesperson,
      profileColour: effectiveProfileColour || null,
      status: saveStatus,
      remarks,
      gstPercent,
      taxTreatment,
      discountType,
      discountValue,
      transportCharges,
      installationCharges,
      otherCharges,
      additionalItems,
      termsText,
      components: components.map((c) => {
        const {
          rawWidth,
          rawHeight,
          rawQuantity,
          rawOverallWidth,
          rawOverallHeight,
          rawFanWidth,
          rawFanHeight,
          rawGlassWidth,
          rawGlassHeight,
          rawPurchasePrice,
          ...cleanComp
        } = c;
        return {
          ...cleanComp,
          profileColour: effectiveProfileColour || cleanComp.profileColour || "",
          drawingConfigJson: JSON.stringify(c.drawingConfig),
        };
      }),
    };

    const url = quotationId ? `/api/quotations/${quotationId}` : "/api/quotations";
    const method = quotationId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error || "Failed to save quotation");
      return;
    }

    setSuccessMsg("Quotation saved successfully!");
    router.push(`/quotations/${data.quotation.id}`);
    router.refresh();
  };

  const optionsByType = (type: string) =>
    masterOptions.filter((o) => o.optionType === type);

  return (
    <div className="space-y-6 pb-16">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#E2E5DC] shadow-sm sticky top-16 z-20">
        <div>
          <h1 className="text-xl font-bold text-[#252820]">
            {quotationId ? `Edit Quotation ${quotationNumber}` : "Create Technical Quotation"}
          </h1>
          <p className="text-xs text-[#73786D]">
            {totals.totalComponents} Pcs • {formatNumber(totals.totalSqFt)} Sq.Ft. • Grand Total:{" "}
            <span className="font-bold text-[#5D7043]">{formatINR(totals.grandTotal)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setReplacingIndex(null);
              setCatalogueOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#5D7043] text-[#5D7043] text-xs font-bold hover:bg-slate-50"
          >
            <Plus className="w-4 h-4" /> Add Component
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("Draft")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-60"
          >
            <Save className="w-4 h-4" /> Save as Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("Sent")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-bold hover:bg-[#465633] disabled:opacity-60 shadow-sm"
          >
            <Send className="w-4 h-4" /> Send for Approval
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          data-auto-scroll="true"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {successMsg && (
        <div
          role="status"
          data-auto-scroll="true"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
        </div>
      )}

      {/* Section: Company / Quotation Brand */}
      <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#5D7043]" />
          Company / Quotation Brand
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Company Selection *
            </label>
            <select
              value={companyBrand}
              onChange={(e) => handleCompanyBrandChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#5D7043] focus:border-[#5D7043]"
            >
              <option value="ELITE_TRADING">EliteTrading</option>
              <option value="NATIONAL">National</option>
            </select>
          </div>
          <div className="text-xs text-[#73786D] bg-[#F6F7F3] border border-[#E2E5DC] rounded-lg px-3.5 py-2.5">
            Selected template:{" "}
            <strong className="text-[#252820]">
              {companyBrand === "NATIONAL" ? "National" : "EliteTrading"}
            </strong>{" "}
            — Quotation numbering, GST, bank details, and PDF layout will use this company&apos;s profile from Settings.
          </div>
        </div>
      </div>

      {/* Section 4.2: Basic Information */}
      <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-2">
          1. Customer, Project &amp; Quotation Information
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Customer Name *
            </label>
            <input
              ref={customerNameRef}
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter customer or business name"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D7043]/18 focus:border-[#5D7043]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Customer Phone Number
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#5D7043]/18 focus:border-[#5D7043]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Customer Address
            </label>
            <input
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Enter customer billing / correspondence address"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D7043]/18 focus:border-[#5D7043]"
            />
          </div>

          <div className="md:col-span-4 relative">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Referred By
            </label>
            <input
              value={referredBy}
              onFocus={() => setReferredByOpen(true)}
              onBlur={() => setTimeout(() => setReferredByOpen(false), 150)}
              onChange={(e) => {
                setReferredBy(e.target.value);
                setReferredByOpen(true);
              }}
              placeholder="Enter architect, contractor, or referrer name (optional)"
              autoComplete="off"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#5D7043]/18 focus:border-[#5D7043]"
            />
            {referredByOpen && (() => {
              const query = referredBy.trim().toLowerCase();
              const filtered = referredByOptions.filter((opt) =>
                !query ? true : opt.toLowerCase().includes(query)
              );
              if (filtered.length === 0) return null;
              return (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-[#E2E5DC] rounded-lg shadow-lg divide-y divide-slate-100">
                  {filtered.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setReferredBy(opt);
                        setReferredByOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-medium text-[#252820] hover:bg-[#E9EDE3]/60 transition cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Site Contact Person
            </label>
            <input
              value={siteContactPerson}
              onChange={(e) => setSiteContactPerson(e.target.value)}
              placeholder="Contact on site"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Site Contact Number
            </label>
            <input
              value={siteContactNumber}
              onChange={(e) => setSiteContactNumber(e.target.value)}
              placeholder="Phone number"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quotation Date *
            </label>
            <input
              ref={quotationDateRef}
              required
              type="date"
              value={quotationDate}
              onChange={(e) => setQuotationDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quotation Number
            </label>
            <input
              value={quotationNumber}
              onChange={(e) => setQuotationNumber(e.target.value)}
              placeholder="Auto-generated"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Profile Colour
            </label>
            <select
              value={profileColour}
              onChange={(e) => {
                const val = e.target.value;
                setProfileColour(val);
                if (val !== "Custom Colour") {
                  applyCommonProfileColour(val);
                } else {
                  applyCommonProfileColour(customProfileColour.trim());
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#5D7043]/20 focus:border-[#5D7043]"
            >
              <option value="">Select Profile Colour...</option>
              {PROFILE_COLOUR_OPTIONS.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
              <option value="Custom Colour">Custom Colour</option>
            </select>
            {profileColour === "Custom Colour" && (
              <input
                type="text"
                value={customProfileColour}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomProfileColour(val);
                  applyCommonProfileColour(val.trim());
                }}
                placeholder="Enter custom colour name..."
                className="mt-1.5 w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#5D7043]/20 focus:border-[#5D7043]"
              />
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Quotation notes (optional)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Section 4.6 & 4.8: Technical Components */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#5D7043] uppercase tracking-wider">
            2. Door, Window &amp; Partition Components ({components.length})
          </h2>
          <button
            type="button"
            onClick={() => {
              setReplacingIndex(null);
              setCatalogueOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold hover:bg-[#465633]"
          >
            <Plus className="w-4 h-4" /> Add Component from Catalogue
          </button>
        </div>

        {components.length === 0 ? (
          <div className="bg-white rounded-xl border-2 border-dashed border-slate-300 p-12 text-center">
            <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">
              No components added yet
            </h3>
            <p className="text-xs text-[#73786D] mt-1 mb-4">
              Select a door, window, or glass partition from the visual product catalogue to begin.
            </p>
            <button
              type="button"
              onClick={() => {
                setReplacingIndex(null);
                setCatalogueOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5D7043] text-white text-sm font-semibold hover:bg-[#465633]"
            >
              <Plus className="w-4 h-4" /> + Add Component
            </button>
          </div>
        ) : (
          components.map((comp, idx) => {
            const panelOpen = Boolean(expandedPanelEditor[comp.localId]);
            const isCollapsed = Boolean(collapsedCards[comp.localId]);
            return (
              <div
                key={comp.localId}
                className="bg-white rounded-xl border border-[#E2E5DC] shadow-sm overflow-hidden"
              >
                {/* Component Header Bar */}
                <div className="bg-slate-100 border-b border-[#E2E5DC] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedCards((prev) => ({
                          ...prev,
                          [comp.localId]: !prev[comp.localId],
                        }))
                      }
                      className="p-1 rounded border border-[#E2E5DC] bg-white text-slate-600 hover:text-[#252820]"
                      title={isCollapsed ? "Expand Product" : "Collapse Product"}
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <span className="px-2 py-0.5 rounded bg-[#5D7043] text-white font-mono text-xs font-bold">
                      #{idx + 1} • {comp.code}
                    </span>
                    <span className="font-bold text-sm text-[#252820]">
                      {comp.name}
                    </span>
                    <span className="text-xs text-[#73786D] hidden sm:inline">
                      ({comp.categoryName}
                      {comp.brandName ? ` • ${comp.brandName}` : ""})
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#E9EDE3] text-[#5D7043] font-mono text-xs font-bold">
                      {formatINR(comp.totalValue)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingIndex(idx);
                        setCatalogueOpen(true);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Change Design
                    </button>
                    <button
                      type="button"
                      onClick={() => moveComponent(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded border border-[#E2E5DC] bg-white text-slate-600 disabled:opacity-40"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveComponent(idx, 1)}
                      disabled={idx === components.length - 1}
                      className="p-1.5 rounded border border-[#E2E5DC] bg-white text-slate-600 disabled:opacity-40"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateComponent(idx)}
                      className="p-1.5 rounded border border-[#E2E5DC] bg-white text-slate-600 hover:text-blue-600"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeComponent(idx)}
                      className="p-1.5 rounded border border-[#E2E5DC] bg-white text-slate-600 hover:text-rose-600"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Technical Card Body: Left Drawing + Right Spec Table */}
                {!isCollapsed && (
                  <>
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* LEFT SECTION: PRODUCT DRAWING & DIMENSIONS */}
                  <div className="lg:col-span-5 p-4 border-b lg:border-b-0 lg:border-r border-[#E2E5DC] bg-slate-50/50 flex flex-col justify-between gap-4">
                    <QuotationCadViewer
                      widthMm={comp.widthMm}
                      heightMm={comp.heightMm}
                      drawingType={comp.drawingType}
                      drawingConfig={comp.drawingConfig}
                      customImageUrl={comp.customImageUrl}
                      profileColour={effectiveProfileColour || comp.profileColour}
                      location={comp.location}
                      code={comp.code}
                      onEditDrawing={() => setEditingDrawingIndex(idx)}
                    />

                    {/* Dimension Controls: Section-wise for Ventilation, Standard for others */}
                    {isVentilationProduct(comp.drawingType, comp.name, comp.drawingConfig) ? (
                      (() => {
                        const vMetrics = computeVentilationFanMetrics(
                          comp.widthMm,
                          comp.heightMm,
                          comp.drawingConfig
                        );
                        return (
                          <div className="bg-gradient-to-br from-emerald-50/70 via-teal-50/40 to-slate-50 border border-emerald-200/90 rounded-xl p-3 space-y-2.5">
                            <div className="flex items-center justify-between border-b border-emerald-200/60 pb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#5D7043] text-[#E9EDE3] text-[10px] font-bold">
                                  §
                                </span>
                                <div>
                                  <div className="text-xs font-bold text-[#5D7043] uppercase tracking-wide">
                                    Section-wise Dimensions
                                  </div>
                                  <div className="text-[10px] text-[#73786D]">
                                    Fan &amp; Glass independent sections
                                  </div>
                                </div>
                              </div>
                              <label className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-semibold text-[#5D7043] cursor-pointer hover:bg-emerald-50/50">
                                <input
                                  type="checkbox"
                                  checked={comp.drawingConfig.linkWidths ?? true}
                                  onChange={(e) =>
                                    handleUpdateVentilationSections(idx, {
                                      linkWidths: e.target.checked,
                                    })
                                  }
                                  className="rounded text-[#5D7043] focus:ring-[#5D7043]"
                                />
                                <span>Link Widths</span>
                              </label>
                            </div>

                            {/* Overall Dimensions */}
                            <div>
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                <span>Overall Dimensions</span>
                                <span className="text-[9px] font-semibold text-emerald-800 bg-emerald-100/80 px-1.5 py-0.5 rounded">
                                  Calculated Total
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-600 mb-0.5">
                                    Overall Width (mm)
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    value={
                                      comp.rawOverallWidth !== undefined
                                        ? comp.rawOverallWidth
                                        : String(comp.widthMm)
                                    }
                                    onChange={(e) =>
                                      handleVentilationDimensionChange(
                                        idx,
                                        "overallWidth",
                                        "rawOverallWidth",
                                        e.target.value
                                      )
                                    }
                                    onBlur={() =>
                                      handleVentilationDimensionBlur(
                                        idx,
                                        "overallWidth",
                                        "rawOverallWidth"
                                      )
                                    }
                                    className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-bold text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-600 mb-0.5">
                                    Overall Height (mm)
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    value={
                                      comp.rawOverallHeight !== undefined
                                        ? comp.rawOverallHeight
                                        : String(comp.heightMm)
                                    }
                                    onChange={(e) =>
                                      handleVentilationDimensionChange(
                                        idx,
                                        "overallHeight",
                                        "rawOverallHeight",
                                        e.target.value
                                      )
                                    }
                                    onBlur={() =>
                                      handleVentilationDimensionBlur(
                                        idx,
                                        "overallHeight",
                                        "rawOverallHeight"
                                      )
                                    }
                                    className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-bold text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-600 mb-0.5">
                                    Quantity
                                  </label>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={
                                      comp.rawQuantity !== undefined
                                        ? comp.rawQuantity
                                        : String(comp.quantity)
                                    }
                                    onChange={(e) => handleQuantityChange(idx, e.target.value)}
                                    onBlur={() => handleQuantityBlur(idx)}
                                    className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-semibold text-xs bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-600 mb-0.5">
                                    View Side
                                  </label>
                                  <select
                                    value={comp.drawingConfig.viewSide || "INSIDE"}
                                    onChange={(e) =>
                                      updateComponent(idx, {
                                        drawingConfig: {
                                          ...comp.drawingConfig,
                                          viewSide: e.target.value as "INSIDE" | "OUTSIDE",
                                        },
                                      })
                                    }
                                    className="w-full px-2 py-1 rounded border border-slate-300 text-xs font-semibold bg-white"
                                  >
                                    <option value="INSIDE">Inside View</option>
                                    <option value="OUTSIDE">Outside View</option>
                                  </select>
                                </div>
                              </div>
                            </div>

                            {/* Section Breakdown Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                              {/* Fan Section Box */}
                              <div className="bg-white/95 border border-blue-200 rounded-lg p-2 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-blue-900">
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-blue-600 inline-block"></span>
                                    Fan Section (Top)
                                  </span>
                                  <span className="text-[9px] font-mono text-blue-600 bg-blue-50 px-1 py-0.5 rounded">
                                    Exhaust Fan Bay
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 text-xs">
                                  <div>
                                    <label className="block text-[10px] text-slate-600 mb-0.5 font-medium">
                                      Fan Width (mm)
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      autoComplete="off"
                                      value={
                                        comp.rawFanWidth !== undefined
                                          ? comp.rawFanWidth
                                          : String(vMetrics.fanMm)
                                      }
                                      onChange={(e) =>
                                        handleVentilationDimensionChange(
                                          idx,
                                          "fanWidth",
                                          "rawFanWidth",
                                          e.target.value
                                        )
                                      }
                                      onBlur={() =>
                                        handleVentilationDimensionBlur(
                                          idx,
                                          "fanWidth",
                                          "rawFanWidth"
                                        )
                                      }
                                      className="w-full px-2 py-1 border border-blue-300 rounded font-mono font-bold text-xs bg-blue-50/50 text-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-slate-600 mb-0.5 font-medium">
                                      Fan Height (mm)
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      autoComplete="off"
                                      value={
                                        comp.rawFanHeight !== undefined
                                          ? comp.rawFanHeight
                                          : String(vMetrics.topMm)
                                      }
                                      onChange={(e) =>
                                        handleVentilationDimensionChange(
                                          idx,
                                          "fanHeight",
                                          "rawFanHeight",
                                          e.target.value
                                        )
                                      }
                                      onBlur={() =>
                                        handleVentilationDimensionBlur(
                                          idx,
                                          "fanHeight",
                                          "rawFanHeight"
                                        )
                                      }
                                      className="w-full px-2 py-1 border border-blue-300 rounded font-mono font-bold text-xs bg-blue-50/50 text-blue-900 focus:outline-none focus:ring-1 focus:ring-blue-600"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Glass Section Box */}
                              <div className="bg-white/95 border border-teal-200 rounded-lg p-2 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-teal-900">
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-teal-600 inline-block"></span>
                                    Glass Section (Bottom)
                                  </span>
                                  <span className="text-[9px] font-mono text-teal-600 bg-teal-50 px-1 py-0.5 rounded">
                                    Fixed Glass Bay
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 text-xs">
                                  <div>
                                    <label className="block text-[10px] text-slate-600 mb-0.5 font-medium">
                                      Glass Width (mm)
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      autoComplete="off"
                                      value={
                                        comp.rawGlassWidth !== undefined
                                          ? comp.rawGlassWidth
                                          : String(vMetrics.rightTopMm)
                                      }
                                      onChange={(e) =>
                                        handleVentilationDimensionChange(
                                          idx,
                                          "glassWidth",
                                          "rawGlassWidth",
                                          e.target.value
                                        )
                                      }
                                      onBlur={() =>
                                        handleVentilationDimensionBlur(
                                          idx,
                                          "glassWidth",
                                          "rawGlassWidth"
                                        )
                                      }
                                      className="w-full px-2 py-1 border border-teal-300 rounded font-mono font-bold text-xs bg-teal-50/50 text-teal-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-slate-600 mb-0.5 font-medium">
                                      Glass Height (mm)
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      autoComplete="off"
                                      value={
                                        comp.rawGlassHeight !== undefined
                                          ? comp.rawGlassHeight
                                          : String(vMetrics.bottomMm)
                                      }
                                      onChange={(e) =>
                                        handleVentilationDimensionChange(
                                          idx,
                                          "glassHeight",
                                          "rawGlassHeight",
                                          e.target.value
                                        )
                                      }
                                      onBlur={() =>
                                        handleVentilationDimensionBlur(
                                          idx,
                                          "glassHeight",
                                          "rawGlassHeight"
                                        )
                                      }
                                      className="w-full px-2 py-1 border border-teal-300 rounded font-mono font-bold text-xs bg-teal-50/50 text-teal-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Live Equation Bar */}
                            <div className="px-2 py-1 rounded-md bg-emerald-100/60 border border-emerald-200 text-[10px] text-[#5D7043] flex flex-wrap items-center justify-between gap-1 font-medium">
                              <span>
                                <strong>Height:</strong> {vMetrics.topMm} mm (Fan) + {vMetrics.bottomMm} mm (Glass) = <strong className="font-mono">{comp.heightMm} mm</strong>
                              </span>
                              <span>
                                <strong>Width:</strong> {vMetrics.fanMm} mm (Fan) + {vMetrics.rightTopMm} mm (Glass) = <strong className="font-mono">{comp.widthMm} mm</strong>
                              </span>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      /* Dimension Controls + Always-Visible Individual Panel Dimensions */
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                              Width (mm)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={
                                comp.rawWidth !== undefined
                                  ? comp.rawWidth
                                  : String(comp.widthMm)
                              }
                              onChange={(e) =>
                                handleDimensionChange(
                                  idx,
                                  "widthMm",
                                  "rawWidth",
                                  e.target.value
                                )
                              }
                              onBlur={() =>
                                handleDimensionBlur(idx, "widthMm", "rawWidth")
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-sm font-mono font-semibold bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#5D7043] focus:border-[#5D7043]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                              Height (mm)
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              autoComplete="off"
                              value={
                                comp.rawHeight !== undefined
                                  ? comp.rawHeight
                                  : String(comp.heightMm)
                              }
                              onChange={(e) =>
                                handleDimensionChange(
                                  idx,
                                  "heightMm",
                                  "rawHeight",
                                  e.target.value
                                )
                              }
                              onBlur={() =>
                                handleDimensionBlur(idx, "heightMm", "rawHeight")
                              }
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-sm font-mono font-semibold bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#5D7043] focus:border-[#5D7043]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                              Quantity
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={
                                comp.rawQuantity !== undefined
                                  ? comp.rawQuantity
                                  : String(comp.quantity)
                              }
                              onChange={(e) => handleQuantityChange(idx, e.target.value)}
                              onBlur={() => handleQuantityBlur(idx)}
                              className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-sm font-mono font-semibold bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#5D7043] focus:border-[#5D7043]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                              View Side
                            </label>
                            <select
                              value={comp.drawingConfig.viewSide || "INSIDE"}
                              onChange={(e) =>
                                updateComponent(idx, {
                                  drawingConfig: {
                                    ...comp.drawingConfig,
                                    viewSide: e.target.value as "INSIDE" | "OUTSIDE",
                                  },
                                })
                              }
                              className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs font-semibold bg-white"
                            >
                              <option value="INSIDE">Inside View</option>
                              <option value="OUTSIDE">Outside View</option>
                            </select>
                          </div>
                        </div>

                        {/* Always-Visible Individual Panel Dimensions */}
                        {(() => {
                          const panels = comp.drawingConfig.panels || [];
                          if (panels.length === 0) return null;
                          const isIndep = isFreeformLayout(comp.drawingConfig);
                          const metrics = computePanelDimensionMetrics(
                            panels,
                            comp.widthMm,
                            comp.heightMm,
                            isIndep
                          );
                          const {
                            resolvedWidths,
                            resolvedHeights,
                            rows: panelRows,
                            maxRowWidthMm: sumPanelW,
                            minRowWidthMm,
                            widestRowIndex,
                            narrowestRowIndex,
                            occupiedHeightMm: maxPanelH,
                            diffW,
                            exceedsW,
                            exceedsH,
                          } = metrics;

                          const handleInlinePanelDimText = (
                            pIdx: number,
                            field: "widthMm" | "heightMm",
                            rawVal: string
                          ) => {
                            const key = `${comp.localId}:${pIdx}:${field}`;
                            let cleaned = rawVal.replace(/[^0-9.]/g, "");
                            const parts = cleaned.split(".");
                            if (parts.length > 2) cleaned = parts[0] + "." + parts.slice(1).join("");
                            setRawPanelInputs((prev) => ({ ...prev, [key]: cleaned }));

                            const parsed = parseFloat(cleaned);
                            if (!isNaN(parsed) && parsed > 0) {
                              const basePanels = isIndep
                                ? panels.map((p, i) => ({
                                    ...p,
                                    widthMm: resolvedWidths[i],
                                    heightMm: resolvedHeights[i],
                                  }))
                                : convertAutoPanelsToFreeform(panels, comp.widthMm, comp.heightMm);
                              basePanels[pIdx] = { ...basePanels[pIdx], [field]: parsed };
                              if (field === "widthMm") {
                                const targetY = Number(basePanels[pIdx].yMm ?? 0);
                                let cx = 0;
                                for (let i = 0; i < basePanels.length; i++) {
                                  if (Math.abs(Number(basePanels[i].yMm ?? 0) - targetY) < 1) {
                                    basePanels[i] = { ...basePanels[i], xMm: Number(cx.toFixed(2)) };
                                    cx += Number(basePanels[i].widthMm ?? 0);
                                  }
                                }
                              }
                              updateComponent(idx, {
                                drawingConfig: {
                                  ...comp.drawingConfig,
                                  layoutMode: "FREEFORM",
                                  panels: basePanels,
                                },
                              });
                            }
                          };

                          const handleInlinePanelBlur = (pIdx: number, field: "widthMm" | "heightMm") => {
                            const key = `${comp.localId}:${pIdx}:${field}`;
                            setRawPanelInputs((prev) => {
                              const next = { ...prev };
                              delete next[key];
                              return next;
                            });
                          };

                          return (
                            <div className="bg-white border border-[#E2E5DC] rounded-lg p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-[#5D7043] uppercase tracking-wider">
                                    Individual Panel Dimensions ({panels.length})
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#E9EDE3] text-[#465633]">
                                    {isIndep ? "Freeform" : "Auto-Split"}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  {isIndep && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (
                                          !window.confirm(
                                            "Switch to Auto-Split Mode and redistribute panel widths equally?"
                                          )
                                        ) {
                                          return;
                                        }
                                        updateComponent(idx, {
                                          drawingConfig: {
                                            ...comp.drawingConfig,
                                            layoutMode: "AUTO",
                                            panels: distributePanelWidths(
                                              comp.widthMm,
                                              panels,
                                              comp.heightMm
                                            ),
                                          },
                                        });
                                      }}
                                      className="px-2 py-0.5 rounded border border-[#E2E5DC] bg-[#F6F7F3] text-[#252820] text-[10px] font-semibold hover:bg-[#E9EDE3]"
                                    >
                                      Auto-Split
                                    </button>
                                  )}
                                  {(Math.abs(diffW) > 0.05 || Math.abs(maxPanelH - comp.heightMm) > 0.05) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextW = Math.max(10, sumPanelW);
                                        const nextH = Math.max(10, maxPanelH);
                                        updateComponent(idx, {
                                          widthMm: nextW,
                                          heightMm: nextH,
                                          rawWidth: undefined,
                                          rawHeight: undefined,
                                          drawingConfig: comp.drawingConfig,
                                        });
                                      }}
                                      className="px-2 py-0.5 rounded bg-[#E9EDE3] text-[#5D7043] text-[10px] font-bold hover:bg-[#5D7043] hover:text-white transition"
                                      title="Update overall Width & Height to match panel sum"
                                    >
                                      Sync Overall ({sumPanelW}×{maxPanelH})
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const basePanels = panels.map((p, i) => ({
                                        ...p,
                                        widthMm: resolvedWidths[i],
                                        heightMm: resolvedHeights[i],
                                      }));
                                      const last = basePanels[basePanels.length - 1];
                                      const newP: DrawingPanelConfig = {
                                        id: `p-${Date.now()}`,
                                        label: `P${basePanels.length + 1}`,
                                        kind: last?.kind || "SLIDE_GLASS",
                                        widthRatio: 1 / (basePanels.length + 1),
                                        widthMm: 600,
                                        heightMm: comp.heightMm,
                                        xMm: last ? (last.xMm ?? 0) + (last.widthMm ?? 400) : 0,
                                        yMm: 0,
                                        slideDirection: "NONE",
                                      };
                                      const nextList = [...basePanels, newP];
                                      updateComponent(idx, {
                                        drawingConfig: {
                                          ...comp.drawingConfig,
                                          panels: isIndep
                                            ? nextList
                                            : distributePanelWidths(comp.widthMm, nextList, comp.heightMm),
                                        },
                                      });
                                    }}
                                    className="px-2 py-0.5 rounded bg-[#5D7043] text-white text-[10px] font-semibold hover:bg-[#465633]"
                                  >
                                    + Add Panel
                                  </button>
                                </div>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-[11px]">
                                  <thead>
                                    <tr className="text-[10px] text-[#73786D] border-b border-[#E2E5DC]">
                                      <th className="py-1 text-left font-semibold">Panel</th>
                                      <th className="py-1 text-right font-semibold">Width (mm)</th>
                                      <th className="py-1 text-right font-semibold">Height (mm)</th>
                                      <th className="py-1 w-6"></th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {panels.map((p, pIdx) => {
                                      const wKey = `${comp.localId}:${pIdx}:widthMm`;
                                      const hKey = `${comp.localId}:${pIdx}:heightMm`;
                                      return (
                                        <tr key={p.id || pIdx}>
                                          <td className="py-1 pr-1 font-mono font-bold text-[#252820]">
                                            Panel {pIdx + 1} ({p.label || `P${pIdx + 1}`})
                                          </td>
                                          <td className="py-1 text-right">
                                            <input
                                              type="text"
                                              inputMode="decimal"
                                              autoComplete="off"
                                              value={
                                                rawPanelInputs[wKey] !== undefined
                                                  ? rawPanelInputs[wKey]
                                                  : String(resolvedWidths[pIdx])
                                              }
                                              onChange={(e) =>
                                                handleInlinePanelDimText(pIdx, "widthMm", e.target.value)
                                              }
                                              onBlur={() => handleInlinePanelBlur(pIdx, "widthMm")}
                                              className="w-20 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-[#252820] font-mono text-right font-semibold focus:outline-none focus:ring-1 focus:ring-[#5D7043]"
                                            />
                                          </td>
                                          <td className="py-1 text-right">
                                            <input
                                              type="text"
                                              inputMode="decimal"
                                              autoComplete="off"
                                              value={
                                                rawPanelInputs[hKey] !== undefined
                                                  ? rawPanelInputs[hKey]
                                                  : String(resolvedHeights[pIdx])
                                              }
                                              onChange={(e) =>
                                                handleInlinePanelDimText(pIdx, "heightMm", e.target.value)
                                              }
                                              onBlur={() => handleInlinePanelBlur(pIdx, "heightMm")}
                                              className="w-20 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-[#252820] font-mono text-right font-semibold focus:outline-none focus:ring-1 focus:ring-[#5D7043]"
                                            />
                                          </td>
                                          <td className="py-1 text-right">
                                            {panels.length > 1 && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const filtered = panels.filter((_, i) => i !== pIdx);
                                                  updateComponent(idx, {
                                                    drawingConfig: {
                                                      ...comp.drawingConfig,
                                                      panels: isIndep
                                                        ? filtered
                                                        : distributePanelWidths(
                                                            comp.widthMm,
                                                            filtered,
                                                            comp.heightMm
                                                          ),
                                                    },
                                                  });
                                                }}
                                                className="text-rose-500 hover:text-rose-700 p-0.5"
                                                title="Remove panel"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>

                              {/* Validation / Adjustment Indicator */}
                              <div
                                className={`px-2 py-1 rounded text-[10px] font-medium flex flex-wrap items-center justify-between gap-1 ${
                                  exceedsW || exceedsH
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : Math.abs(diffW) > 0.05
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                }`}
                              >
                                <span>
                                  {exceedsW
                                    ? `Exceeds overall width by ${Number((sumPanelW - comp.widthMm).toFixed(2))} mm${panelRows.length > 1 ? ` (Row ${widestRowIndex})` : ""}`
                                    : exceedsH
                                    ? `Exceeds overall height by ${Number((maxPanelH - comp.heightMm).toFixed(2))} mm`
                                    : Math.abs(diffW) > 0.05
                                    ? `Remaining width: ${diffW} mm${panelRows.length > 1 ? ` (Row ${narrowestRowIndex})` : ""}`
                                    : `Synchronized${panelRows.length > 1 ? ` (${panelRows.length} rows)` : ""}: ${sumPanelW} × ${maxPanelH} mm (Remaining: 0 mm)`}
                                </span>
                                <span className="font-mono">
                                  {panelRows.length > 1
                                    ? `Row ${exceedsW ? `max: ${sumPanelW}` : `min: ${minRowWidthMm}`} / ${comp.widthMm} mm`
                                    : `Sum: ${sumPanelW} / ${comp.widthMm} mm`}
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Panel & Image Customization Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E5DC]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPanelEditor((prev) => ({
                            ...prev,
                            [comp.localId]: !prev[comp.localId],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5D7043] hover:underline"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        {panelOpen ? "Hide Panel Editor" : "Customize Panels & Divisions"}
                      </button>

                      <div className="flex items-center gap-2">
                        {comp.customImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateComponent(idx, { customImageUrl: null })
                            }
                            className="text-[11px] text-rose-600 hover:underline"
                          >
                            Use Dynamic SVG
                          </button>
                        )}
                        <label className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#5D7043] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" /> Upload Drawing
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.svg,.webp"
                            className="hidden"
                            onChange={(e) =>
                              handleComponentImageUpload(idx, e.target.files?.[0])
                            }
                          />
                        </label>
                      </div>
                    </div>

                    {panelOpen && (() => {
                      const isIndep = isFreeformLayout(comp.drawingConfig);
                      const valResult = isIndep
                        ? validatePanelLayout(comp.drawingConfig.panels, comp.widthMm, comp.heightMm)
                        : null;
                      return (
                      <div className="bg-white border border-[#E2E5DC] rounded-lg p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider">
                            INDIVIDUAL PANEL DIMENSIONS
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateComponent(idx, {
                                  drawingConfig: {
                                    ...comp.drawingConfig,
                                    layoutMode: "AUTO",
                                    panels: distributePanelWidths(
                                      comp.widthMm,
                                      comp.drawingConfig.panels,
                                      comp.heightMm
                                    ),
                                  },
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                !isIndep
                                  ? "bg-[#5D7043] text-white"
                                  : "bg-[#F6F7F3] border border-[#E2E5DC] text-[#252820]"
                              }`}
                            >
                              Auto Split
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateComponent(idx, {
                                  drawingConfig: {
                                    ...comp.drawingConfig,
                                    layoutMode: "FREEFORM",
                                    panels: convertAutoPanelsToFreeform(
                                      comp.drawingConfig.panels,
                                      comp.widthMm,
                                      comp.heightMm
                                    ),
                                  },
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                isIndep
                                  ? "bg-[#5D7043] text-white"
                                  : "bg-[#F6F7F3] border border-[#E2E5DC] text-[#252820]"
                              }`}
                            >
                              Independent Size
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const count = comp.drawingConfig.panels.length + 1;
                                const last = comp.drawingConfig.panels[comp.drawingConfig.panels.length - 1];
                                const nextX = isIndep ? (last ? (last.xMm ?? 0) + (last.widthMm ?? 400) : 0) : undefined;
                                const newP: DrawingPanelConfig = {
                                  id: `p-${Date.now()}`,
                                  label: `P${count}`,
                                  kind: "SLIDE_GLASS",
                                  widthRatio: 1,
                                  widthMm: 400,
                                  heightMm: comp.heightMm,
                                  xMm: nextX,
                                  yMm: isIndep ? 0 : undefined,
                                  slideDirection: "NONE",
                                };
                                updateComponent(idx, {
                                  drawingConfig: {
                                    ...comp.drawingConfig,
                                    panels: isIndep
                                      ? [...comp.drawingConfig.panels, newP]
                                      : distributePanelWidths(
                                          comp.widthMm,
                                          [...comp.drawingConfig.panels, newP],
                                          comp.heightMm
                                        ),
                                  },
                                });
                              }}
                              className="px-2 py-0.5 rounded bg-[#5D7043] text-white text-[10px] font-semibold hover:bg-[#465633]"
                            >
                              + Add Panel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const count = Math.max(1, comp.drawingConfig.panels.length);
                                const eachW = Math.round(comp.widthMm / count);
                                let cx = 0;
                                const resetPanels = comp.drawingConfig.panels.map((p, pi) => {
                                  const w = pi === count - 1 ? Math.max(50, comp.widthMm - cx) : eachW;
                                  const np = { ...p, widthRatio: 1 / count, widthMm: w, heightMm: comp.heightMm, xMm: cx, yMm: 0 };
                                  cx += w;
                                  return np;
                                });
                                updateComponent(idx, {
                                  drawingConfig: { ...comp.drawingConfig, panels: resetPanels },
                                });
                              }}
                              className="px-2 py-0.5 rounded border border-[#E2E5DC] bg-[#F6F7F3] text-[#252820] text-[10px] font-semibold hover:bg-[#E9EDE3]"
                            >
                              Reset Dimensions
                            </button>
                          </div>
                        </div>

                        {valResult && (!valResult.valid || valResult.hasGaps) && (
                          <div
                            className={`p-2 rounded text-[10px] border ${
                              !valResult.valid
                                ? "bg-rose-50 border-rose-200 text-rose-700 font-medium"
                                : "bg-amber-50 border-amber-200 text-amber-800"
                            }`}
                          >
                            {valResult.errors.length > 0
                              ? valResult.errors.join(" • ")
                              : valResult.warnings.join(" • ")}
                          </div>
                        )}

                        {comp.drawingConfig.panels.map((panel, pIdx) => (
                          <div
                            key={panel.id || pIdx}
                            className="p-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3]/50 space-y-1.5 text-xs"
                          >
                            <div className="grid grid-cols-12 gap-1.5 items-center">
                              <input
                                value={panel.label}
                                onChange={(e) => updatePanel(idx, pIdx, { label: e.target.value })}
                                className="col-span-2 px-1.5 py-1 border border-[#E2E5DC] rounded font-bold text-center bg-white"
                                placeholder="Label"
                              />
                              <select
                                value={panel.kind}
                                onChange={(e) => updatePanel(idx, pIdx, { kind: e.target.value as PanelKind })}
                                className="col-span-4 px-1.5 py-1 border border-[#E2E5DC] rounded bg-white"
                              >
                                <option value="SLIDE_GLASS">Slide Glass</option>
                                <option value="SLIDE_MESH">Slide Mesh</option>
                                <option value="FIXED">Fixed</option>
                                <option value="OPENABLE_LEFT">Open Left</option>
                                <option value="OPENABLE_RIGHT">Open Right</option>
                                <option value="VENTILATION">Ventilation</option>
                                <option value="FRENCH_DOOR">French Grid</option>
                                <option value="GLASS_PANEL">Glass Panel</option>
                              </select>
                              <select
                                value={panel.slideDirection || "NONE"}
                                onChange={(e) =>
                                  updatePanel(idx, pIdx, { slideDirection: e.target.value as SlideDirection })
                                }
                                className="col-span-4 px-1.5 py-1 border border-[#E2E5DC] rounded bg-white"
                              >
                                <option value="NONE">No Arrow</option>
                                <option value="LEFT">← Left</option>
                                <option value="RIGHT">→ Right</option>
                                <option value="BOTH">↔ Both</option>
                              </select>
                              <div className="col-span-2 flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const copy: DrawingPanelConfig = {
                                      ...panel,
                                      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                      label: `${panel.label}-C`,
                                      xMm: isIndep ? (panel.xMm ?? 0) + (panel.widthMm ?? 400) : undefined,
                                    };
                                    const nextPanels = [...comp.drawingConfig.panels];
                                    nextPanels.splice(pIdx + 1, 0, copy);
                                    updateComponent(idx, {
                                      drawingConfig: {
                                        ...comp.drawingConfig,
                                        panels: isIndep
                                          ? nextPanels
                                          : distributePanelWidths(comp.widthMm, nextPanels, comp.heightMm),
                                      },
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[#E2E5DC] bg-white text-[10px] hover:bg-[#E9EDE3]"
                                  title="Duplicate Panel"
                                >
                                  Dup
                                </button>
                                <button
                                  type="button"
                                  disabled={comp.drawingConfig.panels.length <= 1}
                                  onClick={() => {
                                    const nextPanels = comp.drawingConfig.panels.filter((_, i) => i !== pIdx);
                                    updateComponent(idx, {
                                      drawingConfig: {
                                        ...comp.drawingConfig,
                                        panels: isIndep
                                          ? nextPanels
                                          : distributePanelWidths(comp.widthMm, nextPanels, comp.heightMm),
                                      },
                                    });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-600 text-[10px] disabled:opacity-30"
                                  title="Delete Panel"
                                >
                                  Del
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              <div>
                                <label className="block text-[9px] font-bold text-[#5D7043]">Width (mm)</label>
                                <input
                                  type="number"
                                  min="10"
                                  value={
                                    isIndep
                                      ? panel.widthMm ?? 400
                                      : panel.widthMm ?? Math.round(comp.widthMm * (panel.widthRatio || 1))
                                  }
                                  onChange={(e) => {
                                    const parsed = Number(e.target.value) || 0;
                                    if (!isIndep) {
                                      const converted = convertAutoPanelsToFreeform(
                                        comp.drawingConfig.panels,
                                        comp.widthMm,
                                        comp.heightMm
                                      );
                                      converted[pIdx] = { ...converted[pIdx], widthMm: parsed };
                                      updateComponent(idx, {
                                        drawingConfig: { ...comp.drawingConfig, layoutMode: "FREEFORM", panels: converted },
                                      });
                                    } else {
                                      updatePanel(idx, pIdx, { widthMm: parsed });
                                    }
                                  }}
                                  className="w-full px-2 py-1 border border-[#E2E5DC] rounded font-mono text-xs bg-white font-semibold"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] font-bold text-[#5D7043]">Height (mm)</label>
                                <input
                                  type="number"
                                  min="10"
                                  value={isIndep ? panel.heightMm ?? comp.heightMm : panel.heightMm ?? comp.heightMm}
                                  onChange={(e) => {
                                    const parsed = Number(e.target.value) || 0;
                                    if (!isIndep) {
                                      const converted = convertAutoPanelsToFreeform(
                                        comp.drawingConfig.panels,
                                        comp.widthMm,
                                        comp.heightMm
                                      );
                                      converted[pIdx] = { ...converted[pIdx], heightMm: parsed };
                                      updateComponent(idx, {
                                        drawingConfig: { ...comp.drawingConfig, layoutMode: "FREEFORM", panels: converted },
                                      });
                                    } else {
                                      updatePanel(idx, pIdx, { heightMm: parsed });
                                    }
                                  }}
                                  className="w-full px-2 py-1 border border-[#E2E5DC] rounded font-mono text-xs bg-white font-semibold"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] font-bold text-slate-500">X Pos (mm)</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={isIndep ? panel.xMm ?? 0 : 0}
                                  disabled={!isIndep}
                                  onChange={(e) => updatePanel(idx, pIdx, { xMm: Math.max(0, Number(e.target.value) || 0) })}
                                  className="w-full px-2 py-1 border border-[#E2E5DC] rounded font-mono text-xs bg-white disabled:opacity-50"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] font-bold text-slate-500">Y Pos (mm)</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={isIndep ? panel.yMm ?? 0 : 0}
                                  disabled={!isIndep}
                                  onChange={(e) => updatePanel(idx, pIdx, { yMm: Math.max(0, Number(e.target.value) || 0) })}
                                  className="w-full px-2 py-1 border border-[#E2E5DC] rounded font-mono text-xs bg-white disabled:opacity-50"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      );
                    })()}
                  </div>

                  {/* RIGHT SECTION: PRODUCT DETAILS & PRICING */}
                  <div className="lg:col-span-7 p-4 space-y-4">
                    {/* Basic Info */}
                    <div>
                      <div className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider mb-2">
                        Basic Information
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Product Name
                          </label>
                          <input
                            value={comp.name}
                            onChange={(e) =>
                              updateComponent(idx, { name: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Location
                          </label>
                          <input
                            value={comp.location}
                            onChange={(e) =>
                              updateComponent(idx, { location: e.target.value })
                            }
                            placeholder="GF FRONT ROOM"
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs uppercase"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Profile System
                          </label>
                          <input
                            list={`profile-sys-${idx}`}
                            value={comp.profileSystem}
                            onChange={(e) =>
                              updateComponent(idx, { profileSystem: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs"
                          />
                          <datalist id={`profile-sys-${idx}`}>
                            {optionsByType("PROFILE_SYSTEM").map((o) => (
                              <option key={o.id} value={o.name} />
                            ))}
                          </datalist>
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Glass
                          </label>
                          <input
                            list={`glass-type-${idx}`}
                            value={comp.glassType}
                            onChange={(e) =>
                              updateComponent(idx, { glassType: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-xs"
                          />
                          <datalist id={`glass-type-${idx}`}>
                            {optionsByType("GLASS_TYPE").map((o) => (
                              <option key={o.id} value={o.name} />
                            ))}
                          </datalist>
                        </div>
                      </div>
                    </div>

                    {/* Profile Details (UPVC or Configurable) */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider">
                          Profile Details
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#73786D] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={comp.showUpvcFields}
                            onChange={(e) =>
                              updateComponent(idx, { showUpvcFields: e.target.checked })
                            }
                          />
                          Show Full uPVC Profile Specs
                        </label>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        {comp.showUpvcFields && (
                          <>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Mesh Type
                              </label>
                              <input
                                value={comp.meshType}
                                onChange={(e) =>
                                  updateComponent(idx, { meshType: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Track
                              </label>
                              <input
                                value={comp.track}
                                onChange={(e) =>
                                  updateComponent(idx, { track: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Track RI
                              </label>
                              <input
                                value={comp.trackRi}
                                onChange={(e) =>
                                  updateComponent(idx, { trackRi: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Sliding Sash
                              </label>
                              <input
                                value={comp.slidingSash}
                                onChange={(e) =>
                                  updateComponent(idx, { slidingSash: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Sliding Sash RI
                              </label>
                              <input
                                value={comp.slidingSashRi}
                                onChange={(e) =>
                                  updateComponent(idx, { slidingSashRi: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Flymesh Sash
                              </label>
                              <input
                                value={comp.flymeshSash}
                                onChange={(e) =>
                                  updateComponent(idx, { flymeshSash: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#73786D] mb-0.5">
                                Mullion RI
                              </label>
                              <input
                                value={comp.mullionRi}
                                onChange={(e) =>
                                  updateComponent(idx, { mullionRi: e.target.value })
                                }
                                className="w-full px-2 py-1.5 rounded border border-slate-300"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Accessories & Remarks */}
                    <div>
                      <div className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider mb-2">
                        Accessories &amp; Remarks
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Locking
                          </label>
                          <input
                            value={comp.locking}
                            onChange={(e) =>
                              updateComponent(idx, { locking: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Handle Colour
                          </label>
                          <input
                            value={comp.handleColour}
                            onChange={(e) =>
                              updateComponent(idx, { handleColour: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Handle Type
                          </label>
                          <input
                            value={comp.handleType}
                            onChange={(e) =>
                              updateComponent(idx, { handleType: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Lockable Espag
                          </label>
                          <input
                            value={comp.lockableEspag}
                            onChange={(e) =>
                              updateComponent(idx, { lockableEspag: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Roller Type
                          </label>
                          <input
                            value={comp.rollerType}
                            onChange={(e) =>
                              updateComponent(idx, { rollerType: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#73786D] mb-0.5">
                            Additional Accessories
                          </label>
                          <input
                            value={comp.additionalAccess}
                            onChange={(e) =>
                              updateComponent(idx, {
                                additionalAccess: e.target.value,
                              })
                            }
                            className="w-full px-2 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-3">
                          <input
                            value={comp.remarks}
                            onChange={(e) =>
                              updateComponent(idx, { remarks: e.target.value })
                            }
                            placeholder="Component remarks (optional)..."
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Product-Wise Item Pricing & Additional Charges */}
                <QuotationAdditionalItemsSection
                  items={comp.pricingItems || []}
                  actualAreaSqFt={comp.sqFtPerUnit}
                  productName={comp.name}
                  companyBrand={companyBrand}
                  onChange={(nextItems) =>
                    updateComponent(idx, { pricingItems: nextItems })
                  }
                />

                {/* Section: Internal Purchase Price & Profitability (Confidential) */}
                {canFinance && (
                  <div className="bg-[#F6F7F3] border border-[#5D7043]/30 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-[#5D7043]" />
                        <span className="text-[11px] font-bold text-[#5D7043] uppercase tracking-wider">
                          Internal Purchase Price &amp; Profitability
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#5D7043]/15 text-[#465633] uppercase tracking-wider">
                        INTERNAL – CONFIDENTIAL
                      </span>
                    </div>

                    {(() => {
                      const profitInfo = calculateComponentProfit(
                        comp.unitPrice,
                        comp.purchasePrice ?? 0,
                        comp.quantity
                      );
                      const isProfitable = profitInfo.grossProfit >= 0;

                      return (
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                          <div>
                            <label className="block text-[11px] text-[#73786D] mb-0.5 font-medium">
                              Purchase Price (₹) / Unit
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={
                                comp.rawPurchasePrice !== undefined
                                  ? comp.rawPurchasePrice
                                  : (comp.purchasePrice ?? 0)
                              }
                              onChange={(e) => {
                                const valStr = e.target.value;
                                const valNum = Math.max(0, parseFloat(valStr) || 0);
                                updateComponent(idx, {
                                  purchasePrice: valNum,
                                  rawPurchasePrice: valStr,
                                });
                              }}
                              onBlur={() => {
                                updateComponent(idx, {
                                  rawPurchasePrice: undefined,
                                });
                              }}
                              placeholder="0.00"
                              className="w-full px-2 py-1 rounded border border-[#E2E5DC] bg-white font-mono font-semibold text-[#252820] focus:ring-1 focus:ring-[#5D7043]"
                            />
                          </div>
                          <div>
                            <div className="text-[11px] text-[#73786D]">Total Purchase Cost</div>
                            <div className="font-mono font-bold text-[#252820] mt-1">
                              {formatINR(profitInfo.totalPurchase)}
                            </div>
                            <div className="text-[10px] text-[#73786D]">
                              {comp.quantity} pcs @ {formatINR(comp.purchasePrice ?? 0)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#73786D]">Total Selling Price</div>
                            <div className="font-mono font-bold text-[#252820] mt-1">
                              {formatINR(comp.totalValue)}
                            </div>
                            <div className="text-[10px] text-[#73786D]">
                              {comp.quantity} pcs @ {formatINR(comp.unitPrice)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#73786D]">Gross Profit</div>
                            <div
                              className={`font-mono font-bold mt-1 ${
                                isProfitable ? "text-emerald-700" : "text-rose-600"
                              }`}
                            >
                              {formatINR(profitInfo.grossProfit)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#73786D]">Profit Margin (%)</div>
                            <div
                              className={`font-mono font-bold text-sm mt-0.5 ${
                                isProfitable ? "text-emerald-700" : "text-rose-600"
                              }`}
                            >
                              {profitInfo.profitMargin.toFixed(2)}%
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Section 4.9: Final Quotation Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#5D7043] uppercase tracking-wider">
            3. Discounts, Charges, GST &amp; Terms
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Discount Type
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Discount Value
              </label>
              <input
                type="number"
                min={0}
                value={discountValue}
                onChange={(e) => setDiscountValue(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GST Percentage (%)
              </label>
              <input
                type="number"
                min={0}
                max={28}
                value={gstPercent}
                onChange={(e) => setGstPercent(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tax Treatment
              </label>
              <select
                value={taxTreatment}
                onChange={(e) => setTaxTreatment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="EXCLUSIVE">GST Extra (Exclusive)</option>
                <option value="INCLUSIVE">GST Inclusive</option>
                <option value="NO_GST">No GST / Exempt</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Transportation Charges (₹)
              </label>
              <input
                type="number"
                min={0}
                value={transportCharges}
                onChange={(e) => setTransportCharges(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Installation Charges (₹)
              </label>
              <input
                type="number"
                min={0}
                value={installationCharges}
                onChange={(e) =>
                  setInstallationCharges(Number(e.target.value) || 0)
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Other Charges (₹)
              </label>
              <input
                type="number"
                min={0}
                value={otherCharges}
                onChange={(e) => setOtherCharges(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Terms &amp; Conditions
            </label>
            <textarea
              rows={4}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        </div>

        {/* Quote Total Box */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E5DC] shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="bg-[#5D7043] text-white px-5 py-3.5 font-bold text-sm uppercase tracking-wider">
              Quote Total Summary
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="px-5 py-2.5 flex justify-between">
                <span className="text-slate-600">No. of Components</span>
                <span className="font-bold">{totals.totalComponents} Pcs</span>
              </div>
              {components.map((c, cIdx) => (
                <div key={c.localId} className="px-5 py-2 flex justify-between text-xs bg-slate-50/50">
                  <span className="text-slate-600 truncate pr-3">
                    #{cIdx + 1} {c.name}
                  </span>
                  <span className="font-mono font-semibold text-[#252820] shrink-0">
                    {formatINR(c.totalValue)}
                  </span>
                </div>
              ))}
              <div className="px-5 py-2.5 flex justify-between">
                <span className="text-slate-600">Total Project Cost</span>
                <span className="font-bold">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="px-5 py-2.5 flex justify-between text-rose-600">
                  <span>Discount</span>
                  <span>- {formatINR(totals.discountAmount)}</span>
                </div>
              )}
              {totals.additionalCharges > 0 && (
                <div className="px-5 py-2.5 flex justify-between">
                  <span className="text-slate-600">Additional Charges</span>
                  <span>+ {formatINR(totals.additionalCharges)}</span>
                </div>
              )}
              <div className="px-5 py-2.5 flex justify-between">
                <span className="text-slate-600">
                  GST ({gstPercent}% – {taxTreatment})
                </span>
                <span className="font-semibold">{formatINR(totals.gstAmount)}</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider">
              Grand Total
            </span>
            <span className="text-2xl font-extrabold text-amber-400">
              {formatINR(totals.grandTotal)}
            </span>
          </div>

          {canFinance && (() => {
            const profitSummary = calculateQuotationProfitability(components);
            const isOverallProfitable = profitSummary.totalGrossProfit >= 0;
            return (
              <div className="bg-[#F6F7F3] border-t border-[#E2E5DC] p-4">
                <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#E2E5DC]">
                  <span className="text-xs font-bold text-[#5D7043] uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#5D7043]" />
                    Internal Profit Summary
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#5D7043]/15 text-[#465633] uppercase">
                    CONFIDENTIAL
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#73786D]">Total Selling Value:</span>
                    <span className="font-mono font-bold text-[#252820]">
                      {formatINR(profitSummary.totalSellingValue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#73786D]">Total Purchase Cost:</span>
                    <span className="font-mono font-bold text-[#252820]">
                      {formatINR(profitSummary.totalPurchaseCost)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#E2E5DC]">
                    <span className="font-semibold text-[#252820]">Gross Profit:</span>
                    <span
                      className={`font-mono font-bold ${
                        isOverallProfitable ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {formatINR(profitSummary.totalGrossProfit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#252820]">Profit Margin:</span>
                    <span
                      className={`font-mono font-bold ${
                        isOverallProfitable ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {profitSummary.overallProfitMargin.toFixed(2)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Product Catalogue Modal */}
      <ProductCatalogueModal
        open={catalogueOpen}
        onClose={() => {
          setCatalogueOpen(false);
          setReplacingIndex(null);
        }}
        categories={categories}
        brands={brands}
        products={products}
        onSelect={handleSelectProduct}
      />

      {/* Quotation Component CAD Drawing & Panel Editor Modal */}
      {editingDrawingIndex !== null && components[editingDrawingIndex] && (
        <DrawingEditorModal
          open={editingDrawingIndex !== null}
          onClose={() => setEditingDrawingIndex(null)}
          product={{
            code: components[editingDrawingIndex].code,
            name: components[editingDrawingIndex].name,
            categoryId: categories[0]?.id || "",
            brandId: components[editingDrawingIndex].brandId || null,
            drawingType: components[editingDrawingIndex].drawingType,
            defaultPanelsJson: JSON.stringify(components[editingDrawingIndex].drawingConfig),
            defaultWidthMm: components[editingDrawingIndex].widthMm,
            defaultHeightMm: components[editingDrawingIndex].heightMm,
            defaultRatePerSqFt: components[editingDrawingIndex].ratePerSqFt,
            designMode: components[editingDrawingIndex].customImageUrl?.startsWith("/api/cad-files/")
              ? "UPLOAD"
              : "MANUAL",
            cadFileUrl: components[editingDrawingIndex].customImageUrl?.startsWith("/api/cad-files/")
              ? components[editingDrawingIndex].customImageUrl
              : null,
            cadFileName: components[editingDrawingIndex].name,
            cadFileFormat: components[editingDrawingIndex].customImageUrl?.startsWith("/api/cad-files/")
              ? (components[editingDrawingIndex].customImageUrl || "").split("?")[0].split(".").pop()?.toUpperCase() || null
              : null,
          }}
          categories={categories}
          brands={brands}
          submitLabel="Apply Changes"
          onSave={async (payload) => {
            const idx = editingDrawingIndex;
            if (idx === null || !components[idx]) return;
            const nextW = Number(payload.defaultWidthMm) || components[idx].widthMm;
            const nextH = Number(payload.defaultHeightMm) || components[idx].heightMm;
            const nextRate = Number(payload.defaultRatePerSqFt) || components[idx].ratePerSqFt;
            const nextDrawingType =
              typeof payload.drawingType === "string" && payload.drawingType
                ? payload.drawingType
                : components[idx].drawingType;
            const nextConfig = parseDrawingConfig(
              typeof payload.defaultPanelsJson === "string"
                ? payload.defaultPanelsJson
                : null,
              nextDrawingType,
              nextW
            );
            const nextSqFt = calculateSqFt(nextW, nextH);

            updateComponent(idx, {
              code:
                typeof payload.code === "string" && payload.code
                  ? payload.code
                  : components[idx].code,
              name:
                typeof payload.name === "string" && payload.name
                  ? payload.name
                  : components[idx].name,
              drawingType: nextDrawingType,
              drawingConfig: nextConfig,
              widthMm: nextW,
              heightMm: nextH,
              ratePerSqFt: 0,
              sqFtPerUnit: nextSqFt,
              customImageUrl:
                payload.designMode === "UPLOAD"
                  ? (typeof payload.cadFileUrl === "string" && payload.cadFileUrl
                      ? payload.cadFileUrl
                      : components[idx].customImageUrl)
                  : null,
            });
            setEditingDrawingIndex(null);
          }}
        />
      )}

      {/* Modal: Add New Brand */}
      {newBrandModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-[#E2E5DC] w-full max-w-md p-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E5DC]">
              <h3 className="font-bold text-base text-[#252820] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#5D7043]" />
                Add New Brand
              </h3>
              <button
                type="button"
                onClick={() => {
                  setNewBrandModalOpen(false);
                  setNewBrandName("");
                }}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none"
              >
                ✕
              </button>
            </div>
            <div className="py-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#252820] mb-1">
                  Brand Name *
                </label>
                <input
                  type="text"
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="e.g. Saint-Gobain, Prominance, Yaduwanshi"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#5D7043]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleCreateBrand();
                    }
                  }}
                />
              </div>
              <p className="text-[11px] text-[#73786D]">
                This brand will be added to the ERP database and will be available for all components, catalogue items, and finance reports.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E5DC]">
              <button
                type="button"
                onClick={() => {
                  setNewBrandModalOpen(false);
                  setNewBrandName("");
                }}
                className="px-4 py-2 rounded-lg border border-[#E2E5DC] text-xs font-semibold text-[#73786D] hover:bg-[#F6F7F3]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingBrand || !newBrandName.trim()}
                onClick={handleCreateBrand}
                className="px-4 py-2 rounded-lg bg-[#5D7043] hover:bg-[#465633] text-white text-xs font-bold disabled:opacity-50"
              >
                {creatingBrand ? "Saving..." : "Save Brand"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

