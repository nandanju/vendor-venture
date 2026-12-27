"use client";

import React, { useMemo, useState } from "react";
import { Calculator, Download, Info, Landmark, MessageCircle, Repeat } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { calculateLoan, REFERENCE_SCHEMES_2026 } from "@/lib/finance/loan-engine";
import { formatInr } from "@/lib/geo/spatial";
import { t } from "@/lib/i18n/dictionaries";

const PRESETS = [
  { label: "₹50K", value: 50_000 },
  { label: "₹1.40 Lakh", value: 140_000 },
  { label: "₹5 Lakh", value: 500_000 },
  { label: "₹25 Lakh", value: 2_500_000 },
  { label: "₹50 Lakh", value: 5_000_000 },
];

export default function FinancePage() {
  const { locale } = useApp();
  const [activeTab, setActiveTab] = useState<"calculator" | "schemes">("calculator");
  const [mode, setMode] = useState<"FORWARD" | "REVERSE">("FORWARD");
  const [projectCost, setProjectCost] = useState(730_000);
  const [availableMargin, setAvailableMargin] = useState(73_000);
  const [marginPercent, setMarginPercent] = useState(10);
  const [scheduleFilter, setScheduleFilter] = useState<"ALL" | "MORATORIUM" | "FIRST12">("ALL");

  const calc = useMemo(
    () =>
      calculateLoan({
        mode,
        projectCost,
        availableCapital: availableMargin,
        marginPercent,
      }),
    [mode, projectCost, availableMargin, marginPercent]
  );

  const visibleSchedule = useMemo(() => {
    if (scheduleFilter === "MORATORIUM") {
      return calc.schedule.filter((r) => r.phase === "MORATORIUM");
    }
    if (scheduleFilter === "FIRST12") {
      return calc.schedule.slice(0, 12);
    }
    return calc.schedule;
  }, [calc.schedule, scheduleFilter]);

  const shareEmiWhatsApp = () => {
    const text = encodeURIComponent(
      `Vendor Venture Financial Plan\nScheme: ${calc.schemeName} (${calc.annualInterestRate}% p.a.)\nProject Cost: ${formatInr(calc.projectCost)}\nLoan Amount: ${formatInr(calc.loanAmount)}\nYour Contribution (${calc.marginPercent}%): ${formatInr(calc.beneficiaryContribution)}\nMoratorium (${calc.moratoriumMonths} mo): ${formatInr(calc.moratoriumMonthlyInterest)}/mo interest-only\nMonthly EMI (${calc.emiMonths} mo): ${formatInr(calc.monthlyEmi)}/mo\nTotal Deductions: ${formatInr(calc.totalMoneyDeducted)}`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const exportScheduleCsv = () => {
    const header = "Month,Phase,AmountPaid,Principal,Interest,TotalDeducted,RemainingBalance";
    const rows = calc.schedule.map(
      (r) =>
        `${r.month},${r.phaseLabel},${r.amountPaid},${r.principalComponent},${r.interestPaid},${r.totalDeductedSoFar},${r.remainingBalance}`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vendor-venture-amortization-${calc.schemeId.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Calculator className="h-6 w-6 text-[#0B8F5A]" />
            {t(locale, "financeTitle")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t(locale, "financeSubtitle")}
          </p>
        </div>

        <div className="flex gap-1 rounded-xl border border-[#E5EBE8] bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <button
            onClick={() => setActiveTab("calculator")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              activeTab === "calculator"
                ? "bg-[#0B8F5A] text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Loan & EMI Calculator
          </button>
          <button
            onClick={() => setActiveTab("schemes")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
              activeTab === "schemes"
                ? "bg-[#0B8F5A] text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            2026 Schemes Comparison
          </button>
        </div>
      </div>

      {activeTab === "schemes" ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>Indicative Guidelines Notice:</strong> Figures below reflect published 2026
            indicative central scheme structures (including the expanded PMMY/MUDRA{" "}
            <strong>Tarun Plus</strong> tier). Actual interest rates, margin requirements, and
            collateral terms vary by lending bank/institution.
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {REFERENCE_SCHEMES_2026.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-bold">
                      <Landmark className="h-4 w-4 text-[#0B8F5A]" />
                      {s.name}
                    </h3>
                    <div className="text-xs text-slate-500">{s.agency}</div>
                  </div>
                  {s.highlightBadge && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                      {s.highlightBadge}
                    </span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Loan Limit</div>
                    <div className="mt-0.5 font-bold">{s.loanLimit}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-900">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Tenure</div>
                    <div className="mt-0.5 font-bold">{s.tenureNote}</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  <strong>Subsidy / Margin:</strong> {s.subsidyOrMargin}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  <strong>Interest:</strong> {s.interestNote}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  <strong>Best For:</strong> {s.eligibility}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* Upper 2x2 Grid matching reference video */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Project Cost / Reverse Input Card */}
            <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {mode === "FORWARD"
                    ? "Total Project Cost (₹0 to ₹50 Lakhs)"
                    : "Reverse Calculator (Enter Available Margin)"}
                </span>
                <button
                  onClick={() => setMode((m) => (m === "FORWARD" ? "REVERSE" : "FORWARD"))}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-[#4F46E5] hover:bg-indigo-100"
                >
                  <Repeat className="h-3 w-3" />
                  Switch to {mode === "FORWARD" ? "Reverse Mode" : "Forward Mode"}
                </button>
              </div>

              <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatInr(mode === "FORWARD" ? projectCost : calc.projectCost)}
              </div>

              {mode === "FORWARD" ? (
                <>
                  <input
                    type="range"
                    min={0}
                    max={5_000_000}
                    step={10_000}
                    value={projectCost}
                    onChange={(e) => setProjectCost(Number(e.target.value))}
                    className="vv-slider mt-4 w-full"
                  />
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                    <span>₹0</span>
                    <span>₹1.40 Lakh (Micro Cap)</span>
                    <span>₹50,00,000 (50 Lakhs)</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Quick Presets:</span>
                    {PRESETS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => setProjectCost(p.value)}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          projectCost === p.value
                            ? "bg-[#0B8F5A] text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-emerald-50"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Exact Project Cost (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5_000_000}
                        value={projectCost}
                        onChange={(e) => setProjectCost(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm font-bold outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        Your Contribution / Margin (%)
                      </label>
                      <input
                        type="number"
                        min={5}
                        max={80}
                        value={marginPercent}
                        onChange={(e) => setMarginPercent(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm font-bold outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Available Own Capital / Margin (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={5_000_000}
                      value={availableMargin}
                      onChange={(e) => setAvailableMargin(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm font-bold outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Margin Percentage (%)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={marginPercent}
                      onChange={(e) => setMarginPercent(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm font-bold outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Dark Emerald Loan & Beneficiary Funding Card */}
            <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#0B8F5A] p-6 text-white shadow-lg lg:col-span-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                    Loan & Beneficiary Funding
                  </span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold">
                    {100 - calc.marginPercent}% Govt. Funded
                  </span>
                </div>

                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="text-emerald-100">Total Project Cost</span>
                    <span className="font-bold">{formatInr(calc.projectCost)}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-black/20 px-3.5 py-3">
                    <span className="font-semibold text-emerald-100">
                      Govt. Sanctioned Loan
                    </span>
                    <span className="text-xl font-extrabold text-lime-300">
                      {formatInr(calc.loanAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-emerald-100">
                      Your Contribution ({calc.marginPercent}%)
                    </span>
                    <span className="font-bold">{formatInr(calc.beneficiaryContribution)}</span>
                  </div>
                </div>
              </div>

              {calc.loanCapped && (
                <div className="mt-3 rounded-lg bg-amber-400/20 px-3 py-1.5 text-[11px] text-amber-100">
                  Note: Scheme maximum loan cap of {formatInr(calc.maxLoanCap)} applied.
                </div>
              )}
            </div>

            {/* Auto-Selected Scheme Card */}
            <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">{calc.schemeName}</h2>
                <span className="rounded-full bg-purple-100 px-3 py-0.5 text-[11px] font-bold text-purple-700">
                  Auto-Selected Rule
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {calc.schemeDescription}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Interest Rate</div>
                  <div className="mt-1 text-sm font-extrabold">{calc.annualInterestRate}% p.a.</div>
                  <div className="text-[10px] text-slate-500">Concessional</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Loan Tenure</div>
                  <div className="mt-1 text-sm font-extrabold">{calc.tenureYears} Years</div>
                  <div className="text-[10px] text-slate-500">{calc.tenureMonths} Months</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30">
                  <div className="text-[10px] font-bold uppercase text-amber-700">Moratorium</div>
                  <div className="mt-1 text-sm font-extrabold text-amber-900 dark:text-amber-200">
                    {calc.moratoriumMonths} Months
                  </div>
                  <div className="text-[10px] text-amber-700">Grace Period</div>
                </div>
              </div>
            </div>

            {/* Payment Stages Breakdown Card */}
            <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Stages Breakdown
                </span>
                <button
                  onClick={shareEmiWhatsApp}
                  className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-3 w-3" /> WhatsApp EMI
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Phase 1: Moratorium ({calc.moratoriumMonths} Months)
                    </span>
                    <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      Grace Period
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
                    <span>Monthly Interest-Only Payment (₹0 principal)</span>
                    <span className="text-sm font-extrabold">
                      {formatInr(calc.moratoriumMonthlyInterest)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      Phase 2: Monthly EMI ({calc.emiMonths} Months)
                    </span>
                    <span className="rounded-full bg-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      Principal + Interest
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                    <span>Monthly EMI Amount</span>
                    <span className="text-sm font-extrabold">{formatInr(calc.monthlyEmi)}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-emerald-700 dark:text-emerald-400">
                    <span>1st EMI Principal: {formatInr(calc.firstEmiPrincipal)}</span>
                    <span>1st EMI Interest: {formatInr(calc.firstEmiInterest)}</span>
                  </div>
                </div>

                <div className="space-y-1 pt-2 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Total Moratorium Interest</span>
                    <span className="font-bold">{formatInr(calc.totalMoratoriumInterest)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>Total EMI Interest</span>
                    <span className="font-bold">{formatInr(calc.totalEmiInterest)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold text-[#0B8F5A] dark:border-slate-800">
                    <span>Total Money Deductions Paid</span>
                    <span>{formatInr(calc.totalMoneyDeducted)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Monthly Deduction & Amortization Schedule */}
          <section className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">
                  Monthly Deduction & Amortization Schedule
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Final month adjusts rounding residue so Remaining Balance equals{" "}
                  <strong>₹0</strong>.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "ALL", label: `All (${calc.tenureMonths} Months)` },
                  { id: "MORATORIUM", label: `Moratorium (${calc.moratoriumMonths}M)` },
                  { id: "FIRST12", label: "First 12 Months" },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setScheduleFilter(f.id as typeof scheduleFilter)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      scheduleFilter === f.id
                        ? "bg-[#0B8F5A] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-emerald-50 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <button
                  onClick={exportScheduleCsv}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5EBE8] bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3 w-3" /> CSV
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50/70 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                During the <strong>{calc.moratoriumMonths}-month moratorium</strong> you pay only
                interest ({formatInr(calc.moratoriumMonthlyInterest)}/mo) while principal stays{" "}
                <strong>{formatInr(calc.loanAmount)}</strong>. Over the next{" "}
                <strong>{calc.emiMonths} EMI months</strong>, principal reduces smoothly to{" "}
                <strong>{formatInr(calc.finalRemainingBalance)}</strong>.
              </span>
            </div>

            <div className="mt-4 max-h-[460px] overflow-auto rounded-xl border border-[#E5EBE8] dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Month #</th>
                    <th className="px-3 py-2.5">Payment Stage</th>
                    <th className="px-3 py-2.5">Amount Paid</th>
                    <th className="px-3 py-2.5">Principal</th>
                    <th className="px-3 py-2.5">Interest Paid</th>
                    <th className="px-3 py-2.5">Total Deducted</th>
                    <th className="px-3 py-2.5">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono dark:divide-slate-800">
                  {visibleSchedule.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50 dark:hover:bg-slate-900">
                      <td className="px-3 py-2 font-bold">{row.month}</td>
                      <td className="px-3 py-2 font-sans">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            row.phase === "MORATORIUM"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {row.phaseLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-semibold">{formatInr(row.amountPaid)}</td>
                      <td className="px-3 py-2 text-emerald-700">
                        {formatInr(row.principalComponent)}
                      </td>
                      <td className="px-3 py-2 text-red-600">{formatInr(row.interestPaid)}</td>
                      <td className="px-3 py-2">{formatInr(row.totalDeductedSoFar)}</td>
                      <td className="px-3 py-2 font-bold">{formatInr(row.remainingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
