import { describe, expect, it } from "vitest";
import { calculateLoan } from "@/lib/finance/loan-engine";

describe("Loan & Amortization Engine", () => {
  it("amortizes Micro Finance Scheme (6.5%, 36m, 3m moratorium) to EXACTLY ₹0", () => {
    const res = calculateLoan({
      mode: "FORWARD",
      projectCost: 140_000,
      marginPercent: 10,
    });

    expect(res.schemeId).toBe("MICRO_FINANCE");
    expect(res.annualInterestRate).toBe(6.5);
    expect(res.tenureMonths).toBe(36);
    expect(res.moratoriumMonths).toBe(3);
    expect(res.emiMonths).toBe(33);
    expect(res.loanAmount).toBe(125_000); // capped at ₹1.25 Lakh
    expect(res.loanCapped).toBe(true);
    expect(res.schedule).toHaveLength(36);
    expect(res.schedule[0].principalComponent).toBe(0);
    expect(res.schedule[2].phase).toBe("MORATORIUM");
    expect(res.schedule[3].phase).toBe("EMI");
    expect(res.schedule[res.schedule.length - 1].remainingBalance).toBe(0);
    expect(res.finalRemainingBalance).toBe(0);
  });

  it("amortizes Term Loan Scheme (8%, 84m, 6m moratorium) to EXACTLY ₹0", () => {
    const res = calculateLoan({
      mode: "FORWARD",
      projectCost: 730_000,
      marginPercent: 10,
    });

    expect(res.schemeId).toBe("TERM_LOAN");
    expect(res.annualInterestRate).toBe(8.0);
    expect(res.tenureMonths).toBe(84);
    expect(res.moratoriumMonths).toBe(6);
    expect(res.emiMonths).toBe(78);
    expect(res.loanAmount).toBe(657_000);
    expect(res.beneficiaryContribution).toBe(73_000);
    expect(Math.round(res.moratoriumMonthlyInterest)).toBe(4380);
    expect(Math.round(res.monthlyEmi)).toBe(10829);
    expect(res.schedule).toHaveLength(84);
    expect(res.schedule[res.schedule.length - 1].remainingBalance).toBe(0);
    expect(res.finalRemainingBalance).toBe(0);
  });

  it("supports reverse calculator from margin capital", () => {
    const res = calculateLoan({
      mode: "REVERSE",
      availableCapital: 10_000,
      marginPercent: 10,
    });
    expect(res.projectCost).toBe(100_000);
    expect(res.loanAmount).toBe(90_000);
    expect(res.schemeId).toBe("MICRO_FINANCE");
    expect(res.finalRemainingBalance).toBe(0);
  });
});
