"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Building2,
  Layers,
  Image as ImageIcon,
  Sliders,
  FileText,
  Users,
  Plus,
  Trash2,
  Upload,
  Star,
  CheckCircle2,
  Search,
  Edit2,
  Download,
  ExternalLink,
  AlertTriangle,
  X,
  Archive,
} from "lucide-react";
import { DRAWING_TYPE_LABELS } from "@/lib/drawing-types";
import { TechnicalDrawingSvg } from "./TechnicalDrawingSvg";
import { DrawingEditorModal } from "./DrawingEditorModal";
import { formatINR } from "@/lib/format";

type SettingsTab = "company" | "catalogue" | "products" | "options" | "terms" | "users";

export function SettingsClient({ isAdmin }: { isAdmin: boolean }) {
  const [tab, setTab] = useState<SettingsTab>("company");
  const [companySubTab, setCompanySubTab] = useState<"ELITE_TRADING" | "NATIONAL">("ELITE_TRADING");
  const [companies, setCompanies] = useState<{
    ELITE_TRADING: Record<string, unknown>;
    NATIONAL: Record<string, unknown>;
  }>({
    ELITE_TRADING: {},
    NATIONAL: {},
  });
  const activeCompany = companies[companySubTab] || {};
  const setActiveCompanyField = (field: string, value: unknown) => {
    setCompanies((prev) => ({
      ...prev,
      [companySubTab]: {
        ...(prev[companySubTab] || {}),
        [field]: value,
      },
    }));
  };
  const handleUploadCompanyAsset = async (field: string, file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) {
      alert("Upload failed");
      return;
    }
    const { url } = await res.json();
    setActiveCompanyField(field, url);
    notify("Image uploaded — click Save to persist");
  };
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [brands, setBrands] = useState<Array<Record<string, unknown>>>([]);
  const [products, setProducts] = useState<Array<Record<string, unknown>>>([]);
  const [masterOptions, setMasterOptions] = useState<Array<Record<string, unknown>>>([]);
  const [terms, setTerms] = useState<Array<Record<string, unknown>>>([]);
  const [roles, setRoles] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [msg, setMsg] = useState("");

  // Quick add states
  const [newCatName, setNewCatName] = useState("");
  const [newCatUpvc, setNewCatUpvc] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newOptType, setNewOptType] = useState("PROFILE_SYSTEM");
  const [newOptName, setNewOptName] = useState("");
  const [newTermTitle, setNewTermTitle] = useState("");
  const [newTermContent, setNewTermContent] = useState("");

  // New Product form
  const [newProd, setNewProd] = useState({
    code: "",
    name: "",
    categoryId: "",
    brandId: "",
    drawingType: "SLIDING_3_TRACK_WINDOW",
    defaultWidthMm: 1800,
    defaultHeightMm: 1500,
    defaultRatePerSqFt: 550,
  });

  // New User form
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    phone: "",
    roleId: "",
    password: "",
  });
  const [userToDelete, setUserToDelete] = useState<{
    id: string;
    name: string;
    email: string;
    roleName: string;
  } | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // Delete Product Template Modal state
  const [deleteTarget, setDeleteTarget] = useState<Record<string, unknown> | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [deleteQuotationWarning, setDeleteQuotationWarning] = useState<{
    count: number;
    message: string;
  } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDeleteProduct = async (action: "delete" | "archive" | "force") => {
    if (!deleteTarget) return;
    const id = String(deleteTarget.id);
    setDeletingProduct(true);
    setDeleteError(null);
    try {
      const qs = action === "archive" ? "?mode=archive" : action === "force" ? "?force=true" : "";
      const res = await fetch(`/api/products/${id}${qs}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.inUse) {
        setDeleteQuotationWarning({
          count: Number(data.quotationCount) || 1,
          message:
            data.error ||
            "This product is referenced by existing quotations.",
        });
        return;
      }

      if (!res.ok) {
        setDeleteError(data.error || "Failed to delete product template.");
        return;
      }

      // Immediately update catalogue state without requiring a page reload
      setProducts((prev) => prev.filter((item) => String(item.id) !== id));
      setDeleteTarget(null);
      setDeleteQuotationWarning(null);
      notify(
        action === "archive"
          ? "Product archived successfully."
          : "Product deleted successfully."
      );
    } catch {
      setDeleteError("Network error while deleting product template.");
    } finally {
      setDeletingProduct(false);
    }
  };

  // Drawing Editor modal & filters
  const [editorModalOpen, setEditorModalOpen] = useState(false);
  const [editorProduct, setEditorProduct] = useState<
    React.ComponentProps<typeof DrawingEditorModal>["product"]
  >(null);
  const [productSearch, setProductSearch] = useState("");
  const [productCatFilter, setProductCatFilter] = useState("ALL");
  const [productBrandFilter, setProductBrandFilter] = useState("ALL");

  const loadAll = async () => {
    try {
      const [setRes, prodRes] = await Promise.all([
        fetch("/api/settings")
          .then(async (r) => {
            if (!r.ok) return {};
            const text = await r.text();
            return text ? JSON.parse(text) : {};
          })
          .catch(() => ({})),
        fetch("/api/products")
          .then(async (r) => {
            if (!r.ok) return {};
            const text = await r.text();
            return text ? JSON.parse(text) : {};
          })
          .catch(() => ({})),
      ]);
      setCompanies({
        ELITE_TRADING: setRes?.companies?.ELITE_TRADING || setRes?.company || {},
        NATIONAL: setRes?.companies?.NATIONAL || {},
      });
      setCategories(setRes?.categories || []);
      setBrands(setRes?.brands || []);
      setMasterOptions(setRes?.masterOptions || []);
      setTerms(setRes?.terms || []);
      setRoles(setRes?.roles || []);
      setUsers(setRes?.users || []);
      setProducts(prodRes?.products || []);

      if (setRes?.categories?.[0]?.id) {
        setNewProd((p) => ({ ...p, categoryId: p.categoryId || setRes.categories[0].id }));
      }
      if (setRes?.roles?.length) {
        const supRole = setRes.roles.find((r: Record<string, unknown>) => r.name === "SUPERVISOR");
        const defaultRoleId = String((supRole || setRes.roles[0]).id);
        setNewUser((u) => ({ ...u, roleId: u.roleId || defaultRoleId }));
      }
    } catch (err) {
      console.error("Failed to load settings data:", err);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const handleSaveProductTemplate = async (payload: Record<string, unknown>) => {
    try {
      if (payload.id) {
        const res = await fetch(`/api/products/${String(payload.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to update product");
        }
      } else {
        const res = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to create product");
        }
      }
      notify("Product template saved successfully!");
      setEditorModalOpen(false);
      void loadAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to save product template");
    }
  };

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(""), 3000);
  };

  const postSetting = async (action: string, payload: Record<string, unknown>) => {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      if (res.ok) {
        await loadAll();
        notify("Saved successfully");
      } else {
        let err = "Action failed";
        try {
          const text = await res.text();
          if (text) {
            const d = JSON.parse(text);
            err = d.error || err;
          }
        } catch { }
        alert(err);
      }
    } catch (err) {
      console.error("postSetting error:", err);
      alert("Failed to save setting. Please check your connection.");
    }
  };

  const handleUploadProductImage = async (
    productId: string,
    file: File | undefined,
    viewType: "Front View" | "Top View" | "Technical Drawing" = "Technical Drawing",
    isDefault = true
  ) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const upRes = await fetch("/api/upload", { method: "POST", body: fd });
    if (!upRes.ok) {
      alert("Upload failed");
      return;
    }
    const { url } = await upRes.json();
    await fetch(`/api/products/${productId}/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        title: `${viewType} - ${file.name}`,
        viewType,
        isDefault,
      }),
    });
    await loadAll();
    notify(`${viewType} uploaded`);
  };

  const setDefaultImage = async (productId: string, imageId: string) => {
    await fetch(`/api/products/${productId}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId, setDefault: true }),
    });
    await loadAll();
  };

  const deleteImage = async (productId: string, imageId: string) => {
    await fetch(`/api/products/${productId}/images?imageId=${imageId}`, {
      method: "DELETE",
    });
    await loadAll();
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newProd),
    });
    if (res.ok) {
      setNewProd({
        ...newProd,
        code: "",
        name: "",
      });
      await loadAll();
      notify("Product added to catalogue");
    } else {
      const d = await res.json();
      alert(d.error || "Failed to add product");
    }
  };

  const TABS: Array<{ id: SettingsTab; label: string; icon: React.ElementType }> = [
    { id: "company", label: "Company & GST", icon: Building2 },
    { id: "catalogue", label: "Categories & Brands", icon: Layers },
    { id: "products", label: "Products & Drawings", icon: ImageIcon },
    { id: "options", label: "Profile & Accessories", icon: Sliders },
    { id: "terms", label: "Terms & Conditions", icon: FileText },
    ...(isAdmin ? [{ id: "users" as const, label: "Users & Roles", icon: Users }] : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#252820]">
            Settings &amp; Master Data
          </h1>
          <p className="text-sm text-[#73786D]">
            Configure company profile, product catalogue, technical drawings &amp; pricing
          </p>
        </div>
        {msg && (
          <div
            role="status"
            data-auto-scroll="true"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E5DC] pb-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${tab === t.id
                ? "bg-[#5D7043] text-white"
                : "bg-white border border-[#E2E5DC] text-slate-700 hover:bg-slate-50"
                }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Company & GST (Dual Company Profiles) */}
      {tab === "company" && (
        <div className="bg-white rounded-xl border border-[#E2E5DC] p-6 shadow-sm space-y-6 max-w-5xl">
          {/* Sub-tabs: EliteTrading vs National */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5DC] pb-4">
            <div className="inline-flex rounded-lg bg-[#F6F7F3] p-1 border border-[#E2E5DC]">
              <button
                type="button"
                onClick={() => setCompanySubTab("ELITE_TRADING")}
                className={`px-4 py-2 rounded-md text-xs font-bold transition-colors ${companySubTab === "ELITE_TRADING"
                  ? "bg-[#5D7043] text-white shadow-sm"
                  : "text-[#73786D] hover:text-[#252820]"
                  }`}
              >
                EliteTrading
              </button>
              <button
                type="button"
                onClick={() => setCompanySubTab("NATIONAL")}
                className={`px-4 py-2 rounded-md text-xs font-bold transition-colors ${companySubTab === "NATIONAL"
                  ? "bg-[#1E3A5F] text-white shadow-sm"
                  : "text-[#73786D] hover:text-[#252820]"
                  }`}
              >
                National
              </button>
            </div>
            <span className="text-xs text-[#73786D]">
              Editing independent profile for{" "}
              <strong className="text-[#252820]">
                {companySubTab === "NATIONAL" ? "National" : "EliteTrading"}
              </strong>
            </span>
          </div>

          {/* 1. Basic Company Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-1.5">
              Basic Company Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name
                </label>
                <input
                  value={String(activeCompany.companyName || "")}
                  onChange={(e) => setActiveCompanyField("companyName", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tagline / Subtitle
                </label>
                <input
                  value={String(activeCompany.tagline || "")}
                  onChange={(e) => setActiveCompanyField("tagline", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Website
                </label>
                <input
                  value={String(activeCompany.website || "")}
                  onChange={(e) => setActiveCompanyField("website", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  value={String(activeCompany.email || "")}
                  onChange={(e) => setActiveCompanyField("email", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  value={String(activeCompany.phone || "")}
                  onChange={(e) => setActiveCompanyField("phone", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Logo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    value={String(activeCompany.logoUrl || "")}
                    onChange={(e) => setActiveCompanyField("logoUrl", e.target.value)}
                    placeholder="/logo.png or upload"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  {isAdmin && (
                    <label className="px-3 py-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-xs font-semibold text-[#5D7043] hover:bg-[#E9EDE3] cursor-pointer shrink-0 inline-flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadCompanyAsset("logoUrl", e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Address
                </label>
                <input
                  value={String(activeCompany.address || "")}
                  onChange={(e) => setActiveCompanyField("address", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          </div>

          {/* 2. GST & Quotation Configuration */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-1.5">
              GST &amp; Quotation Configuration
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GST Number
                </label>
                <input
                  value={String(activeCompany.gstNumber || "")}
                  onChange={(e) => setActiveCompanyField("gstNumber", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default GST (%)
                </label>
                <input
                  type="number"
                  value={Number(activeCompany.defaultGstPercent ?? 18)}
                  onChange={(e) =>
                    setActiveCompanyField("defaultGstPercent", Number(e.target.value) || 0)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quotation Prefix
                </label>
                <input
                  value={String(activeCompany.quotationPrefix || "")}
                  onChange={(e) => setActiveCompanyField("quotationPrefix", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quotation Number Format
                </label>
                <input
                  value={String(activeCompany.quotationNumberFormat || "{PREFIX}-{YEAR}-{SEQ}")}
                  onChange={(e) =>
                    setActiveCompanyField("quotationNumberFormat", e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Quotation Terms
                </label>
                <textarea
                  rows={3}
                  value={String(activeCompany.defaultTermsText || "")}
                  onChange={(e) => setActiveCompanyField("defaultTermsText", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            </div>
          </div>

          {/* 3. Bank Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-1.5">
              Bank Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bank Name
                </label>
                <input
                  value={String(activeCompany.bankName || "")}
                  onChange={(e) => setActiveCompanyField("bankName", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bank Account Number
                </label>
                <input
                  value={String(activeCompany.bankAccountNumber || "")}
                  onChange={(e) =>
                    setActiveCompanyField("bankAccountNumber", e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  IFSC Code
                </label>
                <input
                  value={String(activeCompany.bankIfsc || "")}
                  onChange={(e) => setActiveCompanyField("bankIfsc", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Branch Name
                </label>
                <input
                  value={String(activeCompany.branchName || "")}
                  onChange={(e) => setActiveCompanyField("branchName", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          </div>

          {/* 4. PDF Configuration */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#5D7043] uppercase tracking-wider border-b border-slate-100 pb-1.5">
              PDF Configuration
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PDF Header Logo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    value={String(activeCompany.pdfHeaderLogoUrl || "")}
                    onChange={(e) => setActiveCompanyField("pdfHeaderLogoUrl", e.target.value)}
                    placeholder="Defaults to Company Logo"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  {isAdmin && (
                    <label className="px-3 py-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-xs font-semibold text-[#5D7043] hover:bg-[#E9EDE3] cursor-pointer shrink-0 inline-flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCompanyAsset("pdfHeaderLogoUrl", e.target.files?.[0])
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PDF Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={String(
                      activeCompany.pdfPrimaryColor ||
                      (companySubTab === "NATIONAL" ? "#1E3A5F" : "#5D7043")
                    )}
                    onChange={(e) => setActiveCompanyField("pdfPrimaryColor", e.target.value)}
                    className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    value={String(
                      activeCompany.pdfPrimaryColor ||
                      (companySubTab === "NATIONAL" ? "#1E3A5F" : "#5D7043")
                    )}
                    onChange={(e) => setActiveCompanyField("pdfPrimaryColor", e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name Display (PDF)
                </label>
                <input
                  value={String(activeCompany.pdfCompanyName || "")}
                  onChange={(e) => setActiveCompanyField("pdfCompanyName", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Authorized Signatory
                </label>
                <input
                  value={String(activeCompany.authorizedSignatory || "")}
                  onChange={(e) =>
                    setActiveCompanyField("authorizedSignatory", e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Address Display (PDF)
                </label>
                <input
                  value={String(activeCompany.pdfCompanyAddress || "")}
                  onChange={(e) => setActiveCompanyField("pdfCompanyAddress", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Footer Information (PDF)
                </label>
                <input
                  value={String(activeCompany.pdfFooterText || "")}
                  onChange={(e) => setActiveCompanyField("pdfFooterText", e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Signature Image (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    value={String(activeCompany.signatureImageUrl || "")}
                    onChange={(e) =>
                      setActiveCompanyField("signatureImageUrl", e.target.value)
                    }
                    placeholder="Upload or paste image path"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  {isAdmin && (
                    <label className="px-3 py-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-xs font-semibold text-[#5D7043] hover:bg-[#E9EDE3] cursor-pointer shrink-0 inline-flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCompanyAsset("signatureImageUrl", e.target.files?.[0])
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stamp Image (Optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    value={String(activeCompany.stampImageUrl || "")}
                    onChange={(e) => setActiveCompanyField("stampImageUrl", e.target.value)}
                    placeholder="Upload or paste image path"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  {isAdmin && (
                    <label className="px-3 py-2 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-xs font-semibold text-[#5D7043] hover:bg-[#E9EDE3] cursor-pointer shrink-0 inline-flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadCompanyAsset("stampImageUrl", e.target.files?.[0])
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="pt-3 border-t border-[#E2E5DC] flex justify-end">
              <button
                onClick={() =>
                  postSetting("UPDATE_COMPANY", {
                    companyKey: companySubTab,
                    data: activeCompany,
                  })
                }
                className="px-5 py-2 rounded-lg bg-[#5D7043] text-white text-sm font-semibold hover:bg-[#465633]"
              >
                Save {companySubTab === "NATIONAL" ? "National" : "EliteTrading"} Settings
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Categories & Brands */}
      {tab === "catalogue" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-[#252820]">Product Categories</h2>
            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 px-2">
                  <input
                    type="checkbox"
                    checked={newCatUpvc}
                    onChange={(e) => setNewCatUpvc(e.target.checked)}
                  />
                  uPVC Fields
                </label>
                <button
                  onClick={() => {
                    if (!newCatName.trim()) return;
                    postSetting("CREATE_CATEGORY", {
                      data: { name: newCatName, showUpvcFields: newCatUpvc },
                    });
                    setNewCatName("");
                  }}
                  className="px-3 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 text-sm">
              {categories.map((c) => (
                <div key={String(c.id)} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-800">{String(c.name)}</div>
                    <div className="text-[11px] text-slate-400">
                      uPVC Specs: {c.showUpvcFields ? "Enabled" : "Hidden"}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      onClick={() => postSetting("DELETE_CATEGORY", { id: c.id })}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-[#252820]">Brands</h2>
            {isAdmin && (
              <div className="flex gap-2">
                <input
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="New brand name..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <button
                  onClick={() => {
                    if (!newBrandName.trim()) return;
                    postSetting("CREATE_BRAND", { data: { name: newBrandName } });
                    setNewBrandName("");
                  }}
                  className="px-3 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 text-sm">
              {brands.map((b) => (
                <div key={String(b.id)} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{String(b.name)}</span>
                  {isAdmin && (
                    <button
                      onClick={() => postSetting("DELETE_BRAND", { id: b.id })}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Products & Technical Drawings */}
      {tab === "products" && (() => {
        const filteredProducts = products.filter((p) => {
          const q = productSearch.toLowerCase().trim();
          const matchesSearch =
            !q ||
            String(p.name || "").toLowerCase().includes(q) ||
            String(p.code || "").toLowerCase().includes(q) ||
            String(p.drawingType || "").toLowerCase().includes(q);
          const matchesCat = productCatFilter === "ALL" || p.categoryId === productCatFilter;
          const matchesBrand =
            productBrandFilter === "ALL" ||
            (productBrandFilter === "NONE" ? !p.brandId : p.brandId === productBrandFilter);
          return matchesSearch && matchesCat && matchesBrand;
        });

        return (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] max-w-sm flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search product name, code, design..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#5D7043]"
                  />
                </div>

                <select
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[#E2E5DC] bg-white text-slate-700"
                >
                  <option value="ALL">All Categories ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={String(c.id)} value={String(c.id)}>
                      {String(c.name)}
                    </option>
                  ))}
                </select>

                <select
                  value={productBrandFilter}
                  onChange={(e) => setProductBrandFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[#E2E5DC] bg-white text-slate-700"
                >
                  <option value="ALL">All Brands ({brands.length})</option>
                  <option value="NONE">No Brand / Generic</option>
                  {brands.map((b) => (
                    <option key={String(b.id)} value={String(b.id)}>
                      {String(b.name)}
                    </option>
                  ))}
                </select>

                <span className="text-xs font-semibold text-slate-500 ml-1">
                  Showing {filteredProducts.length} of {products.length} products
                </span>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditorProduct(null);
                    setEditorModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold hover:bg-[#465633] transition shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> + New Product Template
                </button>
              )}
            </div>

            {/* Product Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((p) => {
                const imgs =
                  (p.images as Array<{
                    id: string;
                    url: string;
                    isDefault: boolean;
                    viewType?: string | null;
                  }>) || [];
                const defImg = imgs.find((i) => i.isDefault)?.url || imgs[0]?.url || null;
                const isUploadedCad = p.designMode === "UPLOAD" && Boolean(p.cadFileUrl);
                return (
                  <div
                    key={String(p.id)}
                    className="bg-white rounded-xl border border-[#E2E5DC] p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-[#5D7043]/40 transition"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#F6F7F3] text-[#5D7043] border border-[#E2E5DC]">
                            {String(p.code)}
                          </span>
                          {isUploadedCad && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E9EDE3] text-[#5D7043]">
                              {String(p.cadFileFormat || "CAD")}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-slate-700">
                          {formatINR(Number(p.defaultRatePerSqFt))}/sq.ft
                        </span>
                      </div>
                      <div className="font-bold text-sm text-[#252820] leading-snug">
                        {String(p.name)}
                      </div>
                      <div className="text-[11px] text-slate-500 mb-2.5">
                        {(p.category as { name: string })?.name}
                        {(p.brand as { name: string } | null)?.name
                          ? ` • ${(p.brand as { name: string }).name}`
                          : ""}
                      </div>

                      <div className="bg-slate-50/70 rounded-lg border border-[#E2E5DC] p-2">
                        <TechnicalDrawingSvg
                          widthMm={Number(p.defaultWidthMm)}
                          heightMm={Number(p.defaultHeightMm)}
                          drawingType={String(p.drawingType)}
                          defaultPanelsJson={p.defaultPanelsJson as string}
                          customImageUrl={defImg}
                          compact
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {isUploadedCad && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <a
                            href={String(p.cadFileUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] text-[#252820] text-[11px] font-semibold hover:bg-[#E9EDE3] transition"
                          >
                            <ExternalLink className="w-3 h-3" /> Open Drawing
                          </a>
                          <a
                            href={`${String(p.cadFileUrl)}?download=1`}
                            download={String(p.cadFileName || "cad-design")}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#5D7043]/30 bg-[#E9EDE3]/60 text-[#5D7043] text-[11px] font-semibold hover:bg-[#5D7043] hover:text-white transition"
                          >
                            <Download className="w-3 h-3" /> Download CAD
                          </a>
                        </div>
                      )}
                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditorProduct(
                                p as unknown as React.ComponentProps<
                                  typeof DrawingEditorModal
                                >["product"]
                              );
                              setEditorModalOpen(true);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5D7043]/10 text-[#5D7043] text-xs font-semibold hover:bg-[#5D7043] hover:text-white transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit Drawing &amp; Panels
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(p);
                              setDeleteQuotationWarning(null);
                              setDeleteError(null);
                            }}
                            title="Delete Product"
                            aria-label="Delete Product"
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Multi-view Image List & Upload */}
                      {imgs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {imgs.map((img) => (
                            <div
                              key={img.id}
                              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] border ${img.isDefault
                                ? "bg-amber-50 border-amber-300 text-amber-800 font-semibold"
                                : "bg-slate-50 border-[#E2E5DC] text-slate-600"
                                }`}
                            >
                              <button
                                type="button"
                                onClick={() => setDefaultImage(String(p.id), img.id)}
                                title="Set as Default"
                              >
                                <Star className="w-3 h-3" />
                              </button>
                              <span className="max-w-[85px] truncate" title={img.viewType || "Image"}>
                                {img.viewType || "Image"}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteImage(String(p.id), img.id)}
                                className="text-rose-500 font-bold"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer text-center">
                          <Upload className="w-3 h-3" /> Front Photo
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.svg,.webp"
                            className="hidden"
                            onChange={(e) =>
                              handleUploadProductImage(String(p.id), e.target.files?.[0], "Front View", true)
                            }
                          />
                        </label>
                        <label className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer text-center">
                          <Upload className="w-3 h-3" /> Top Photo
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,.svg,.webp"
                            className="hidden"
                            onChange={(e) =>
                              handleUploadProductImage(String(p.id), e.target.files?.[0], "Top View", false)
                            }
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Drawing Editor Modal */}
            <DrawingEditorModal
              open={editorModalOpen}
              onClose={() => setEditorModalOpen(false)}
              product={editorProduct}
              categories={categories as unknown as Array<{ id: string; name: string }>}
              brands={brands as unknown as Array<{ id: string; name: string }>}
              onSave={handleSaveProductTemplate}
            />

            {/* Delete Product Template Confirmation Modal */}
            {deleteTarget && (
              <div
                className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => !deletingProduct && setDeleteTarget(null)}
              >
                <div
                  className="bg-white rounded-2xl border border-[#E2E5DC] shadow-2xl w-full max-w-md overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-5 py-4 bg-rose-600 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5" />
                      <h3 className="font-bold text-sm">Delete Product Template?</h3>
                    </div>
                    <button
                      type="button"
                      disabled={deletingProduct}
                      onClick={() => setDeleteTarget(null)}
                      className="p-1 rounded-lg hover:bg-white/20"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 space-y-4 text-xs">
                    <div className="bg-[#F6F7F3] border border-[#E2E5DC] rounded-xl p-3 space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#73786D]">Product Name:</span>
                        <span className="font-bold text-[#252820] text-right">{String(deleteTarget.name)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#73786D]">Product Code:</span>
                        <span className="font-mono font-bold text-[#5D7043]">{String(deleteTarget.code)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#73786D]">Category:</span>
                        <span className="font-semibold text-[#252820]">
                          {(deleteTarget.category as { name: string } | null)?.name || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#73786D]">Brand / System:</span>
                        <span className="font-semibold text-[#252820]">
                          {(deleteTarget.brand as { name: string } | null)?.name || "No Brand"}
                        </span>
                      </div>
                    </div>

                    {deleteQuotationWarning ? (
                      <div
                        role="alert"
                        data-auto-scroll="true"
                        className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5"
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          Referenced in {deleteQuotationWarning.count} Existing Quotation(s)
                        </div>
                        <p className="leading-relaxed text-[11px]">
                          Historical quotation snapshots, pricing, and drawing references will be preserved. You can archive this product to hide it from the active catalogue, or permanently delete the template.
                        </p>
                      </div>
                    ) : (
                      <p className="text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 leading-relaxed font-medium">
                        This action will permanently delete this product template and its associated drawing data. This action cannot be undone.
                      </p>
                    )}

                    {deleteError && (
                      <div
                        role="alert"
                        data-auto-scroll="true"
                        className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium"
                      >
                        {deleteError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E5DC]">
                      <button
                        type="button"
                        disabled={deletingProduct}
                        onClick={() => setDeleteTarget(null)}
                        className="px-3.5 py-2 rounded-lg border border-[#E2E5DC] bg-white text-slate-700 font-semibold hover:bg-slate-50"
                      >
                        Cancel
                      </button>

                      {deleteQuotationWarning ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingProduct}
                            onClick={() => handleConfirmDeleteProduct("archive")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5D7043] hover:bg-[#465633] text-white font-bold disabled:opacity-50"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            {deletingProduct ? "Archiving..." : "Archive Product"}
                          </button>
                          <button
                            type="button"
                            disabled={deletingProduct}
                            onClick={() => handleConfirmDeleteProduct("force")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {deletingProduct ? "Deleting..." : "Delete Anyway"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={deletingProduct}
                          onClick={() => handleConfirmDeleteProduct("delete")}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {deletingProduct ? "Deleting..." : "Yes, Delete Product"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Tab 4: Master Options */}
      {tab === "options" && (
        <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#252820]">
            Profile Systems, Glass Types, Colours &amp; Accessories
          </h2>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <select
                value={newOptType}
                onChange={(e) => setNewOptType(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="PROFILE_SYSTEM">Profile System</option>
                <option value="GLASS_TYPE">Glass Type</option>
                <option value="PROFILE_COLOUR">Profile Colour</option>
                <option value="MESH_TYPE">Mesh Type</option>
                <option value="LOCKING">Locking</option>
                <option value="HANDLE_TYPE">Handle Type</option>
                <option value="ROLLER_TYPE">Roller Type</option>
              </select>
              <input
                value={newOptName}
                onChange={(e) => setNewOptName(e.target.value)}
                placeholder="Option name..."
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                onClick={() => {
                  if (!newOptName.trim()) return;
                  postSetting("CREATE_OPTION", {
                    data: { optionType: newOptType, name: newOptName },
                  });
                  setNewOptName("");
                }}
                className="px-4 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold"
              >
                + Add Option
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {masterOptions.map((o) => (
              <div
                key={String(o.id)}
                className="px-3 py-2 rounded-lg border border-[#E2E5DC] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="text-[10px] font-bold text-slate-400">
                    {String(o.optionType)}
                  </div>
                  <div className="font-semibold text-slate-800">{String(o.name)}</div>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => postSetting("DELETE_OPTION", { id: o.id })}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Terms & Conditions */}
      {tab === "terms" && (
        <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-4 max-w-3xl">
          <h2 className="text-sm font-bold text-[#252820]">
            Default Quotation Terms &amp; Conditions
          </h2>
          {isAdmin && (
            <div className="space-y-2">
              <input
                value={newTermTitle}
                onChange={(e) => setNewTermTitle(e.target.value)}
                placeholder="Term Title (e.g. Payment Terms)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <textarea
                rows={2}
                value={newTermContent}
                onChange={(e) => setNewTermContent(e.target.value)}
                placeholder="Term content..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                onClick={() => {
                  if (!newTermTitle.trim() || !newTermContent.trim()) return;
                  postSetting("CREATE_TERM", {
                    data: { title: newTermTitle, content: newTermContent },
                  });
                  setNewTermTitle("");
                  setNewTermContent("");
                }}
                className="px-4 py-2 rounded-lg bg-[#5D7043] text-white text-xs font-semibold"
              >
                + Add Term
              </button>
            </div>
          )}
          <div className="divide-y divide-slate-100">
            {terms.map((t) => (
              <div key={String(t.id)} className="py-3 flex justify-between gap-4">
                <div>
                  <div className="font-bold text-xs text-[#252820]">
                    {String(t.title)}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {String(t.content)}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => postSetting("DELETE_TERM", { id: t.id })}
                    className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 6: Users & Roles */}
      {tab === "users" && isAdmin && (
        <div className="bg-white rounded-xl border border-[#E2E5DC] p-5 shadow-sm space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#252820]">User Management (ADMIN &amp; SUPERVISOR)</h2>
            <p className="text-xs text-[#73786D] mt-0.5">
              Admin has full access to Quotations, Finance, and Settings. Supervisor has access only to Quotations (no Finance, Settings, or internal purchase prices).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
            <input
              placeholder="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300"
            />
            <input
              placeholder="Email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300"
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300"
            />
            <select
              value={newUser.roleId}
              onChange={(e) => setNewUser({ ...newUser, roleId: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              {roles.map((r) => (
                <option key={String(r.id)} value={String(r.id)}>
                  {String(r.name)}
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                if (!newUser.name || !newUser.email || !newUser.password) return;
                const res = await fetch("/api/users", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(newUser),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) {
                  alert(body.error || "Failed to create user");
                  return;
                }
                setNewUser({ ...newUser, name: "", email: "", password: "" });
                void loadAll();
              }}
              className="px-4 py-2 rounded-lg bg-[#5D7043] hover:bg-[#465633] text-white font-semibold cursor-pointer"
            >
              + Add User
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {users.map((u) => {
              const roleName = (u.role as { name: string })?.name || "SUPERVISOR";
              const isActive = u.isActive !== false;
              return (
                <div key={String(u.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#252820] flex items-center gap-2">
                      <span>{String(u.name)}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </div>
                    <div className="text-xs text-[#73786D]">{String(u.email)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={String(u.roleId || "")}
                      onChange={async (e) => {
                        const res = await fetch(`/api/users/${String(u.id)}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ roleId: e.target.value }),
                        });
                        if (!res.ok) {
                          const b = await res.json().catch(() => ({}));
                          alert(b.error || "Failed to update role");
                        }
                        void loadAll();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E2E5DC] bg-white font-semibold text-[#252820]"
                    >
                      {roles.map((r) => (
                        <option key={String(r.id)} value={String(r.id)}>
                          {String(r.name)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const newPw = prompt(`Enter new password for ${String(u.name)} (min 6 characters):`);
                        if (!newPw) return;
                        const res = await fetch(`/api/users/${String(u.id)}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ password: newPw }),
                        });
                        const b = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          alert(b.error || "Failed to reset password");
                        } else {
                          alert("Password reset and active sessions invalidated.");
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E2E5DC] bg-[#F6F7F3] hover:bg-slate-200 font-semibold text-slate-700 cursor-pointer"
                    >
                      Reset Password
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(`/api/users/${String(u.id)}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ isActive: !isActive }),
                        });
                        const b = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          alert(b.error || "Failed to update user status");
                        }
                        void loadAll();
                      }}
                      className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                        isActive
                          ? "border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100"
                          : "border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                      }`}
                    >
                      {isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUserToDelete({
                          id: String(u.id),
                          name: String(u.name),
                          email: String(u.email),
                          roleName,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-300 bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer transition"
                      title="Delete User"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete User
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E5DC] shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#252820]">
                  Delete User?
                </h3>
                <p className="text-xs text-[#73786D] mt-1">
                  Are you sure you want to delete this user?
                </p>
              </div>
            </div>

            <div className="bg-[#F6F7F3] border border-[#E2E5DC] rounded-xl p-3.5 text-xs space-y-1.5">
              <div>
                <span className="font-semibold text-[#73786D]">User: </span>
                <span className="font-bold text-[#252820]">{userToDelete.name}</span>
              </div>
              <div>
                <span className="font-semibold text-[#73786D]">Email: </span>
                <span className="font-mono text-[#252820]">{userToDelete.email}</span>
              </div>
              <div>
                <span className="font-semibold text-[#73786D]">Role: </span>
                <span className="font-bold text-[#5D7043]">{userToDelete.roleName}</span>
              </div>
            </div>

            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-medium">
              This action cannot be easily undone. Quotations and audit history created by this user will be preserved.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E5DC] bg-white hover:bg-slate-50 text-xs font-semibold text-[#252820] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={async () => {
                  setDeletingUser(true);
                  try {
                    const res = await fetch(`/api/users/${userToDelete.id}`, {
                      method: "DELETE",
                    });
                    const b = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      alert(b.error || "Failed to delete user");
                      return;
                    }
                    setUserToDelete(null);
                    setMsg("User deleted successfully.");
                    void loadAll();
                  } finally {
                    setDeletingUser(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deletingUser ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

