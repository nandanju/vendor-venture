export interface CategoryConfig {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  osmSelectors: string[]; // Overpass selectors e.g. '["amenity"="restaurant"]'
  synonyms: string[];
  clusterTolerance: number; // 0 = avoid close competitors, 1 = benefits from clustering
  saturationPerSqKm: number; // Benchmark where competition pressure peaks
  targetPopPerCompetitor: number; // Ideal reachable people per competitor
  capexBenchmarkInr: number; // Nagarbhavi setup capex estimate
  monthlyWorkingCapitalInr: number; // Rent + staff + stock buffer per month
  baseSeasonalityScore: number; // Out of 5 (5 = very resilient)
  seasonalityNote: string;
  zoneSynergy: {
    campus: number; // 0..5
    commercial: number;
    residential: number;
    transit: number;
  };
  supplyRiskNote: string;
  defaultGoogleType: string;
}

export const BUSINESS_CATEGORIES: CategoryConfig[] = [
  {
    id: "tiffin-restaurant",
    label: "Tiffin Center / Restaurant",
    shortLabel: "Tiffin / Restaurant",
    icon: "Utensils",
    osmSelectors: [
      '["amenity"="restaurant"]',
      '["amenity"="fast_food"]',
      '["amenity"="food_court"]',
      '["amenity"="cafe"]',
      '["shop"="bakery"]',
    ],
    synonyms: [
      "restaurant",
      "fast_food",
      "food_court",
      "tiffin",
      "darshini",
      "hotel",
      "mess",
      "eatery",
      "canteen",
      "dosa",
      "idli",
      "biryani",
      "cafe",
      "bakery",
      "snacks",
      "food",
      "kitchen",
      "sagar",
      "udupi",
    ],
    clusterTolerance: 0.45,
    saturationPerSqKm: 14,
    targetPopPerCompetitor: 2500,
    capexBenchmarkInr: 220000,
    monthlyWorkingCapitalInr: 45000,
    baseSeasonalityScore: 4.1,
    seasonalityNote:
      "Steady daily morning/evening demand in Nagarbhavi; minor dips during university exam breaks and heavy monsoon evenings.",
    zoneSynergy: {
      campus: 5.0,
      commercial: 4.6,
      residential: 4.1,
      transit: 4.7,
    },
    supplyRiskNote:
      "Daily perishable sourcing from Yeshwanthpur/KR Market exposes margins to tomato/onion/LPG price swings.",
    defaultGoogleType: "restaurant",
  },
  {
    id: "clothing-business",
    label: "Clothing Business",
    shortLabel: "Clothing & Apparel",
    icon: "Shirt",
    osmSelectors: [
      '["shop"="clothes"]',
      '["shop"="boutique"]',
      '["shop"="fabric"]',
      '["shop"="tailor"]',
      '["shop"="fashion"]',
    ],
    synonyms: [
      "clothes",
      "clothing",
      "apparel",
      "boutique",
      "garments",
      "saree",
      "sarees",
      "textile",
      "fashion",
      "wear",
      "tailor",
      "mens",
      "womens",
      "kids",
      "fabric",
      "silks",
    ],
    clusterTolerance: 0.78, // Apparel streets benefit from comparison shopping
    saturationPerSqKm: 12,
    targetPopPerCompetitor: 3500,
    capexBenchmarkInr: 300000,
    monthlyWorkingCapitalInr: 55000,
    baseSeasonalityScore: 3.4,
    seasonalityNote:
      "Peaks sharply during Dasara, Deepavali, Ugadi, and wedding seasons; slower off-peak turnover in June–August.",
    zoneSynergy: {
      campus: 3.7,
      commercial: 4.9,
      residential: 3.9,
      transit: 4.0,
    },
    supplyRiskNote:
      "Dead-stock sizing risk if sourcing from Chickpet/Surat wholesale cycles outruns local preference.",
    defaultGoogleType: "clothing_store",
  },
  {
    id: "supermarket-kirana",
    label: "D-Mart / Supermarket",
    shortLabel: "Supermarket / Kirana",
    icon: "ShoppingBasket",
    osmSelectors: [
      '["shop"="supermarket"]',
      '["shop"="convenience"]',
      '["shop"="general"]',
      '["shop"="department_store"]',
      '["shop"="grocery"]',
    ],
    synonyms: [
      "supermarket",
      "convenience",
      "grocery",
      "kirana",
      "provision",
      "general",
      "mart",
      "d-mart",
      "dmart",
      "department_store",
      "stores",
      "bazaar",
      "fresh",
      "hypermarket",
      "organic",
    ],
    clusterTolerance: 0.35,
    saturationPerSqKm: 10,
    targetPopPerCompetitor: 2800,
    capexBenchmarkInr: 650000,
    monthlyWorkingCapitalInr: 95000,
    baseSeasonalityScore: 4.5,
    seasonalityNote:
      "Non-discretionary essentials sustain stable monthly revenue year-round with mild festival bulk uplift.",
    zoneSynergy: {
      campus: 3.8,
      commercial: 4.3,
      residential: 5.0,
      transit: 4.1,
    },
    supplyRiskNote:
      "Thin FMCG margins (8–14%) require tight expiry tracking and fast inventory rotation against quick-commerce apps.",
    defaultGoogleType: "supermarket",
  },
  {
    id: "petrol-bunk",
    label: "Petrol Bunk",
    shortLabel: "Petrol Bunk / Fuel",
    icon: "Fuel",
    osmSelectors: ['["amenity"="fuel"]'],
    synonyms: [
      "fuel",
      "petrol",
      "diesel",
      "bunk",
      "gas_station",
      "hp",
      "bharat",
      "bpcl",
      "hpcl",
      "indian oil",
      "iocl",
      "shell",
      "cng",
      "ev charging",
    ],
    clusterTolerance: 0.12,
    saturationPerSqKm: 1.5,
    targetPopPerCompetitor: 28000,
    capexBenchmarkInr: 3200000,
    monthlyWorkingCapitalInr: 260000,
    baseSeasonalityScore: 4.4,
    seasonalityNote:
      "Highly inelastic urban commuter fuel demand along ORR; monsoon slightly shifts 2-wheeler to 4-wheeler mix.",
    zoneSynergy: {
      campus: 2.0,
      commercial: 3.4,
      residential: 1.6,
      transit: 5.0,
    },
    supplyRiskNote:
      "Heavy licensing (PESO, BBMP/BWCC NOC, OMC dealership) and wide arterial plot frontage strictly required.",
    defaultGoogleType: "gas_station",
  },
  {
    id: "electronics-store",
    label: "Electronics Store",
    shortLabel: "Electronics & Mobile",
    icon: "Smartphone",
    osmSelectors: [
      '["shop"="electronics"]',
      '["shop"="mobile_phone"]',
      '["shop"="computer"]',
      '["shop"="appliance"]',
    ],
    synonyms: [
      "electronics",
      "mobile",
      "mobile_phone",
      "computer",
      "laptop",
      "appliance",
      "gadgets",
      "electrical",
      "tv",
      "phone",
      "repair",
      "telecom",
      "accessories",
    ],
    clusterTolerance: 0.68,
    saturationPerSqKm: 8,
    targetPopPerCompetitor: 4800,
    capexBenchmarkInr: 450000,
    monthlyWorkingCapitalInr: 70000,
    baseSeasonalityScore: 3.6,
    seasonalityNote:
      "Strong Q3–Q4 festival EMI spikes and academic-year laptop/phone demand; online sales create price pressure.",
    zoneSynergy: {
      campus: 4.3,
      commercial: 4.9,
      residential: 3.4,
      transit: 4.2,
    },
    supplyRiskNote:
      "Fast product depreciation and warranty/service handling favor repair + accessory attach rates.",
    defaultGoogleType: "electronics_store",
  },
  {
    id: "pharmacy-medical",
    label: "Pharmacy / Medical Store",
    shortLabel: "Pharmacy / Medical",
    icon: "Pill",
    osmSelectors: ['["amenity"="pharmacy"]', '["shop"="chemist"]', '["shop"="medical_supply"]'],
    synonyms: [
      "pharmacy",
      "medical",
      "chemist",
      "drug",
      "pharma",
      "medicine",
      "apollo",
      "medplus",
      "clinic",
      "healthcare",
      "ayurveda",
      "diagnostics",
    ],
    clusterTolerance: 0.35,
    saturationPerSqKm: 9,
    targetPopPerCompetitor: 3600,
    capexBenchmarkInr: 380000,
    monthlyWorkingCapitalInr: 65000,
    baseSeasonalityScore: 4.8,
    seasonalityNote:
      "Recession-resistant essential demand; peaks slightly during monsoon viral season and winter respiratory trends.",
    zoneSynergy: {
      campus: 3.9,
      commercial: 4.4,
      residential: 4.8,
      transit: 4.5,
    },
    supplyRiskNote:
      "Requires registered pharmacist license (DL Form 20/21) and cold-chain backup for insulin/vaccines.",
    defaultGoogleType: "pharmacy",
  },
  {
    id: "cafe-bakery",
    label: "Cafe / Bakery",
    shortLabel: "Cafe / Bakery",
    icon: "Coffee",
    osmSelectors: [
      '["amenity"="cafe"]',
      '["shop"="bakery"]',
      '["shop"="pastry"]',
      '["shop"="confectionery"]',
      '["shop"="coffee"]',
    ],
    synonyms: [
      "cafe",
      "coffee",
      "bakery",
      "pastry",
      "cake",
      "tea",
      "chai",
      "bake",
      "confectionery",
      "dessert",
      "ice_cream",
      "juice",
      "shakes",
      "condiments",
    ],
    clusterTolerance: 0.55,
    saturationPerSqKm: 11,
    targetPopPerCompetitor: 3200,
    capexBenchmarkInr: 280000,
    monthlyWorkingCapitalInr: 50000,
    baseSeasonalityScore: 3.9,
    seasonalityNote:
      "Strong afternoon/evening student hangout demand around KLE/NLSIU/BASE; holiday breaks temporarily trim footfall.",
    zoneSynergy: {
      campus: 5.0,
      commercial: 4.6,
      residential: 3.8,
      transit: 4.3,
    },
    supplyRiskNote:
      "Same-day baked inventory shelf life and specialty dairy/coffee bean cost volatility need tight waste control.",
    defaultGoogleType: "cafe",
  },
  {
    id: "custom",
    label: "Write Your Own...",
    shortLabel: "Custom Business",
    icon: "Sparkles",
    osmSelectors: ['["shop"]', '["amenity"]'],
    synonyms: [],
    clusterTolerance: 0.45,
    saturationPerSqKm: 10,
    targetPopPerCompetitor: 4000,
    capexBenchmarkInr: 250000,
    monthlyWorkingCapitalInr: 45000,
    baseSeasonalityScore: 3.7,
    seasonalityNote:
      "Estimated baseline urban Bengaluru demand resilience; verify specific vendor supply cycles locally.",
    zoneSynergy: {
      campus: 3.6,
      commercial: 4.1,
      residential: 3.8,
      transit: 3.9,
    },
    supplyRiskNote:
      "Custom categories require manual permit check (Trade License, GST, FSSAI if food-related).",
    defaultGoogleType: "store",
  },
];

export const COMMUNITY_REPORT_CATEGORIES = [
  { id: "supermarket-kirana", label: "Grocery Store / Kirana" },
  { id: "clothing-business", label: "Clothing & Apparel" },
  { id: "tiffin-restaurant", label: "Tea & Snack Stall / Tiffin" },
  { id: "cafe-bakery", label: "Cafe / Bakery" },
  { id: "electronics-store", label: "Electronics & Mobile" },
  { id: "pharmacy-medical", label: "Pharmacy / Medical Store" },
  { id: "petrol-bunk", label: "Fuel / Service Station" },
  { id: "custom", label: "Other Urban Micro-Business" },
];

export function getCategoryConfig(categoryId: string, customLabel?: string): CategoryConfig {
  const found = BUSINESS_CATEGORIES.find((c) => c.id === categoryId);
  if (found && found.id !== "custom") return found;
  const fallback = BUSINESS_CATEGORIES.find((c) => c.id === "custom")!;
  if (!customLabel || !customLabel.trim()) return fallback;
  const tokens = customLabel
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  return {
    ...fallback,
    label: customLabel.trim(),
    shortLabel: customLabel.trim(),
    synonyms: Array.from(new Set([...tokens, customLabel.trim().toLowerCase()])),
  };
}
