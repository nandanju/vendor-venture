import { clamp } from "@/lib/geo/spatial";
import type { AmortizationRow, LoanCalculationResult } from "@/types";

export const SCHEME_RULES = {
  MICRO_FINANCE: {
    id: "MICRO_FINANCE" as const,
    name: "Micro Finance Scheme",
    maxProjectCost: 140_000,
    maxLoanCap: 125_000,
    loanSharePercent: 90,
    annualInterestRate: 6.5,
    tenureMonths: 36,
    tenureYears: 3,
    moratoriumMonths: 3,
    description:
      "For micro projects up to ₹1.40 lakh. Funding agency provides up to 90% (max ₹1.25 lakh) at 6.5% p.a. interest, repaid over 3 years (incl. 3-month interest-only moratorium).",
  },
  TERM_LOAN: {
    id: "TERM_LOAN" as const,
    name: "Term Loan Scheme",
    maxProjectCost: 5_000_000,
    maxLoanCap: 4_500_000,
    loanSharePercent: 90,
    annualInterestRate: 8.0,
    tenureMonths: 84,
    tenureYears: 7,
    moratoriumMonths: 6,
    description:
      "For larger projects costing between ₹1.40 lakh and ₹50.00 lakh. Funding agency provides up to 90% (max ₹45 lakh) at 8% p.a. interest rate, repaid over 7 years (incl. 6-month moratorium).",
  },
};

export interface ReferenceScheme2026 {
  id: string;
  name: string;
  agency: string;
  loanLimit: string;
  subsidyOrMargin: string;
  interestNote: string;
  tenureNote: string;
  eligibility: string;
  highlightBadge?: string;
}

export const REFERENCE_SCHEMES_2026: ReferenceScheme2026[] = [
  {
    id: "pmmy-shishu",
    name: "PMMY / MUDRA — Shishu",
    agency: "MUDRA / Public & Private Banks",
    loanLimit: "Up to ₹50,000",
    subsidyOrMargin: "Nil collateral; lender margin varies",
    interestNote: "Indicative 8.5%–11.5% p.a. (bank-linked)",
    tenureNote: "Up to 5 years",
    eligibility: "New street vendors, tea stalls, tailoring & tiny trading units.",
  },
  {
    id: "pmmy-kishore",
    name: "PMMY / MUDRA — Kishore",
    agency: "MUDRA / Scheduled Banks",
    loanLimit: "₹50,000 – ₹5,00,000",
    subsidyOrMargin: "Nil collateral; ~10% promoter margin",
    interestNote: "Indicative 9.0%–12.0% p.a. (bank-linked)",
    tenureNote: "3–5 years",
    eligibility: "Expanding kirana stores, tiffin centers, pharmacies & apparel shops.",
  },
  {
    id: "pmmy-tarun",
    name: "PMMY / MUDRA — Tarun",
    agency: "MUDRA / Scheduled Banks",
    loanLimit: "₹5,00,000 – ₹10,00,000",
    subsidyOrMargin: "Nil collateral; 10%–15% margin",
    interestNote: "Indicative 9.5%–12.5% p.a. (bank-linked)",
    tenureNote: "5–7 years",
    eligibility: "Established retail/service units scaling equipment & working capital.",
  },
  {
    id: "pmmy-tarun-plus",
    name: "PMMY / MUDRA — Tarun Plus",
    agency: "MUDRA / Scheduled Banks",
    loanLimit: "₹10,00,000 – ₹20,00,000",
    subsidyOrMargin: "Nil collateral (repeat category)",
    interestNote: "Indicative 9.5%–13.0% p.a. (lender rates vary)",
    tenureNote: "5–7 years",
    eligibility:
      "Repeat entrepreneurs who previously availed and successfully repaid a prior Tarun loan.",
    highlightBadge: "2026 Expanded Tier",
  },
  {
    id: "pmegp",
    name: "PMEGP (KVIC)",
    agency: "Ministry of MSME / KVIC",
    loanLimit: "Up to ₹50 Lakh (Mfg) / ₹20 Lakh (Service)",
    subsidyOrMargin: "15%–35% margin money subsidy (5%–10% own margin)",
    interestNote: "Normal bank rate on net loan amount",
    tenureNote: "3–7 years (6-mo moratorium typical)",
    eligibility: "First-generation urban/rural micro-entrepreneurs aged 18+.",
  },
  {
    id: "pmfme",
    name: "PMFME",
    agency: "MoFPI",
    loanLimit: "Project-linked credit",
    subsidyOrMargin: "35% credit-linked capital subsidy (max ₹10 Lakh/unit)",
    interestNote: "Prevailing bank MCLR/EBLR rates",
    tenureNote: "5–7 years",
    eligibility: "Individual micro food-processing units (bakery, condiments, tiffin prep).",
  },
  {
    id: "pm-vishwakarma",
    name: "PM Vishwakarma",
    agency: "Ministry of MSME",
    loanLimit: "₹1 Lakh (1st tranche) + ₹2 Lakh (2nd tranche)",
    subsidyOrMargin: "No collateral; ₹15,000 toolkit incentive",
    interestNote: "Concessional 5% fixed interest (8% GoI subvention)",
    tenureNote: "18 months (1st) / 30 months (2nd)",
    eligibility: "Registered traditional artisans, tailors, carpenters & craft trades.",
  },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function selectScheme(projectCost: number) {
  return projectCost <= SCHEME_RULES.MICRO_FINANCE.maxProjectCost
    ? SCHEME_RULES.MICRO_FINANCE
    : SCHEME_RULES.TERM_LOAN;
}

/**
 * Pure deterministic Loan, Moratorium & Amortization Engine.
 * Guarantees remainingBalance === 0 exactly on the final month n.
 */
export function calculateLoan(params: {
  mode?: "FORWARD" | "REVERSE";
  projectCost?: number;
  availableCapital?: number;
  marginPercent?: number;
}): LoanCalculationResult {
  const mode = params.mode ?? "FORWARD";
  const safeMargin =
    typeof params.marginPercent === "number" && Number.isFinite(params.marginPercent)
      ? params.marginPercent
      : 10;
  const marginPercent = clamp(safeMargin, 5, 80);

  let rawProjectCost = 0;
  if (mode === "REVERSE") {
    const rawCap =
      typeof params.availableCapital === "number" && Number.isFinite(params.availableCapital)
        ? params.availableCapital
        : 0;
    const cap = clamp(rawCap, 0, 5_000_000);
    rawProjectCost = Math.min(5_000_000, Math.round(cap / (marginPercent / 100)));
  } else {
    const rawCost =
      typeof params.projectCost === "number" && Number.isFinite(params.projectCost)
        ? params.projectCost
        : 0;
    rawProjectCost = clamp(rawCost, 0, 5_000_000);
  }

  const projectCost = Math.round(rawProjectCost);
  const scheme = selectScheme(projectCost);

  const intendedLoanShare = projectCost * (1 - marginPercent / 100);
  const loanAmount = Math.round(Math.min(intendedLoanShare, scheme.maxLoanCap));
  const loanCapped = intendedLoanShare > scheme.maxLoanCap;
  const beneficiaryContribution = Math.max(0, projectCost - loanAmount);

  const r = scheme.annualInterestRate / 100 / 12;
  const emiMonths = scheme.tenureMonths - scheme.moratoriumMonths;

  const moratoriumMonthlyInterest = loanAmount > 0 ? round2(loanAmount * r) : 0;

  let monthlyEmi = 0;
  if (loanAmount > 0 && emiMonths > 0) {
    if (r === 0) {
      monthlyEmi = round2(loanAmount / emiMonths);
    } else {
      const factor = Math.pow(1 + r, emiMonths);
      monthlyEmi = round2((loanAmount * r * factor) / (factor - 1));
    }
  }

  const schedule: AmortizationRow[] = [];
  let remaining = loanAmount;
  let totalDeductedSoFar = 0;
  let totalMoratoriumInterest = 0;
  let totalEmiInterest = 0;
  let firstEmiPrincipal = 0;
  let firstEmiInterest = 0;

  // Phase 1: Moratorium (interest-only grace period, ₹0 principal deducted)
  for (let m = 1; m <= scheme.moratoriumMonths; m++) {
    const interestPaid = loanAmount > 0 ? round2(remaining * r) : 0;
    const amountPaid = interestPaid;
    totalMoratoriumInterest = round2(totalMoratoriumInterest + interestPaid);
    totalDeductedSoFar = round2(totalDeductedSoFar + amountPaid);

    schedule.push({
      month: m,
      phase: "MORATORIUM",
      phaseLabel: "Moratorium Grace",
      amountPaid,
      principalComponent: 0,
      interestPaid,
      totalDeductedSoFar,
      remainingBalance: round2(remaining),
    });
  }

  // Phase 2: Standard EMI repayment with final-month exact residue adjustment
  for (let i = 1; i <= emiMonths; i++) {
    const monthNum = scheme.moratoriumMonths + i;
    const isFinal = i === emiMonths;
    const interestPaid = loanAmount > 0 ? round2(remaining * r) : 0;

    let principalComponent = 0;
    let amountPaid = 0;

    if (loanAmount > 0) {
      if (isFinal) {
        // Exact payoff so remainingBalance === 0
        principalComponent = round2(remaining);
        amountPaid = round2(principalComponent + interestPaid);
        remaining = 0;
      } else {
        principalComponent = round2(Math.min(remaining, Math.max(0, monthlyEmi - interestPaid)));
        amountPaid = round2(principalComponent + interestPaid);
        remaining = round2(Math.max(0, remaining - principalComponent));
      }
    }

    if (i === 1) {
      firstEmiPrincipal = principalComponent;
      firstEmiInterest = interestPaid;
    }

    totalEmiInterest = round2(totalEmiInterest + interestPaid);
    totalDeductedSoFar = round2(totalDeductedSoFar + amountPaid);

    schedule.push({
      month: monthNum,
      phase: "EMI",
      phaseLabel: "Monthly EMI",
      amountPaid,
      principalComponent,
      interestPaid,
      totalDeductedSoFar,
      remainingBalance: remaining === 0 ? 0 : round2(remaining),
    });
  }

  return {
    mode,
    schemeId: scheme.id,
    schemeName: scheme.name,
    schemeDescription: scheme.description,
    projectCost,
    marginPercent,
    beneficiaryContribution,
    loanAmount,
    loanCapped,
    maxLoanCap: scheme.maxLoanCap,
    annualInterestRate: scheme.annualInterestRate,
    tenureMonths: scheme.tenureMonths,
    tenureYears: scheme.tenureYears,
    moratoriumMonths: scheme.moratoriumMonths,
    emiMonths,
    moratoriumMonthlyInterest,
    monthlyEmi,
    firstEmiPrincipal,
    firstEmiInterest,
    totalMoratoriumInterest,
    totalEmiInterest,
    totalInterest: round2(totalMoratoriumInterest + totalEmiInterest),
    totalMoneyDeducted: round2(totalDeductedSoFar),
    finalRemainingBalance: schedule.length > 0 ? schedule[schedule.length - 1].remainingBalance : 0,
    schedule,
  };
}
