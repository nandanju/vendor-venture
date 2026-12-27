"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, GitCompare, Search, Trash2, FileText } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { BUSINESS_CATEGORIES } from "@/lib/config/categories";
import { t } from "@/lib/i18n/dictionaries";

interface ReportSummary {
  id: string;
  title: string;
  locationLabel: string;
  lat: number;
  lng: number;
  radiusKm: number;
  categoryId: string;
  categoryLabel: string;
  totalScore: number;
  verdictTier: "STRONG" | "MODERATE" | "LOW";
  verdictLabel: string;
  estimatedPopulation: number;
  populationDataStatus: string;
  osmCount: number;
  googleCount: number;
  verifiedCommunityCount: number;
  nearestCompetitorName: string | null;
  nearestCompetitorDistKm: number | null;
  createdAt: string;
}

export default function MyReportsPage() {
  const { locale } = useApp();
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const loadReports = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/reports?category=${encodeURIComponent(catFilter)}&q=${encodeURIComponent(search)}`
      );
      const json = await res.json();
      if (json?.ok) setReports(json.data.reports ?? []);
      else setErrorMsg(json?.error?.message ?? "Failed to load reports.");
    } catch {
      setErrorMsg("Network error loading saved reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter]);

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    const id = deleteTargetId;
    setDeleteTargetId(null);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/reports/${id}`, { method: "DELETE" });
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== id));
        setCompareIds((prev) => prev.filter((cid) => cid !== id));
      } else {
        const j = await res.json().catch(() => ({}));
        setErrorMsg(j?.error?.message ?? "Unable to delete report. Please sign in as owner.");
      }
    } catch {
      setErrorMsg("Network error while deleting report.");
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const compared = compareIds
    .map((id) => reports.find((r) => r.id === id))
    .filter((r): r is ReportSummary => Boolean(r));

  const tierStyle = {
    STRONG: "bg-emerald-100 text-emerald-800",
    MODERATE: "bg-amber-100 text-amber-800",
    LOW: "bg-red-100 text-red-800",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <FileText className="h-6 w-6 text-[#0B8F5A]" />
            {t(locale, "myReportsTitle")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Reopen snapshots, filter by category, or select any two Nagarbhavi pins to compare
            side-by-side.
          </p>
        </div>
        <Link
          href="/analyzer"
          className="rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-bold text-white shadow hover:bg-[#4338CA]"
        >
          + New Feasibility Scan
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E5EBE8] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadReports()}
            placeholder="Search location or business title..."
            className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-[#E5EBE8] bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Categories</option>
          {BUSINESS_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.shortLabel}
            </option>
          ))}
        </select>
        <button
          onClick={loadReports}
          className="rounded-xl bg-[#0B8F5A] px-4 py-2 text-xs font-bold text-white"
        >
          Apply
        </button>
      </div>

      {/* Side-by-side Pin Comparison */}
      {compared.length === 2 && (
        <section className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 p-5 dark:border-indigo-800 dark:bg-indigo-950/20">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#4F46E5]">
              <GitCompare className="h-4 w-4" /> Side-by-Side Pin Comparison
            </h2>
            <button
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Clear comparison
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {compared.map((r) => (
              <div key={r.id} className="rounded-xl bg-white p-4 shadow-sm dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <div className="font-bold">{r.title}</div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tierStyle[r.verdictTier]}`}>
                    {r.totalScore}/100
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{r.locationLabel}</div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-[10px] text-slate-400">Radius</div>
                    <div className="font-bold">{r.radiusKm} km</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-[10px] text-slate-400">Population</div>
                    <div className="font-bold">{r.estimatedPopulation.toLocaleString("en-IN")}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-[10px] text-slate-400">OSM / Verified</div>
                    <div className="font-bold">
                      {r.osmCount} / {r.verifiedCommunityCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                    <div className="text-[10px] text-slate-400">Nearest Competitor</div>
                    <div className="truncate font-bold">
                      {r.nearestCompetitorDistKm !== null
                        ? `${r.nearestCompetitorDistKm.toFixed(2)} km`
                        : "None"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200" role="alert">
          {errorMsg}
        </div>
      )}

      {/* Report List */}
      {loading ? (
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#101A1F] dark:text-slate-300">
          Loading saved reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#101A1F] dark:text-slate-300">
          No feasibility reports match your filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => {
            const selected = compareIds.includes(r.id);
            return (
              <div
                key={r.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition dark:bg-[#101A1F] ${
                  selected ? "border-[#4F46E5] ring-2 ring-indigo-100" : "border-[#E5EBE8] dark:border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tierStyle[r.verdictTier]}`}>
                    {r.totalScore} / 100 · {r.verdictTier}
                  </span>
                  <button
                    onClick={() => toggleCompare(r.id)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                      selected
                        ? "bg-[#4F46E5] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-[#4F46E5]"
                    }`}
                  >
                    {selected ? "Selected" : "Compare"}
                  </button>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  {r.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{r.locationLabel}</p>

                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                    {r.radiusKm} km
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                    Pop: {r.estimatedPopulation.toLocaleString("en-IN")}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                    OSM: {r.osmCount}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Link
                    href={`/reports/${r.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0B8F5A] hover:underline"
                  >
                    Open Full Report <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    onClick={() => setDeleteTargetId(r.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                    aria-label="Delete report"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Delete Confirmation Dialog */}
      {deleteTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-base font-extrabold">Delete Saved Report?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This action permanently removes the feasibility snapshot from your history.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTargetId(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                Delete Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
