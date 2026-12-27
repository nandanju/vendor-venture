import { calculateLoan, REFERENCE_SCHEMES_2026 } from "@/lib/finance/loan-engine";
import { formatInr } from "@/lib/geo/spatial";

export type BotStep =
  | "MENU"
  | "ANALYSIS_LOCATION"
  | "ANALYSIS_CATEGORY"
  | "ANALYSIS_CAPITAL"
  | "ANALYSIS_SUMMARY_DONE"
  | "FINANCE_SCHEME"
  | "FINANCE_MARGIN";

export interface BotSessionState {
  step: BotStep;
  location?: string;
  category?: string;
  capital?: number;
  selectedFinanceOption?: "1" | "2" | "3";
  lastReportId?: string;
}

export interface BotReply {
  text: string;
  nextState: BotSessionState;
  quickReplies?: string[];
  triggerAnalysis?: {
    location: string;
    category: string;
    capital: number;
  };
}

export const WELCOME_MENU_TEXT = [
  "Welcome to Vendor Venture 🌱",
  "Empowering Nagarbhavi & Bengaluru Entrepreneurs",
  "",
  "Please choose an option:",
  "1. Business Analysis",
  "2. Finance Calculator",
  "3. Government Schemes",
  "4. Help",
  "",
  "Reply with a number (1-4)",
].join("\n");

export function processBotMessage(
  rawInput: string,
  state: BotSessionState
): BotReply {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  // Global reset commands
  if (
    lower === "hi" ||
    lower === "hello" ||
    lower === "hey" ||
    lower === "menu" ||
    lower === "start" ||
    lower === "0" ||
    lower === "back"
  ) {
    return {
      text: WELCOME_MENU_TEXT,
      nextState: { step: "MENU" },
      quickReplies: ["1", "2", "3", "4"],
    };
  }

  if (state.step === "MENU") {
    if (input === "1" || lower.includes("analysis")) {
      return {
        text: "📍 *Business Analysis (Nagarbhavi, Bengaluru)*\n\nEnter your location or landmark (e.g., *Nagarbhavi BDA Complex*, *Dr. Ambedkar Institute of Technology*, *KLE College*, *Nagarbhavi 2nd Stage*, *ORR / Deepashri Hospital*):",
        nextState: { step: "ANALYSIS_LOCATION" },
        quickReplies: [
          "Nagarbhavi BDA Complex",
          "Dr. Ambedkar Inst. of Tech",
          "Near KLE College",
          "Nagarbhavi 2nd Stage",
        ],
      };
    }
    if (input === "2" || lower.includes("finance") || lower.includes("loan")) {
      return {
        text: "💰 *Finance Calculator — Vendor Venture*\n\nSelect a financing option:\n1. Micro Finance Scheme (≤ ₹1.40L | 6.5% p.a. | 3 yrs)\n2. Term Loan Scheme (> ₹1.40L–₹50L | 8.0% p.a. | 7 yrs)\n3. Compare MSME Schemes (MUDRA Tarun Plus, PMEGP, PMFME)",
        nextState: { step: "FINANCE_SCHEME" },
        quickReplies: ["1", "2", "3"],
      };
    }
    if (input === "3" || lower.includes("scheme")) {
      const lines = [
        "🏛 *2026 Government Schemes Overview*",
        "_Indicative guidelines — lender rates & eligibility vary._",
        "",
        ...REFERENCE_SCHEMES_2026.map(
          (s) =>
            `• *${s.name}*: ${s.loanLimit} | ${s.subsidyOrMargin}`
        ),
        "",
        "Reply *Hi* for Main Menu or *2* to calculate your loan eligibility.",
      ];
      return {
        text: lines.join("\n"),
        nextState: { step: "MENU" },
        quickReplies: ["2", "Hi"],
      };
    }
    if (input === "4" || lower.includes("help")) {
      return {
        text: "ℹ️ *Vendor Venture Help*\n\n• Type *1* to run a live 8-factor Nagarbhavi feasibility check.\n• Type *2* to reverse-calculate loan & EMI from your margin capital.\n• Type *3* for PMMY/MUDRA (incl. Tarun Plus ₹10L–₹20L), PMEGP, PMFME & PM Vishwakarma.\n• Type *Hi* anytime to return to the menu.\n\n🌐 Web App: Visit /analyzer or /report-business (+20 Pts after Video Verification).",
        nextState: { step: "MENU" },
        quickReplies: ["1", "2", "3"],
      };
    }
    return {
      text: `Please reply with a valid option (1-4).\n\n${WELCOME_MENU_TEXT}`,
      nextState: { step: "MENU" },
      quickReplies: ["1", "2", "3", "4"],
    };
  }

  if (state.step === "ANALYSIS_LOCATION") {
    return {
      text: `Got it! Location set to *${input}*.\n\nWhat business type do you want to analyze? (e.g., *Tiffin Center / Restaurant*, *Cafe / Bakery*, *Pharmacy / Medical Store*, *Clothing Business*, *Electronics Store*)`,
      nextState: { step: "ANALYSIS_CATEGORY", location: input },
      quickReplies: [
        "Tiffin Center / Restaurant",
        "Cafe / Bakery",
        "Pharmacy / Medical Store",
      ],
    };
  }

  if (state.step === "ANALYSIS_CATEGORY") {
    return {
      text: `Business Type: *${input}*\n\nEnter your available startup capital in ₹ (numbers only, e.g. *50000* or *250000*):`,
      nextState: { ...state, step: "ANALYSIS_CAPITAL", category: input },
      quickReplies: ["50000", "150000", "500000"],
    };
  }

  if (state.step === "ANALYSIS_CAPITAL") {
    const trimmed = input.replace(/[,₹\s]/g, "");
    if (!/^\d+(\.\d+)?$/.test(trimmed)) {
      return {
        text: "Please enter a valid non-negative capital amount in ₹ (digits only, e.g. *50000* or *250000*).",
        nextState: state,
        quickReplies: ["50000", "150000", "500000"],
      };
    }
    const cleaned = Number(trimmed);
    return {
      text: `⏳ Fetching live OpenStreetMap data around *${state.location}* for *${state.category}*...`,
      nextState: {
        ...state,
        step: "ANALYSIS_SUMMARY_DONE",
        capital: cleaned,
      },
      triggerAnalysis: {
        location: state.location ?? "Nagarbhavi BDA Complex",
        category: state.category ?? "Tiffin Center / Restaurant",
        capital: cleaned,
      },
    };
  }

  if (state.step === "FINANCE_SCHEME") {
    if (input === "3") {
      return {
        text: REFERENCE_SCHEMES_2026.map(
          (s) => `• *${s.name}*\n  Limit: ${s.loanLimit} | ${s.interestNote}`
        )
          .join("\n\n")
          .concat("\n\nReply *Hi* for Main Menu."),
        nextState: { step: "MENU" },
        quickReplies: ["Hi", "1", "2"],
      };
    }
    if (input !== "1" && input !== "2") {
      return {
        text: "Please reply with *1* (Micro Finance), *2* (Term Loan), or *3* (Compare MSME Schemes).",
        nextState: state,
        quickReplies: ["1", "2", "3"],
      };
    }
    const opt = input;
    const example = opt === "2" ? "50000" : "10000";
    return {
      text: `Selected *${
        opt === "1" ? "Micro Finance Scheme" : "Term Loan Scheme"
      }*.\n\nEnter your available *margin capital* (10% own contribution) in ₹.\nExample: *${example}*`,
      nextState: { step: "FINANCE_MARGIN", selectedFinanceOption: opt },
      quickReplies: opt === "1" ? ["10000", "14000"] : ["50000", "100000", "250000"],
    };
  }

  if (state.step === "FINANCE_MARGIN") {
    const trimmed = input.replace(/[,₹\s]/g, "");
    if (!/^\d+(\.\d+)?$/.test(trimmed) || Number(trimmed) <= 0) {
      return {
        text: "Please enter a positive margin amount in ₹ (digits only, e.g. *10000* or *50000*).",
        nextState: state,
        quickReplies: ["10000", "50000"],
      };
    }
    const margin = Number(trimmed);
    const calc = calculateLoan({
      mode: "REVERSE",
      availableCapital: margin,
      marginPercent: 10,
    });
    const tierNote =
      state.selectedFinanceOption === "1" && calc.schemeId === "TERM_LOAN"
        ? "\n⚠️ _Note: This margin scales above ₹1.40L project cost, so the engine auto-upgraded you to Term Loan Scheme._"
        : state.selectedFinanceOption === "2" && calc.schemeId === "MICRO_FINANCE"
          ? "\nℹ️ _Note: This margin scales to ≤ ₹1.40L, so Micro Finance Scheme gives you a lower 6.5% p.a. rate._"
          : "";
    const text = [
      "📊 *Financial Calculation — Vendor Venture*",
      "──────────────────",
      `💵 Available Margin Capital: *${formatInr(margin)}*`,
      `📐 Beneficiary Contribution: *${calc.marginPercent}%*`,
      `🏙 Estimated Project Cost: *${formatInr(calc.projectCost)}*`,
      `🏦 Maximum Loan at 90%: *${formatInr(calc.loanAmount)}*${
        calc.loanCapped ? " (scheme cap applied)" : ""
      }`,
      "",
      `✅ Selected Scheme: *${calc.schemeName}*`,
      `📈 Interest Rate: *${calc.annualInterestRate}% p.a.*`,
      `📅 Repayment Period: *${calc.tenureYears} years (${calc.tenureMonths} months)*`,
      `⏳ Moratorium: *${calc.moratoriumMonths} months* (Interest-only: ${formatInr(calc.moratoriumMonthlyInterest)}/mo)`,
      `💳 Monthly EMI (after moratorium): *${formatInr(calc.monthlyEmi)}/mo*${tierNote}`,
      "",
      "Reply *Hi* for Main Menu or *2* to calculate again.",
    ].join("\n");

    return {
      text,
      nextState: { step: "MENU" },
      quickReplies: ["Hi", "1", "2"],
    };
  }

  return {
    text: WELCOME_MENU_TEXT,
    nextState: { step: "MENU" },
    quickReplies: ["1", "2", "3", "4"],
  };
}
