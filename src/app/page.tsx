"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  Calculator,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useApp } from "@/components/providers/AppContext";
import { t } from "@/lib/i18n/dictionaries";

interface RecentReport {
  id: string;
  title: string;
  locationLabel: string;
  totalScore: number;
  verdictTier: "STRONG" | "MODERATE" | "LOW";
  verdictLabel: string;
  radiusKm: number;
  osmCount: number;
  createdAt: string;
}

export default function HomePage() {
  const { user, locale } = useApp();
  const [recentReports, setRecentReports] = useState<RecentReport[]>([]);

  useEffect(() => {
    fetch("/api/reports")
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && Array.isArray(j.data?.reports)) {
          setRecentReports(j.data.reports.slice(0, 4));
        }
      })
      .catch(() => {});
  }, []);

  const badgeColors = {
    STRONG: "bg-emerald-100 text-emerald-800",
    MODERATE: "bg-amber-100 text-amber-800",
    LOW: "bg-red-100 text-red-800",
  };

  return (
    <div className="space-y-6">
      {/* Welcome Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <BrandLogo size={54} />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t(locale, "welcomeTitle")}
              {user ? `, ${user.name.split(" ")[0]}!` : "!"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              {t(locale, "welcomeSubtitle")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B8F5A]">
                <CheckCircle2 className="h-3 w-3" /> 8-Factor Weighted Feasibility Engine (100 Pts)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5]">
                <MapPin className="h-3 w-3" /> Live Nagarbhavi OSM + Geospatial Mapping
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                <Sparkles className="h-3 w-3" /> Gemini AI Insights & SWOT
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* WhatsApp LIVE 24/7 Banner matching reference video */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#064E3B] via-[#0B8F5A] to-[#10B981] p-6 text-white shadow-md sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <MessageCircle className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">{t(locale, "waBannerTitle")}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B]/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                LIVE 24/7
              </span>
            </div>
            <p className="mt-1 text-sm text-emerald-50/90">{t(locale, "waBannerSubtitle")}</p>
          </div>
        </div>
        <Link
          href="/whatsapp"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#065F46] shadow transition hover:bg-emerald-50"
        >
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
          {t(locale, "waBannerCta")}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* 3 Main Feature Action Cards */}
      <section className="grid gap-5 md:grid-cols-3">
        <Link
          href="/analyzer"
          className="group rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-[#101A1F]"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] transition group-hover:bg-[#4F46E5] group-hover:text-white">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            {t(locale, "navAnalyzer")}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t(locale, "cardAnalyzerDesc")}
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#4F46E5]">
            Analyze Nagarbhavi Pin <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </Link>

        <Link
          href="/report-business"
          className="group rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md dark:border-slate-800 dark:bg-[#101A1F]"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#F59E0B] transition group-hover:bg-[#F59E0B] group-hover:text-white">
            <Award className="h-6 w-6" />
          </div>
          <div className="mt-4 flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {t(locale, "navReportBusiness")}
            </h3>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              +20 Pts
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t(locale, "cardReportDesc")}
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-amber-600">
            Submit Unmapped Shop <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </Link>

        <Link
          href="/finance"
          className="group rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:border-slate-800 dark:bg-[#101A1F]"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#0B8F5A] transition group-hover:bg-[#0B8F5A] group-hover:text-white">
            <Calculator className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            {t(locale, "navFinance")}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t(locale, "cardFinanceDesc")}
          </p>
          <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0B8F5A]">
            Calculate Loan & EMI <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </Link>
      </section>

      {/* Recent Saved Analyses Strip */}
      <section className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[#0B8F5A]" />
            <h2 className="text-base font-bold">Recent Saved Feasibility Analyses</h2>
          </div>
          <Link href="/reports" className="text-xs font-semibold text-[#0B8F5A] hover:underline">
            View All Reports →
          </Link>
        </div>

        {recentReports.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No saved feasibility reports yet. Launch the{" "}
            <Link href="/analyzer" className="font-semibold text-[#4F46E5] hover:underline">
              Business Analyzer
            </Link>{" "}
            to run a live real-world OpenStreetMap scan around Nagarbhavi BDA Complex!
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentReports.map((r) => (
              <Link
                key={r.id}
                href={`/reports/${r.id}`}
                className="rounded-xl border border-[#E5EBE8] p-4 transition hover:border-emerald-300 hover:bg-emerald-50/20 dark:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeColors[r.verdictTier]}`}
                  >
                    {r.totalScore}/100
                  </span>
                  <span className="text-[11px] text-slate-400">{r.radiusKm} km</span>
                </div>
                <div className="mt-2 truncate text-sm font-bold text-slate-900 dark:text-white">
                  {r.title}
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-500">{r.locationLabel}</div>
                <div className="mt-2 text-[11px] text-slate-400">
                  {r.osmCount} OSM mapped · {new Date(r.createdAt).toLocaleDateString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
