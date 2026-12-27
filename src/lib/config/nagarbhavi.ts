export const NAGARBHAVI_CENTER = {
  name: "BDA Complex, Nagarbhavi",
  subtitle: "Nagarbhavi 2nd Stage, Bengaluru — PIN 560072, Karnataka",
  lat: 12.96824,
  lng: 77.51266,
  pin: "560072",
} as const;

export const BENGALURU_VIEWBOX = {
  west: 77.41,
  east: 77.65,
  south: 12.88,
  north: 13.06,
} as const;

export const RADIUS_OPTIONS_KM = [1, 2, 3, 5, 10] as const;
export const DEFAULT_RADIUS_KM = 2;

export interface LocationPreset {
  id: string;
  label: string;
  shortLabel: string;
  lat: number;
  lng: number;
  zoneHint: "campus" | "commercial" | "residential" | "transit";
  description: string;
}

export const NAGARBHAVI_PRESETS: LocationPreset[] = [
  {
    id: "bda-complex",
    label: "Nagarbhavi BDA Complex (PIN 560072)",
    shortLabel: "Nagarbhavi BDA Complex",
    lat: 12.96824,
    lng: 77.51266,
    zoneHint: "commercial",
    description: "Core retail hub, BMTC connectivity, civic & banking cluster.",
  },
  {
    id: "nagarbhavi-2nd-stage",
    label: "Nagarbhavi 2nd Stage Main Road",
    shortLabel: "Nagarbhavi 2nd Stage",
    lat: 12.9629,
    lng: 77.5101,
    zoneHint: "residential",
    description: "Dense residential catchment with apartments and local markets.",
  },
  {
    id: "kle-college",
    label: "Near KLE College / NLSIU Campus Belt",
    shortLabel: "Near KLE College",
    lat: 12.9565,
    lng: 77.5142,
    zoneHint: "campus",
    description: "High student footfall near KLE, NLSIU, BASE University & BU.",
  },
  {
    id: "orr-deepashri",
    label: "Outer Ring Road / Deepashri Hospital",
    shortLabel: "ORR / Deepashri Hospital",
    lat: 12.9648,
    lng: 77.5179,
    zoneHint: "transit",
    description: "High-visibility ORR trunk road corridor near hospital & bus bays.",
  },
  {
    id: "dr-ait",
    label: "Dr. Ambedkar Institute of Technology (Dr. AIT, Mallathahalli)",
    shortLabel: "Dr. Ambedkar Inst. of Tech",
    lat: 12.9646,
    lng: 77.50659,
    zoneHint: "campus",
    description:
      "Major engineering campus (OSM way/113384298) in Vinayaka Layout / Mallathahalli (PIN 560072) with strong student, PG, tiffin, cafe & stationery demand.",
  },
];

export const DEFAULT_OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
