export interface QuotationThemeCompanyInput {
  companyKey?: string | null;
  pdfPrimaryColor?: string | null;
}

export interface ResolvedQuotationTheme {
  isNational: boolean;
  primary: string;
  primaryDark: string;
  headerBg: string;
  headerText: string;
  headerSubtleText: string;
  accent: string;
  bandBg: string;
  softBg: string;
  highlightBg: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  locationText: string;
  grandTotalAccentText: string;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeHex(color: string | null | undefined, fallback: string): string {
  const trimmed = (color || "").trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed;
  return fallback;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(93, 112, 67, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function darkenHex(hex: string, amount = 0.18): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.65;
}

/**
 * Resolves consistent brand theme colors for both the Quotation Detail/Print UI
 * and the PDF generator using the saved CompanySetting (`pdfPrimaryColor`).
 */
export function resolveQuotationTheme(
  companyBrand?: string | null,
  company?: QuotationThemeCompanyInput | null
): ResolvedQuotationTheme {
  const isNational =
    companyBrand === "NATIONAL" ||
    companyBrand?.toUpperCase() === "NATIONAL" ||
    company?.companyKey === "NATIONAL";

  if (isNational) {
    const primary = normalizeHex(company?.pdfPrimaryColor, "#1E3A5F");
    const primaryDark = darkenHex(primary, 0.18);
    const light = isLightColor(primary);
    return {
      isNational: true,
      primary,
      primaryDark,
      headerBg: primary,
      headerText: light ? "#0F172A" : "#FFFFFF",
      headerSubtleText: light ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.90)",
      accent: "#B45309",
      bandBg: hexToRgba(primary, 0.08),
      softBg: "#F8FAFC",
      highlightBg: hexToRgba(primary, 0.09),
      border: "#CBD5E1",
      badgeBg: hexToRgba(primary, 0.12),
      badgeText: primary,
      locationText: primary,
      grandTotalAccentText: light ? primaryDark : "#FDE68A",
    };
  }

  const primary = normalizeHex(company?.pdfPrimaryColor, "#5D7043");
  const isDefaultOlive = primary.toLowerCase() === "#5d7043";
  const headerBg = isDefaultOlive ? "#465633" : darkenHex(primary, 0.2);
  const light = isLightColor(headerBg);

  return {
    isNational: false,
    primary,
    primaryDark: isDefaultOlive ? "#465633" : darkenHex(primary, 0.2),
    headerBg,
    headerText: light ? "#252820" : "#E9EDE3",
    headerSubtleText: light ? "rgba(37, 40, 32, 0.85)" : "rgba(233, 237, 227, 0.92)",
    accent: primary,
    bandBg: isDefaultOlive ? "#E9EDE3" : hexToRgba(primary, 0.1),
    softBg: "#F6F7F3",
    highlightBg: isDefaultOlive ? "rgba(239, 246, 255, 0.8)" : hexToRgba(primary, 0.09),
    border: "#E2E5DC",
    badgeBg: hexToRgba(primary, 0.15),
    badgeText: isDefaultOlive ? "#465633" : primary,
    locationText: isDefaultOlive ? "#1D4ED8" : primary,
    grandTotalAccentText: "#FBBF24",
  };
}
