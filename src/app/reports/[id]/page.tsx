"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Filter,
  MapPin,
  MessageCircle,
  Printer,
  Search,
  Sparkles,
  Store,
} from "lucide-react";
import { formatInr } from "@/lib/geo/spatial";
import { DynamicMap } from "@/components/map/DynamicMap";
import type { FeasibilitySnapshot } from "@/types";

export default function FeasibilityReportPage() {
  const params = useParams<{ id: string }>();
  const [snapshot, setSnapshot] = useState<FeasibilitySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeRadius, setActiveRadius] = useState<number>(2);
  const [showPipelineDetails, setShowPipelineDetails] = useState(false);
  const [showCompetitors, setShowCompetitors] = useState(true);
  const [compSearch, setCompSearch] = useState("");

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/reports/${params.id}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && j.data?.report?.snapshot) {
          const snap = j.data.report.snapshot as FeasibilitySnapshot;
          setSnapshot(snap);
          setActiveRadius(snap.radiusKm);
        } else {
          setError(j?.error?.message ?? "Report not found.");
        }
      })
      .catch(() => setError("Failed to load report."))
      .finally(() => setLoading(false));
  }, [params?.id]);

  const filteredCompetitors = useMemo(() => {
    if (!snapshot) return [];
    const q = compSearch.trim().toLowerCase();
    if (!q) return snapshot.pipeline.competitors;
    return snapshot.pipeline.competitors.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.categoryTag.toLowerCase().includes(q) ||
        c.sources.some((s) => s.toLowerCase().includes(q))
    );
  }, [snapshot, compSearch]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E5EBE8] bg-white p-12 text-center text-sm text-slate-500">
        Loading feasibility report snapshot...
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <div className="text-sm font-bold text-red-700">{error || "Report unavailable."}</div>
        <Link href="/analyzer" className="mt-3 inline-block text-xs font-bold text-[#4F46E5] underline">
          Return to Business Analyzer
        </Link>
      </div>
    );
  }

  const heroGradient =
    snapshot.scoring.verdictTier === "STRONG"
      ? "from-[#065F46] via-[#0B8F5A] to-[#10B981]"
      : snapshot.scoring.verdictTier === "MODERATE"
        ? "from-[#C2410C] via-[#EA580C] to-[#F59E0B]"
        : "from-[#991B1B] via-[#DC2626] to-[#F97316]";

  const radiusRow =
    snapshot.radiusComparison.find((r) => r.radiusKm === activeRadius) ??
    snapshot.radiusComparison[0];

  const shareWhatsApp = () => {
    const text = encodeURIComponent(
      `Vendor Venture Report — ${snapshot.categoryLabel}\n📍 ${snapshot.locationLabel} (${snapshot.radiusKm} km)\n🎯 Score: ${snapshot.scoring.totalScore}/100 (${snapshot.scoring.verdictLabel})\n👥 Est. Population: ${snapshot.demographics.estimatedPopulation.toLocaleString("en-IN")}\n⚔️ Unique Competitors: ${snapshot.pipeline.finalUniqueCompetitors}\nNearest: ${snapshot.pipeline.nearestCompetitor?.name ?? "None"}`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/analyzer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5EBE8] bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Analyzer
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={shareWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-bold text-white hover:bg-[#15803D]"
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Report
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B8F5A] px-3 py-2 text-xs font-bold text-white hover:bg-[#087449]"
          >
            <Printer className="h-3.5 w-3.5" /> Download Report (PDF)
          </button>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5EBE8] bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            View All My Reports
          </Link>
        </div>
      </div>

      {/* Hero Score Banner */}
      <section
        className={`print-break-inside-avoid flex flex-col justify-between gap-5 rounded-3xl bg-gradient-to-r ${heroGradient} p-7 text-white shadow-lg sm:flex-row sm:items-center`}
      >
        <div>
          <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest backdrop-blur">
            Vendor Venture Feasibility Report
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {snapshot.categoryLabel} Feasibility Study
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/90">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {snapshot.locationLabel}
            </span>
            <span className="font-mono">
              ({snapshot.lat.toFixed(5)}, {snapshot.lng.toFixed(5)}) · {snapshot.radiusKm} km radius
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {snapshot.sourcesUsed.map((s) => (
              <span
                key={s}
                className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-semibold"
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center rounded-2xl bg-white/15 px-7 py-5 text-center backdrop-blur">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            Feasibility Score
          </div>
          <div className="mt-1 text-4xl font-extrabold">
            {snapshot.scoring.totalScore}{" "}
            <span className="text-lg font-semibold text-white/80">/ {snapshot.scoring.maxTotal}</span>
          </div>
          <span className="mt-2 rounded-full bg-yellow-300 px-3 py-0.5 text-xs font-extrabold text-slate-900">
            {snapshot.scoring.verdictLabel}
          </span>
        </div>
      </section>

      {/* Status & Warnings Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5EBE8] bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-[#101A1F]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">Data Mode:</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {snapshot.osmModeLabel}
          </span>
          {snapshot.cachedOverpass && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
              24h Overpass Cache
            </span>
          )}
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
          CONFIDENCE: {snapshot.scoring.confidence}
        </span>
      </div>

      {/* Embedded Spatial Map Snapshot */}
      <section className="no-print overflow-hidden rounded-2xl border border-[#E5EBE8] bg-white shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EBE8] px-4 py-2.5 text-xs dark:border-slate-800">
          <span className="font-bold">Mapped Competitors & Demand Anchors ({snapshot.radiusKm} km)</span>
          <span className="text-slate-500">
            🔴 Competitors ({snapshot.pipeline.osmCount + snapshot.pipeline.googleCount}) · 🟢 Verified ({snapshot.pipeline.verifiedCommunityCount}) · 🟣 Anchors ({snapshot.anchors.length})
          </span>
        </div>
        <DynamicMap
          centerLat={snapshot.lat}
          centerLng={snapshot.lng}
          radiusKm={snapshot.radiusKm}
          competitors={snapshot.pipeline.competitors}
          anchors={snapshot.anchors}
          heightClass="h-[340px]"
        />
      </section>

      {snapshot.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4" /> Data Collection Notices
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {snapshot.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 8-Factor Feasibility Breakdown */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">
            8-Factor Feasibility Breakdown (Total 100)
          </h2>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#0B8F5A]">
            Deterministic Model (Max {snapshot.scoring.maxTotal})
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {snapshot.scoring.factors.map((f, idx) => {
            const pct = Math.round((f.score / f.maxScore) * 100);
            const barColor =
              pct >= 70 ? "bg-[#0B8F5A]" : pct >= 45 ? "bg-[#4F46E5]" : "bg-[#F59E0B]";
            const statusStyle =
              f.dataStatus === "DIRECT DATA"
                ? "bg-emerald-50 text-emerald-700"
                : f.dataStatus === "PROXY ESTIMATE"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-indigo-50 text-indigo-700";
            return (
              <div
                key={f.id}
                className="print-break-inside-avoid rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {f.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${statusStyle}`}>
                        {f.dataStatus}
                      </span>
                      <span className="text-[11px] text-slate-500">{f.sourceLabel}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {f.score}
                      <span className="text-xs font-semibold text-slate-400"> / {f.maxScore}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {f.explanation}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Nearest Competitor & Dynamic Radius Density Card */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Store className="h-4 w-4 text-rose-500" />
            Nearest Competitor Strategic Advantage
          </h3>
          <div className="mt-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="text-base font-bold">
                {snapshot.aiInsights.nearestCompetitorPlaybook.competitorName}
              </div>
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                {snapshot.aiInsights.nearestCompetitorPlaybook.distanceLabel}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              <strong>Pricing Advice:</strong>{" "}
              {snapshot.aiInsights.nearestCompetitorPlaybook.pricingAdvice}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              <strong>Footfall Hook:</strong>{" "}
              {snapshot.aiInsights.nearestCompetitorPlaybook.footfallHook}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
              {snapshot.aiInsights.nearestCompetitorPlaybook.differentiationTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Radius Density Comparison</h3>
            <div className="flex gap-1">
              {snapshot.radiusComparison.map((r) => (
                <button
                  key={r.radiusKm}
                  onClick={() => setActiveRadius(r.radiusKm)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    activeRadius === r.radiusKm
                      ? "bg-[#0B8F5A] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-emerald-50 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {r.radiusKm} km
                </button>
              ))}
            </div>
          </div>

          {radiusRow && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                <div className="text-[10px] font-bold uppercase text-slate-400">Unique</div>
                <div className="mt-1 text-xl font-extrabold">{radiusRow.uniqueCompetitors}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                <div className="text-[10px] font-bold uppercase text-slate-400">OSM Mapped</div>
                <div className="mt-1 text-xl font-extrabold">{radiusRow.osmMapped}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                <div className="text-[10px] font-bold uppercase text-slate-400">Google Enriched</div>
                <div className="mt-1 text-xl font-extrabold">{radiusRow.googleEnriched}</div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/30">
                <div className="text-[10px] font-bold uppercase text-emerald-700">Verified Comm.</div>
                <div className="mt-1 text-xl font-extrabold text-emerald-800 dark:text-emerald-300">
                  {radiusRow.verifiedCommunity}
                </div>
              </div>
              <div className="col-span-2 rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/30">
                <div className="text-[10px] font-bold uppercase text-indigo-700">
                  Est. Reachable Population ({snapshot.demographics.dataStatus})
                </div>
                <div className="mt-1 text-xl font-extrabold text-indigo-900 dark:text-indigo-200">
                  {radiusRow.estimatedReachablePopulation.toLocaleString("en-IN")}
                </div>
              </div>
            </div>
          )}
          <p className="mt-3 text-[11px] text-slate-500">{snapshot.demographics.note}</p>
        </div>
      </section>

      {/* 6-Stage Multi-Stage Competitor Filtering Pipeline */}
      <section className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Filter className="h-4 w-4 text-[#0B8F5A]" />
              Multi-Stage Competitor Filtering Pipeline
            </h2>
            <p className="text-xs text-slate-500">
              Transparent source normalization, category relevance matching, radius filtering, and
              cross-source deduplication (≤ 35 m & Jaro-Winkler ≥ 0.78).
            </p>
          </div>
          <button
            onClick={() => setShowPipelineDetails((v) => !v)}
            className="text-xs font-bold text-[#0B8F5A] hover:underline"
          >
            {showPipelineDetails ? "Hide Details" : "View Pipeline Details"}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "RAW RECORDS", value: snapshot.pipeline.rawRecords, cls: "bg-slate-50 dark:bg-slate-900" },
            { label: "VALID RECORDS", value: snapshot.pipeline.validRecords, cls: "bg-slate-50 dark:bg-slate-900" },
            { label: "CATEGORY MATCH", value: snapshot.pipeline.categoryMatch, cls: "bg-slate-50 dark:bg-slate-900" },
            { label: "WITHIN RADIUS", value: snapshot.pipeline.withinRadius, cls: "bg-slate-50 dark:bg-slate-900" },
            {
              label: "DUPS REMOVED",
              value: snapshot.pipeline.duplicatesRemoved,
              cls: "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-200",
            },
            {
              label: "FINAL UNIQUE",
              value: snapshot.pipeline.finalUniqueCompetitors,
              cls: "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200",
            },
          ].map((box) => (
            <div
              key={box.label}
              className={`rounded-xl border border-[#E5EBE8] p-3 text-center dark:border-slate-700 ${box.cls}`}
            >
              <div className="text-[10px] font-bold tracking-wider opacity-75">{box.label}</div>
              <div className="mt-1 text-2xl font-extrabold">{box.value}</div>
            </div>
          ))}
        </div>

        {showPipelineDetails && snapshot.pipeline.dedupPairsSample.length > 0 && (
          <div className="mt-4 rounded-xl bg-amber-50/70 p-3 text-xs">
            <div className="font-bold text-amber-900">Sample Deduplicated Merges:</div>
            <ul className="mt-1 space-y-1 text-amber-800">
              {snapshot.pipeline.dedupPairsSample.map((p, i) => (
                <li key={i}>
                  Kept <strong>{p.keptName}</strong> ← merged <em>{p.droppedName}</em> (
                  {p.distanceMeters} m, similarity {p.similarity}, {p.reason})
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Expandable Competitor Table */}
        <button
          onClick={() => setShowCompetitors((v) => !v)}
          className="mt-4 flex w-full items-center justify-between rounded-xl border border-[#E5EBE8] bg-slate-50 px-4 py-2.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
        >
          <span>Inspect {snapshot.pipeline.finalUniqueCompetitors} Discovered Competitor Businesses</span>
          {showCompetitors ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showCompetitors && (
          <div className="mt-3 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={compSearch}
                onChange={(e) => setCompSearch(e.target.value)}
                placeholder="Search competitor name, category, or source..."
                className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="max-h-96 overflow-auto rounded-xl border border-[#E5EBE8] dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2.5">Business Name</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Distance</th>
                    <th className="px-3 py-2.5">Sources</th>
                    <th className="px-3 py-2.5">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCompetitors.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                        No matching competitors found in this radius.
                      </td>
                    </tr>
                  ) : (
                    filteredCompetitors.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900">
                        <td className="px-3 py-2.5 font-semibold">
                          {c.name}
                          {c.rating && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              ★ {c.rating}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 capitalize text-slate-500 dark:text-slate-400">
                          {c.categoryTag.replaceAll("_", " ")}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {(c.distanceKm ?? 0).toFixed(2)} km
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {c.sources.map((s) => (
                              <span
                                key={s}
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  s === "VERIFIED COMMUNITY"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : s === "GOOGLE PLACES"
                                      ? "bg-blue-100 text-blue-800"
                                      : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {c.mapUrl && (
                            <a
                              href={c.mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#0B8F5A] hover:underline"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Top 3 Recommended Business Concepts */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Sparkles className="h-5 w-5 text-[#4F46E5]" />
            Top 3 Recommended Business Concepts for this Location
          </h2>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-[#4F46E5]">
            {snapshot.aiInsights.provider === "gemini"
              ? `Gemini (${snapshot.aiInsights.model})`
              : "Deterministic Fallback"}
          </span>
        </div>

        {snapshot.aiInsights.disclaimer && (
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2 text-xs text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200">
            {snapshot.aiInsights.disclaimer}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {snapshot.aiInsights.topConcepts.map((concept) => (
            <div
              key={concept.rank}
              className="print-break-inside-avoid rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
            >
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-[#0B8F5A]">
                #{concept.rank}
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                {concept.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {concept.rationale}
              </p>
              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-800">
                  Est. Monthly Profit: {concept.estimatedMonthlyProfitInr}
                </div>
                <div className="text-slate-500">
                  Suggested Capital: <strong>{formatInr(concept.suggestedInitialCapitalInr)}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6-Card Gemini AI SWOT & Risk Analysis */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">6-Card SWOT & Risk Analysis</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              title: "Strengths (Key Advantages)",
              items: snapshot.aiInsights.swot.strengths,
              cls: "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100",
            },
            {
              title: "Weaknesses (Operational Challenges)",
              items: snapshot.aiInsights.swot.weaknesses,
              cls: "border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-100",
            },
            {
              title: "Opportunities (Growth Pathways)",
              items: snapshot.aiInsights.swot.opportunities,
              cls: "border-blue-200 bg-blue-50/70 text-blue-950 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-100",
            },
            {
              title: "Threats (External Risks)",
              items: snapshot.aiInsights.swot.threats,
              cls: "border-amber-200 bg-amber-50/70 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100",
            },
            {
              title: "Market Risks & Urban Threats",
              items: snapshot.aiInsights.swot.marketRisksAndUrbanThreats,
              cls: "border-[#E5EBE8] bg-white text-slate-800 dark:border-slate-800 dark:bg-[#101A1F] dark:text-slate-200",
            },
            {
              title: "Seasonal Demand & Fluctuations",
              items: snapshot.aiInsights.swot.seasonalDemandAndFluctuations,
              cls: "border-[#E5EBE8] bg-white text-slate-800 dark:border-slate-800 dark:bg-[#101A1F] dark:text-slate-200",
            },
          ].map((card) => (
            <div
              key={card.title}
              className={`print-break-inside-avoid rounded-2xl border p-5 ${card.cls}`}
            >
              <h3 className="text-sm font-extrabold">{card.title}</h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-relaxed">
                {card.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
