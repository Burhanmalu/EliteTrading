import { prisma } from "./prisma";

export type CompanyBrandKey = "ELITE_TRADING" | "NATIONAL";

export const COMPANY_BRAND_OPTIONS: Array<{ key: CompanyBrandKey; label: string }> = [
  { key: "ELITE_TRADING", label: "EliteTrading" },
  { key: "NATIONAL", label: "National" },
];

export function normalizeCompanyBrand(val?: string | null): CompanyBrandKey {
  if (val === "NATIONAL" || val?.toUpperCase() === "NATIONAL") return "NATIONAL";
  return "ELITE_TRADING";
}

export function getCompanyBrandLabel(val?: string | null): string {
  return normalizeCompanyBrand(val) === "NATIONAL" ? "National" : "EliteTrading";
}

export const DEFAULT_ELITE_TRADING_PROFILE = {
  id: "default",
  companyKey: "ELITE_TRADING" as CompanyBrandKey,
  companyName: "EliteTrading",
  tagline: "Architectural Doors, Windows & Glass Systems",
  website: "https://elitetradingfd.com",
  email: "elitetrading.contactus@gmail.com",
  phone: "+91 9755036143",
  address: "Shop 8, Jasmine Park, opposite RDB Building, Bijalpur, Indore, Madhya Pradesh 452012, India",
  gstNumber: "23AABCE4521K1Z8",
  panNumber: "AABCE4521K",
  logoUrl: "/logo.png",
  defaultGstPercent: 18,
  quotationPrefix: "ET",
  quotationNumberFormat: "{PREFIX}-{YEAR}-{SEQ}",
  defaultTermsText:
    "General Terms and Conditions as per official Elite Trading 20-point policy apply (refer to the General Terms and Conditions section in the quotation document).",
  bankName: "HDFC Bank",
  bankAccountNumber: "50200048291034",
  bankIfsc: "HDFC0000482",
  branchName: "Indore Main Branch",
  pdfHeaderLogoUrl: "/logo.png",
  pdfCompanyName: "ELITETRADING",
  pdfCompanyAddress: "Shop 8, Jasmine Park, opposite RDB Building, Bijalpur, Indore, Madhya Pradesh 452012, India",
  pdfFooterText: "This is a computer-generated quotation from EliteTrading ERP | elitetradingfd.com",
  authorizedSignatory: "Authorized Signatory",
  signatureImageUrl: null as string | null,
  stampImageUrl: null as string | null,
  pdfPrimaryColor: "#5D7043",
};

export const DEFAULT_NATIONAL_PROFILE = {
  id: "NATIONAL",
  companyKey: "NATIONAL" as CompanyBrandKey,
  companyName: "National",
  tagline: "Premium Fenestration, uPVC & Aluminium Solutions",
  website: "",
  email: "info@nationalwindows.in",
  phone: "+91 98260 00000",
  address: "Indore, Madhya Pradesh, India",
  gstNumber: "23AABCN0000A1Z5",
  panNumber: "AABCN0000A",
  logoUrl: null as string | null,
  defaultGstPercent: 18,
  quotationPrefix: "NAT",
  quotationNumberFormat: "{PREFIX}-{YEAR}-{SEQ}",
  defaultTermsText:
    "1. Prices are valid for 30 days from quotation date.\n2. 50% advance with confirmed order and 50% prior to dispatch.\n3. Standard warranty applies as per manufacturer terms.",
  bankName: "",
  bankAccountNumber: "",
  bankIfsc: "",
  branchName: "",
  pdfHeaderLogoUrl: null as string | null,
  pdfCompanyName: "NATIONAL",
  pdfCompanyAddress: "Indore, Madhya Pradesh, India",
  pdfFooterText: "Thank you for your business | National Quotation System",
  authorizedSignatory: "Authorized Signatory",
  signatureImageUrl: null as string | null,
  stampImageUrl: null as string | null,
  pdfPrimaryColor: "#1E3A5F",
};

export async function getAllCompanyProfiles() {
  const rows = await prisma.companySetting.findMany();
  const eliteRow =
    rows.find((r) => r.companyKey === "ELITE_TRADING" || r.id === "default") ??
    (await prisma.companySetting.upsert({
      where: { id: "default" },
      update: { companyKey: "ELITE_TRADING" },
      create: DEFAULT_ELITE_TRADING_PROFILE,
    }));

  const nationalRow =
    rows.find((r) => r.companyKey === "NATIONAL" || r.id === "NATIONAL") ??
    (await prisma.companySetting.upsert({
      where: { id: "NATIONAL" },
      update: { companyKey: "NATIONAL" },
      create: DEFAULT_NATIONAL_PROFILE,
    }));

  return {
    ELITE_TRADING: eliteRow,
    NATIONAL: nationalRow,
  };
}

export async function getCompanyProfileByBrand(brand?: string | null) {
  const key = normalizeCompanyBrand(brand);
  const profiles = await getAllCompanyProfiles();
  return profiles[key];
}
