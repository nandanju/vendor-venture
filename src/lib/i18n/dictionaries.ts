export type SupportedLocale = "en" | "kn" | "hi" | "te" | "ta" | "mr";

export interface LocaleMeta {
  code: SupportedLocale;
  label: string;
  nativeLabel: string;
  ready: boolean;
}

export const LOCALES: LocaleMeta[] = [
  { code: "en", label: "English", nativeLabel: "English", ready: true },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ", ready: true },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", ready: true },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు", ready: false },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்", ready: false },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", ready: false },
];

export type DictKey =
  | "brandName"
  | "brandTagline"
  | "navHome"
  | "navAnalyzer"
  | "navReportBusiness"
  | "navFinance"
  | "navMyReports"
  | "navProfile"
  | "navWhatsApp"
  | "navAdmin"
  | "loyaltyPoints"
  | "welcomeTitle"
  | "welcomeSubtitle"
  | "waBannerTitle"
  | "waBannerSubtitle"
  | "waBannerCta"
  | "cardAnalyzerDesc"
  | "cardReportDesc"
  | "cardFinanceDesc"
  | "generateReport"
  | "signIn"
  | "signOut"
  | "analyzerTitle"
  | "analyzerSubtitle"
  | "financeTitle"
  | "financeSubtitle"
  | "reportBizTitle"
  | "myReportsTitle";

const EN: Record<DictKey, string> = {
  brandName: "Vendor Venture",
  brandTagline: "Hyper-Local Nagarbhavi Intelligence",
  navHome: "Home",
  navAnalyzer: "Business Analyzer",
  navReportBusiness: "Report a Business",
  navFinance: "Finance Calculator",
  navMyReports: "My Reports",
  navProfile: "My Profile",
  navWhatsApp: "WhatsApp Bot",
  navAdmin: "Admin Center",
  loyaltyPoints: "LOYALTY POINTS",
  welcomeTitle: "Welcome to Vendor Venture",
  welcomeSubtitle:
    "Evaluate local Nagarbhavi market demand, real OpenStreetMap competition gaps, financial feasibility, and unmapped shop locations before launching.",
  waBannerTitle: "Vendor Venture WhatsApp Assistant",
  waBannerSubtitle:
    "Analyze Nagarbhavi locations, check MUDRA / Term Loan eligibility & 2026 government schemes via WhatsApp!",
  waBannerCta: "Chat on WhatsApp",
  cardAnalyzerDesc:
    "Evaluate deterministic 8-factor feasibility score (100 pts) & Gemini AI SWOT insights using live OSM data.",
  cardReportDesc:
    "Submit unmapped Nagarbhavi shops missing on OSM & Google Maps. Verified listings earn +20 Loyalty Points.",
  cardFinanceDesc:
    "Calculate Micro Finance, Term Loan & 2026 scheme EMIs, moratorium grace interest, and exact payoff schedules.",
  generateReport: "Generate Business Feasibility Report",
  signIn: "Sign In",
  signOut: "Sign Out",
  analyzerTitle: "Business Analyzer",
  analyzerSubtitle:
    "Evaluate real Nagarbhavi OpenStreetMap demand, competitor density, financial readiness, and Gemini AI insights before launching your business.",
  financeTitle: "Government Loan & Financial Analyzer",
  financeSubtitle:
    "Structuring tool for Micro Finance, Term Loan & 2026 MSME schemes (incl. MUDRA Tarun Plus ₹10L–₹20L).",
  reportBizTitle: "Report an Unmapped Shop / Business",
  myReportsTitle: "My Feasibility Reports",
};

const KN: Partial<Record<DictKey, string>> = {
  brandName: "ವೆಂಡರ್ ವೆಂಚರ್",
  brandTagline: "ನಾಗರಭಾವಿ ವ್ಯಾಪಾರ ಬುದ್ಧಿಮತ್ತೆ",
  navHome: "ಮುಖಪುಟ",
  navAnalyzer: "ವ್ಯಾಪಾರ ವಿಶ್ಲೇಷಕ",
  navReportBusiness: "ಅಂಗಡಿ ವರದಿ ಮಾಡಿ",
  navFinance: "ಹಣಕಾಸು ಕ್ಯಾಲ್ಕುಲೇಟರ್",
  navMyReports: "ನನ್ನ ವರದಿಗಳು",
  navProfile: "ನನ್ನ ಪ್ರೊಫೈಲ್",
  navWhatsApp: "ವಾಟ್ಸಾಪ್ ಬಾಟ್",
  navAdmin: "ನಿರ್ವಾಹಕ ಕೇಂದ್ರ",
  loyaltyPoints: "ಲಾಯಲ್ಟಿ ಅಂಕಗಳು",
  welcomeTitle: "ವೆಂಡರ್ ವೆಂಚರ್‌ಗೆ ಸ್ವಾಗತ",
  welcomeSubtitle:
    "ವ್ಯಾಪಾರ ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ನಾಗರಭಾವಿಯ ಸ್ಥಳೀಯ ಬೇಡಿಕೆ, ನೈಜ OSM ಸ್ಪರ್ಧೆ, ಮತ್ತು ಸಾಲದ ಅರ್ಹತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
  waBannerTitle: "ವೆಂಡರ್ ವೆಂಚರ್ ವಾಟ್ಸಾಪ್ ಸಹಾಯಕ",
  waBannerSubtitle:
    "ವಾಟ್ಸಾಪ್ ಮೂಲಕವೇ ಸ್ಥಳ ವಿಶ್ಲೇಷಣೆ, ಮುದ್ರಾ ಸಾಲ ಮತ್ತು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಮಾಹಿತಿ ಪಡೆಯಿರಿ!",
  waBannerCta: "ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಚಾಟ್ ಮಾಡಿ",
  cardAnalyzerDesc:
    "ನೈಜ OSM ಡೇಟಾ ಆಧಾರಿತ 8-ಅಂಶಗಳ (100 ಅಂಕ) ವ್ಯಾಪಾರ ಸಾಧ್ಯತಾ ಸ್ಕೋರ್ ಮತ್ತು Gemini AI SWOT ವಿಶ್ಲೇಷಣೆ.",
  cardReportDesc:
    "Google Maps ಮತ್ತು OSM ನಲ್ಲಿ ಇಲ್ಲದ ನಾಗರಭಾವಿ ಅಂಗಡಿಗಳನ್ನು ವರದಿ ಮಾಡಿ. ದೃಢೀಕರಣದ ನಂತರ +20 ಅಂಕ ಪಡೆಯಿರಿ.",
  cardFinanceDesc:
    "ಮೈಕ್ರೋ ಫೈನಾನ್ಸ್, ಟರ್ಮ್ ಲೋನ್ ಮತ್ತು 2026 ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ EMI ಹಾಗೂ ಮೊರಟೋರಿಯಂ ಲೆಕ್ಕಾಚಾರ ಮಾಡಿ.",
  generateReport: "ವ್ಯಾಪಾರ ಸಾಧ್ಯತಾ ವರದಿ ರಚಿಸಿ",
  signIn: "ಲಾಗಿನ್",
  signOut: "ಲಾಗ್ ಔಟ್",
  analyzerTitle: "ವ್ಯಾಪಾರ ವಿಶ್ಲೇಷಕ",
  analyzerSubtitle:
    "ನಾಗರಭಾವಿಯ ನೈಜ OpenStreetMap ಬೇಡಿಕೆ, ಸ್ಪರ್ಧೆ ಮತ್ತು ಹಣಕಾಸು ಅರ್ಹತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
  financeTitle: "ಸರ್ಕಾರಿ ಸಾಲ ಮತ್ತು ಹಣಕಾಸು ವಿಶ್ಲೇಷಕ",
  financeSubtitle: "ಮೈಕ್ರೋ ಫೈನಾನ್ಸ್, ಟರ್ಮ್ ಲೋನ್ ಮತ್ತು MUDRA ತರುಣ್ ಪ್ಲಸ್ ಯೋಜನೆಗಳ ಲೆಕ್ಕಾಚಾರ.",
  reportBizTitle: "ಮ್ಯಾಪ್ ಆಗದ ಅಂಗಡಿಯನ್ನು ವರದಿ ಮಾಡಿ",
  myReportsTitle: "ನನ್ನ ಸಾಧ್ಯತಾ ವರದಿಗಳು",
};

const HI: Partial<Record<DictKey, string>> = {
  brandName: "वेंडर वेंचर",
  brandTagline: "नागरभावी हाइपर-लोकल इंटेलिजेंस",
  navHome: "होम",
  navAnalyzer: "बिजनेस विश्लेषक",
  navReportBusiness: "दुकान रिपोर्ट करें",
  navFinance: "वित्त कैलकुलेटर",
  navMyReports: "मेरी रिपोर्ट्स",
  navProfile: "मेरी प्रोफाइल",
  navWhatsApp: "व्हाट्सएप बॉट",
  navAdmin: "एडमिन केंद्र",
  loyaltyPoints: "लॉयल्टी पॉइंट्स",
  welcomeTitle: "वेंडर वेंचर में आपका स्वागत है",
  welcomeSubtitle:
    "व्यापार शुरू करने से पहले नागरभावी की स्थानीय मांग, असली OSM प्रतिस्पर्धा, वित्तीय व्यवहार्यता और अनमैप्ड दुकानों का मूल्यांकन करें।",
  waBannerTitle: "वेंडर वेंचर व्हाट्सएप सहायक",
  waBannerSubtitle:
    "सीधे व्हाट्सएप पर लोकेशन विश्लेषण, मुद्रा ऋण और 2026 सरकारी योजनाओं की जानकारी पाएं!",
  waBannerCta: "व्हाट्सएप पर चैट करें",
  cardAnalyzerDesc:
    "लाइव OSM डेटा के साथ 8-कारक (100 अंक) व्यवहार्यता स्कोर और Gemini AI SWOT विश्लेषण प्राप्त करें।",
  cardReportDesc:
    "OSM व Google Maps पर न दिखने वाली नागरभावी की दुकानें जोड़ें। सत्यापन के बाद +20 पॉइंट्स पाएं।",
  cardFinanceDesc:
    "माइक्रो फाइनेंस, टर्म लोन व 2026 योजनाओं की EMI, मोराटोरियम ब्याज और भुगतान अनुसूची गणना करें।",
  generateReport: "बिजनेस व्यवहार्यता रिपोर्ट बनाएं",
  signIn: "साइन इन",
  signOut: "साइन आउट",
  analyzerTitle: "बिजनेस विश्लेषक",
  analyzerSubtitle:
    "नागरभावी की वास्तविक OpenStreetMap मांग, प्रतिस्पर्धा और वित्तीय तैयारी का मूल्यांकन करें।",
  financeTitle: "सरकारी ऋण एवं वित्तीय विश्लेषक",
  financeSubtitle: "माइक्रो फाइनेंस, टर्म लोन और 2026 MSME योजनाओं (MUDRA Tarun Plus सहित) की संरचना।",
  reportBizTitle: "अनमैप्ड दुकान / व्यवसाय रिपोर्ट करें",
  myReportsTitle: "मेरी व्यवहार्यता रिपोर्ट्स",
};

const DICTIONARIES: Record<SupportedLocale, Partial<Record<DictKey, string>>> = {
  en: EN,
  kn: KN,
  hi: HI,
  te: {},
  ta: {},
  mr: {},
};

export function t(locale: SupportedLocale, key: DictKey): string {
  return DICTIONARIES[locale]?.[key] ?? EN[key];
}
