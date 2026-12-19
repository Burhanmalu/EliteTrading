import fs from "fs";
import path from "path";
import { prisma } from "../src/lib/prisma";

// Load .env when run directly via tsx
const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^"|"$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

interface SampleCustomerInput {
  name: string;
  customerType: "Residential" | "Commercial" | "Builder" | "Architect" | "Contractor";
  mobile: string;
  alternateNumber: string | null;
  email: string | null;
  gstNumber: string | null;
  billingAddress: string;
  remarks: string | null;
}

const SAMPLE_CUSTOMERS: SampleCustomerInput[] = [
  // Residential (4)
  {
    name: "Mr. Rajesh Sharma",
    customerType: "Residential",
    mobile: "9826011001",
    alternateNumber: "9826011002",
    email: "rajesh.sharma.indore@gmail.com",
    gstNumber: null,
    billingAddress: "142, Saket Nagar, Near Saket Square, Indore, MP 452018",
    remarks: "New 3BHK bungalow uPVC sliding windows",
  },
  {
    name: "Mrs. Sunita Patidar",
    customerType: "Residential",
    mobile: "9826122003",
    alternateNumber: null,
    email: null,
    gstNumber: null,
    billingAddress: "48, Bicholi Mardana, Near Emerald Heights, Indore, MP 452016",
    remarks: "Kitchen & balcony French door requirement",
  },
  {
    name: "Mr. Amitabh Joshi",
    customerType: "Residential",
    mobile: "9826233004",
    alternateNumber: "9826233005",
    email: "amitabh.joshi@yahoo.in",
    gstNumber: null,
    billingAddress: "215, Mahalaxmi Nagar, Main Road, Indore, MP 452010",
    remarks: null,
  },
  {
    name: "Dr. Neha Kulkarni",
    customerType: "Residential",
    mobile: "9826344006",
    alternateNumber: null,
    email: "dr.nehakulkarni@gmail.com",
    gstNumber: null,
    billingAddress: "78, Scheme No. 78, Part II, Vijay Nagar, Indore, MP 452010",
    remarks: "Acoustic double-glazed bedroom windows",
  },

  // Commercial (4)
  {
    name: "Malwa Motors & Showroom Pvt. Ltd.",
    customerType: "Commercial",
    mobile: "9826455007",
    alternateNumber: "0731401122",
    email: "accounts@malwamotors.in",
    gstNumber: "23AABCM4512K1Z5",
    billingAddress: "Plot 12, AB Road, Near Dewas Naka, Indore, MP 452010",
    remarks: "Showroom toughened glass facade & automatic doors",
  },
  {
    name: "Indore Medipoint Diagnostics",
    customerType: "Commercial",
    mobile: "9826566008",
    alternateNumber: null,
    email: "admin@medipointindore.com",
    gstNumber: "23AADCI7823M1Z2",
    billingAddress: "304, New Palasia, Race Course Road, Indore, MP 452001",
    remarks: "Glass partitions for lab & reception",
  },
  {
    name: "Saffron Spice Hospitality",
    customerType: "Commercial",
    mobile: "9826677009",
    alternateNumber: "9826677010",
    email: "purchase@saffronspice.co.in",
    gstNumber: "23AAECS9104P1Z8",
    billingAddress: "19, Sapna Sangeeta Road, Tower Square, Indore, MP 452001",
    remarks: null,
  },
  {
    name: "Apex TechPark Coworking",
    customerType: "Commercial",
    mobile: "9826788011",
    alternateNumber: null,
    email: "ops@apextechpark.in",
    gstNumber: "23AABCA6631N1Z1",
    billingAddress: "5th Floor, Brilliant Titanium, Scheme 78, Vijay Nagar, Indore, MP 452010",
    remarks: "Soundproof office cabin partitions",
  },

  // Builder (4)
  {
    name: "Skyline Infra & Developers",
    customerType: "Builder",
    mobile: "9826899012",
    alternateNumber: "9826899013",
    email: "procurement@skylineinfra.in",
    gstNumber: "23AAECS3345D1Z4",
    billingAddress: "201, Orbit Mall, AB Road, Vijay Nagar, Indore, MP 452010",
    remarks: "Bulk uPVC windows for 40-flat residential tower",
  },
  {
    name: "Narmada Buildcon LLP",
    customerType: "Builder",
    mobile: "9826910014",
    alternateNumber: null,
    email: "projects@narmadabuildcon.com",
    gstNumber: "23AAKFN5521H1Z9",
    billingAddress: "Plot 5, Super Corridor, Near TCS Square, Indore, MP 452005",
    remarks: "Phase 2 villa doors & ventilators",
  },
  {
    name: "Vindhya Realty Ventures",
    customerType: "Builder",
    mobile: "9827021015",
    alternateNumber: "9827021016",
    email: null,
    gstNumber: "23AABCV8842L1Z3",
    billingAddress: "88, Rau-Pithampur Road, Near IIM Indore, Indore, MP 453331",
    remarks: "Standard 2-track & 3-track sliding series",
  },
  {
    name: "Shreeji Township Creators",
    customerType: "Builder",
    mobile: "9827132017",
    alternateNumber: null,
    email: "shreejitownship@gmail.com",
    gstNumber: "23AADCS2190Q1Z7",
    billingAddress: "14, Kanadia Main Road, Tilak Nagar, Indore, MP 452018",
    remarks: null,
  },

  // Architect (4)
  {
    name: "Studio Vastu & Design",
    customerType: "Architect",
    mobile: "9827243018",
    alternateNumber: "9827243019",
    email: "studio@vastudesign.in",
    gstNumber: "23AABFS7123R1Z6",
    billingAddress: "402, Gold Arcade, Old Palasia, Indore, MP 452001",
    remarks: "Custom slim-profile aluminium French doors",
  },
  {
    name: "Ar. Siddharth Maheshwari",
    customerType: "Architect",
    mobile: "9827354020",
    alternateNumber: null,
    email: "siddharth.arch@gmail.com",
    gstNumber: null,
    billingAddress: "65, Gulmohar Colony, Near Saket, Indore, MP 452018",
    remarks: "Boutique residence elevation drawings",
  },
  {
    name: "FormSpace Architects",
    customerType: "Architect",
    mobile: "9827465021",
    alternateNumber: "9827465022",
    email: "hello@formspace.co.in",
    gstNumber: "23AAECF4908B1Z2",
    billingAddress: "108, BCM Heights, Vijay Nagar, Indore, MP 452010",
    remarks: "Minimalist corner glass & casement series",
  },
  {
    name: "Ar. Priya Deshmukh",
    customerType: "Architect",
    mobile: "9827576023",
    alternateNumber: null,
    email: null,
    gstNumber: null,
    billingAddress: "29, Rajendra Nagar, Near Annapurna Road, Indore, MP 452012",
    remarks: null,
  },

  // Contractor (4)
  {
    name: "Patel Civil & Interior Works",
    customerType: "Contractor",
    mobile: "9827687024",
    alternateNumber: "9827687025",
    email: "patelcivil.indore@gmail.com",
    gstNumber: "23AABCP6410E1Z1",
    billingAddress: "72, Bhawarkua Main Road, Indore, MP 452001",
    remarks: "Turnkey commercial interior & glass work",
  },
  {
    name: "Maa Vaishno Fabrication",
    customerType: "Contractor",
    mobile: "9827798026",
    alternateNumber: null,
    email: null,
    gstNumber: null,
    billingAddress: "11, Loha Mandi, Transport Nagar, Indore, MP 452001",
    remarks: "Regular hardware & mesh door orders",
  },
  {
    name: "Om Sai Turnkey Projects",
    customerType: "Contractor",
    mobile: "9827809027",
    alternateNumber: "9827809028",
    email: "omsaiturnkey@gmail.com",
    gstNumber: "23AADCO3918G1Z5",
    billingAddress: "33, Sudama Nagar, Sector D, Indore, MP 452009",
    remarks: "School & hostel window replacement",
  },
  {
    name: "Rathore Building Contractors",
    customerType: "Contractor",
    mobile: "9827910029",
    alternateNumber: null,
    email: "rathore.contractors@yahoo.com",
    gstNumber: null,
    billingAddress: "54, Banganga Main Road, Indore, MP 452015",
    remarks: null,
  },
];

async function main() {
  // Validate GSTIN format before any database write
  for (const c of SAMPLE_CUSTOMERS) {
    if (c.gstNumber !== null) {
      const normalized = c.gstNumber.trim().toUpperCase();
      if (!GSTIN_REGEX.test(normalized)) {
        throw new Error(`Invalid GSTIN format for ${c.name}: ${c.gstNumber}`);
      }
      c.gstNumber = normalized;
    }
  }

  const existing = await prisma.customer.findMany({
    select: { mobile: true, customerCode: true },
  });
  const existingMobiles = new Set(existing.map((e) => e.mobile.trim()));
  const existingCodes = new Set(existing.map((e) => e.customerCode.trim()));

  let nextSeq = existing.length + 1;
  const getNextCustomerCode = () => {
    let code = `CUST-${String(nextSeq).padStart(4, "0")}`;
    while (existingCodes.has(code)) {
      nextSeq += 1;
      code = `CUST-${String(nextSeq).padStart(4, "0")}`;
    }
    existingCodes.add(code);
    nextSeq += 1;
    return code;
  };

  const toInsert = SAMPLE_CUSTOMERS.filter((c) => !existingMobiles.has(c.mobile.trim())).map((c) => ({
    customerCode: getNextCustomerCode(),
    name: c.name,
    contactPerson: c.name,
    mobile: c.mobile,
    alternateNumber: c.alternateNumber,
    email: c.email,
    billingAddress: c.billingAddress,
    city: "Indore",
    state: "Madhya Pradesh",
    gstNumber: c.gstNumber,
    customerType: c.customerType,
    remarks: c.remarks,
  }));

  if (toInsert.length === 0) {
    console.log("All 20 sample customers already exist. 0 new records inserted.");
    return;
  }

  const result = await prisma.customer.createMany({
    data: toInsert,
    skipDuplicates: true,
  });

  console.log(`Inserted ${result.count} sample customer(s) into Customer table.`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Seed customers error:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
