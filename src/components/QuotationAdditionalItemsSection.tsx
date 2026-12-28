"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2, Layers } from "lucide-react";
import {
  ADDITIONAL_ITEM_CATALOGUE,
  ADDITIONAL_ITEM_CATEGORIES,
  AdditionalItemCatalogueEntry,
  AdditionalItemCategoryKey,
  SelectedAdditionalItem,
  computeAdditionalItemAmount,
  getCategorySubtotals,
  sumAdditionalItemsTotal,
} from "@/lib/quotation-additional-items";
import { formatINR } from "@/lib/format";

function nextAdditionalItemId(itemNo: number): string {
  return `add-${itemNo}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
}

interface QuotationAdditionalItemsSectionProps {
  items: SelectedAdditionalItem[];
  onChange: (nextItems: SelectedAdditionalItem[]) => void;
  actualAreaSqFt?: number;
  productName?: string;
  companyBrand?: string;
}

export function QuotationAdditionalItemsSection({
  items,
  onChange,
  actualAreaSqFt = 0,
  productName,
  companyBrand,
}: QuotationAdditionalItemsSectionProps) {
  const [activeCategory, setActiveCategory] =
    useState<AdditionalItemCategoryKey | null>(null);
  const [pendingQty, setPendingQty] = useState<Record<number, string>>({});

  const isNational = companyBrand === "NATIONAL";
  const accentBg = isNational ? "bg-[#264c7d]" : "bg-[#5D7043]";
  const accentHover = isNational ? "hover:bg-[#1e3a5f]" : "hover:bg-[#465633]";
  const accentBorder = isNational ? "border-[#264c7d]" : "border-[#5D7043]";
  const accentText = isNational ? "text-[#264c7d]" : "text-[#5D7043]";
  const accentSoft = isNational ? "bg-[#EFF6FF]" : "bg-[#E9EDE3]";

  const selectedSubtotal = sumAdditionalItemsTotal(items);
  const catSubtotals = getCategorySubtotals(items);

  const handleToggleCategory = (key: AdditionalItemCategoryKey) => {
    setActiveCategory((prev) => (prev === key ? null : key));
  };

  const handleAddItem = (
    entry: AdditionalItemCatalogueEntry,
    forceNewLine = false
  ) => {
    const rawQty = parseFloat(pendingQty[entry.itemNo] || "1");
    const qtyToAdd = !isNaN(rawQty) && rawQty > 0 ? rawQty : 1;

    const existingIdx = forceNewLine
      ? -1
      : items.findIndex((it) => it.itemNo === entry.itemNo);

    if (existingIdx >= 0) {
      const updated = items.map((it, idx) => {
        if (idx !== existingIdx) return it;
        const nextQty = Number((it.quantity + qtyToAdd).toFixed(2));
        const calc = computeAdditionalItemAmount(
          it.finalRate,
          nextQty,
          it.unit,
          actualAreaSqFt,
          it.minAreaSqFt
        );
        return {
          ...it,
          quantity: nextQty,
          actualAreaSqFt: calc.actualAreaSqFt,
          billableAreaSqFt: calc.billableAreaSqFt,
          amount: calc.amount,
        };
      });
      onChange(updated);
    } else {
      const initialRate = entry.standardRate ?? 0;
      const calc = computeAdditionalItemAmount(
        initialRate,
        qtyToAdd,
        entry.unit,
        actualAreaSqFt,
        entry.minAreaSqFt
      );
      const newItem: SelectedAdditionalItem = {
        id: nextAdditionalItemId(entry.itemNo),
        itemNo: entry.itemNo,
        categoryKey: entry.categoryKey,
        description: entry.description,
        unit: entry.unit,
        standardRate: entry.standardRate,
        minAreaSqFt: entry.minAreaSqFt,
        actualAreaSqFt: calc.actualAreaSqFt,
        billableAreaSqFt: calc.billableAreaSqFt,
        finalRate: initialRate,
        quantity: qtyToAdd,
        amount: calc.amount,
      };
      onChange([...items, newItem]);
    }
  };

  const handleUpdateSelected = (
    id: string,
    field: "finalRate" | "quantity",
    rawVal: string
  ) => {
    const parsed = parseFloat(rawVal);
    const safeVal = !isNaN(parsed) && parsed >= 0 ? parsed : 0;
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        const nextRate = field === "finalRate" ? safeVal : it.finalRate;
        const nextQty = field === "quantity" ? safeVal : it.quantity;
        const calc = computeAdditionalItemAmount(
          nextRate,
          nextQty,
          it.unit,
          actualAreaSqFt,
          it.minAreaSqFt
        );
        return {
          ...it,
          finalRate: nextRate,
          quantity: nextQty,
          actualAreaSqFt: calc.actualAreaSqFt,
          billableAreaSqFt: calc.billableAreaSqFt,
          amount: calc.amount,
        };
      })
    );
  };

  const handleRemoveSelected = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  const expandedEntries = activeCategory
    ? ADDITIONAL_ITEM_CATALOGUE.filter((e) => e.categoryKey === activeCategory)
    : [];

  return (
    <div className="bg-slate-50/50 border-t border-[#E2E5DC] p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-[#252820] uppercase tracking-wider flex items-center gap-1.5">
            <Layers className={`w-3.5 h-3.5 ${accentText}`} />
            Item-wise Pricing &amp; Additional Charges
            {productName ? (
              <span className="font-normal text-[#73786D] normal-case">
                — {productName}
              </span>
            ) : null}
          </h4>
          <p className="text-[11px] text-[#73786D] mt-0.5">
            Select items for this product. Area-based (Sq.Ft.) items use this product&apos;s CAD area ({actualAreaSqFt.toFixed(2)} Sq.Ft.) with minimum area rules where applicable.
          </p>
        </div>
        <div className={`px-3 py-1 rounded-lg ${accentSoft} ${accentText} text-xs font-bold`}>
          {items.length} Selected • Product Total: {formatINR(selectedSubtotal)}
        </div>
      </div>

      {/* 4 Clickable Category Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {ADDITIONAL_ITEM_CATEGORIES.map((cat) => {
          const catEntries = ADDITIONAL_ITEM_CATALOGUE.filter(
            (e) => e.categoryKey === cat.key
          );
          const selectedInCat = items.filter((i) => i.categoryKey === cat.key).length;
          const isOpen = activeCategory === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => handleToggleCategory(cat.key)}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                isOpen
                  ? `${accentBorder} ${accentSoft} ring-2 ring-[#5D7043]/15 shadow-xs`
                  : "border-[#E2E5DC] bg-[#F6F7F3]/60 hover:bg-[#F6F7F3] hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`text-sm font-bold ${isOpen ? accentText : "text-[#252820]"}`}>
                    {cat.title}
                  </div>
                  <div className="text-[11px] text-[#73786D] mt-0.5 line-clamp-1">
                    {cat.subtitle}
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white border border-[#E2E5DC] font-semibold text-slate-700">
                  {catEntries.length} items
                </span>
                {selectedInCat > 0 && (
                  <span className={`font-bold ${accentText}`}>
                    {selectedInCat} added
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Expanded Category Item Picker */}
      {activeCategory && (
        <div className="border border-[#E2E5DC] rounded-xl overflow-hidden bg-[#F6F7F3]/40">
          <div className="px-4 py-2.5 bg-[#F6F7F3] border-b border-[#E2E5DC] flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider ${accentText}`}>
              {ADDITIONAL_ITEM_CATEGORIES.find((c) => c.key === activeCategory)?.title} — Available Items
            </span>
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-white border-b border-[#E2E5DC] text-[#73786D] uppercase text-[10px]">
                  <th className="py-2 px-3 text-left w-12">No.</th>
                  <th className="py-2 px-3 text-left">Description</th>
                  <th className="py-2 px-3 text-center w-20">Unit</th>
                  <th className="py-2 px-3 text-right w-28">Standard Rate</th>
                  <th className="py-2 px-3 text-center w-24">Qty</th>
                  <th className="py-2 px-3 text-right w-36">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DC] bg-white">
                {expandedEntries.map((entry) => {
                  const alreadyAdded = items.some((it) => it.itemNo === entry.itemNo);
                  return (
                    <tr key={entry.itemNo} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-mono font-bold text-slate-600">
                        {entry.itemNo}
                      </td>
                      <td className="py-2 px-3 text-[#252820] font-medium">
                        <div>{entry.description}</div>
                        {entry.minAreaSqFt && (
                          <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                            Min. Area: {entry.minAreaSqFt} Sq.Ft.
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold text-slate-600">
                        {entry.unit}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-[#252820]">
                        {entry.standardRate !== null ? (
                          formatINR(entry.standardRate)
                        ) : (
                          <span className="text-slate-400 italic font-sans text-[11px]">
                            Blank (Manual)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          value={pendingQty[entry.itemNo] ?? "1"}
                          onChange={(e) =>
                            setPendingQty((prev) => ({
                              ...prev,
                              [entry.itemNo]: e.target.value,
                            }))
                          }
                          className="w-16 px-2 py-1 rounded border border-slate-300 text-center font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAddItem(entry, false)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${accentBg} ${accentHover} text-white text-[11px] font-bold transition cursor-pointer`}
                          >
                            <Plus className="w-3 h-3" />
                            {alreadyAdded ? "+ Qty" : "Add Item"}
                          </button>
                          {alreadyAdded && (
                            <button
                              type="button"
                              onClick={() => handleAddItem(entry, true)}
                              title="Add as a separate line"
                              className="px-2 py-1 rounded-lg border border-[#E2E5DC] bg-white text-[10px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              +Line
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Items Table or Empty State */}
      {items.length === 0 ? (
        <div className="border border-dashed border-[#E2E5DC] rounded-xl px-4 py-5 text-center bg-[#F6F7F3]/40">
          <p className="text-xs font-medium text-[#73786D]">
            No items selected yet. Click any category box above to select items and add them to this quotation.
          </p>
        </div>
      ) : (
        <div className="border border-[#E2E5DC] rounded-xl overflow-hidden">
          <div className="px-4 py-2 bg-slate-50 border-b border-[#E2E5DC] flex items-center justify-between">
            <span className="text-xs font-bold text-[#252820] uppercase tracking-wider">
              Selected Additional Items ({items.length})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50/70 border-b border-[#E2E5DC] text-[#73786D] uppercase text-[10px]">
                  <th className="py-2 px-3 text-left w-12">No.</th>
                  <th className="py-2 px-3 text-left">Description</th>
                  <th className="py-2 px-3 text-center w-16">Unit</th>
                  <th className="py-2 px-3 text-right w-28">Standard Rate</th>
                  <th className="py-2 px-3 text-right w-28">Final Rate (₹)</th>
                  <th className="py-2 px-3 text-center w-20">Qty</th>
                  <th className="py-2 px-3 text-right w-28">Amount</th>
                  <th className="py-2 px-3 text-center w-14">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5DC] bg-white">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-mono font-bold text-slate-600">
                      {item.itemNo}
                    </td>
                    <td className="py-2 px-3 text-[#252820] font-medium">
                      <div>{item.description}</div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        {item.unit === "Sq.Ft." && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            Billable Area: {(item.billableAreaSqFt ?? actualAreaSqFt).toFixed(2)} Sq.Ft.
                            {item.minAreaSqFt && actualAreaSqFt < item.minAreaSqFt
                              ? ` (Min ${item.minAreaSqFt} Sq.Ft. applied; Actual ${actualAreaSqFt.toFixed(2)})`
                              : ""}
                          </span>
                        )}
                        {item.minAreaSqFt && item.unit !== "Sq.Ft." && (
                          <span className="text-[10px] text-amber-700 font-semibold">
                            Min. Area Ref: {item.minAreaSqFt} Sq.Ft.
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center font-semibold text-slate-600">
                      {item.unit}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-500">
                      {item.standardRate !== null ? formatINR(item.standardRate) : "—"}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.finalRate}
                        onChange={(e) =>
                          handleUpdateSelected(item.id, "finalRate", e.target.value)
                        }
                        className="w-24 px-2 py-1 rounded border border-slate-300 text-right font-mono text-xs font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateSelected(item.id, "quantity", e.target.value)
                        }
                        className="w-16 px-2 py-1 rounded border border-slate-300 text-center font-mono text-xs font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-[#252820]">
                      {formatINR(item.amount)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveSelected(item.id)}
                        title="Remove item"
                        className="p-1.5 rounded text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#F6F7F3] border-t border-[#E2E5DC]">
                  <td colSpan={6} className="py-2.5 px-3 text-right font-bold text-[#252820]">
                    Product Total ({items.length} items)
                  </td>
                  <td className={`py-2.5 px-3 text-right font-mono font-bold ${accentText}`}>
                    {formatINR(selectedSubtotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Product-Wise Category Subtotals Summary */}
          <div className="px-4 py-3 bg-[#F6F7F3]/60 border-t border-[#E2E5DC] grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="bg-white rounded-lg border border-[#E2E5DC] px-2.5 py-1.5">
              <div className="text-[10px] text-[#73786D]">Basic Items</div>
              <div className="font-mono font-bold text-[#252820]">{formatINR(catSubtotals.BASIC)}</div>
            </div>
            <div className="bg-white rounded-lg border border-[#E2E5DC] px-2.5 py-1.5">
              <div className="text-[10px] text-[#73786D]">A) Windows</div>
              <div className="font-mono font-bold text-[#252820]">{formatINR(catSubtotals.WINDOWS)}</div>
            </div>
            <div className="bg-white rounded-lg border border-[#E2E5DC] px-2.5 py-1.5">
              <div className="text-[10px] text-[#73786D]">B) Locks</div>
              <div className="font-mono font-bold text-[#252820]">{formatINR(catSubtotals.LOCKS)}</div>
            </div>
            <div className="bg-white rounded-lg border border-[#E2E5DC] px-2.5 py-1.5">
              <div className="text-[10px] text-[#73786D]">C) Glass &amp; Design</div>
              <div className="font-mono font-bold text-[#252820]">{formatINR(catSubtotals.GLASS_DESIGN)}</div>
            </div>
            <div className={`rounded-lg border ${accentBorder} ${accentSoft} px-2.5 py-1.5`}>
              <div className={`text-[10px] font-semibold ${accentText}`}>Product Total</div>
              <div className={`font-mono font-bold ${accentText}`}>{formatINR(catSubtotals.total)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
