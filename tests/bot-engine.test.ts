import { describe, expect, it } from "vitest";
import { processBotMessage } from "@/lib/whatsapp/bot-engine";

describe("WhatsApp Bot State Machine", () => {
  it("routes Hi -> 1 -> Location -> Category -> Capital -> triggerAnalysis", () => {
    const r0 = processBotMessage("Hi", { step: "MENU" });
    expect(r0.nextState.step).toBe("MENU");

    const r1 = processBotMessage("1", r0.nextState);
    expect(r1.nextState.step).toBe("ANALYSIS_LOCATION");
    expect(r1.quickReplies).toContain("Dr. Ambedkar Inst. of Tech");

    const r2 = processBotMessage("Dr. Ambedkar Inst. of Tech", r1.nextState);
    expect(r2.nextState.step).toBe("ANALYSIS_CATEGORY");

    const r3 = processBotMessage("Tiffin Center", r2.nextState);
    expect(r3.nextState.step).toBe("ANALYSIS_CAPITAL");

    const r4 = processBotMessage("150000", r3.nextState);
    expect(r4.triggerAnalysis).toEqual({
      location: "Dr. Ambedkar Inst. of Tech",
      category: "Tiffin Center",
      capital: 150000,
    });
  });

  it("rejects negative signs and non-numeric capital inputs", () => {
    const rNeg = processBotMessage("-50000", {
      step: "ANALYSIS_CAPITAL",
      location: "Nagarbhavi",
      category: "Cafe",
    });
    expect(rNeg.triggerAnalysis).toBeUndefined();
    expect(rNeg.nextState.step).toBe("ANALYSIS_CAPITAL");

    const rAlpha = processBotMessage("abc", {
      step: "FINANCE_MARGIN",
      selectedFinanceOption: "1",
    });
    expect(rAlpha.nextState.step).toBe("FINANCE_MARGIN");
  });

  it("reprompts on invalid scheme selection and notifies tier auto-upgrade", () => {
    const rBad = processBotMessage("9", { step: "FINANCE_SCHEME" });
    expect(rBad.nextState.step).toBe("FINANCE_SCHEME");

    const rPickMicro = processBotMessage("1", { step: "FINANCE_SCHEME" });
    const rBigMargin = processBotMessage("50000", rPickMicro.nextState);
    expect(rBigMargin.text).toContain("Term Loan Scheme");
    expect(rBigMargin.text).toContain("auto-upgraded");
  });
});
