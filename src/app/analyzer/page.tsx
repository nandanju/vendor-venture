"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Database,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { DynamicMap } from "@/components/map/DynamicMap";
import { useApp } from "@/components/providers/AppContext";
import { BUSINESS_CATEGORIES } from "@/lib/config/categories";
import {
  DEFAULT_RADIUS_KM,
  NAGARBHAVI_CENTER,
  NAGARBHAVI_PRESETS,
  RADIUS_OPTIONS_KM,
} from "@/lib/config/nagarbhavi";
import { t } from "@/lib/i18n/dictionaries";
import type { AnchorRecord, RawPoiRecord } from "@/types";

const PROGRESS_STEPS = [
  "Fetching live OpenStreetMap Overpass POIs...",
  "Computing Nagarbhavi demand anchors & road graph...",
  "Running 6-stage deduplication pipeline...",
  "Scoring deterministic 8 factors (100 pts)...",
  "Generating Gemini AI concepts & SWOT analysis...",
];

interface GeoSuggestion {
  displayName: string;
  lat: number;
  lng: number;
  source: string;
}

export default function AnalyzerPage() {
  const router = useRouter();
  const { user, locale } = useApp();

  const [locationLabel, setLocationLabel] = useState<string>(NAGARBHAVI_CENTER.name);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  const [lat, setLat] = useState<number>(NAGARBHAVI_CENTER.lat);
  const [lng, setLng] = useState<number>(NAGARBHAVI_CENTER.lng);
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_RADIUS_KM);
  const [categoryId, setCategoryId] = useState<string>("tiffin-restaurant");
  const [customCategory, setCustomCategory] = useState("");
  const [availableCapital, setAvailableCapital] = useState<number>(250000);
  const [previewCompetitors, setPreviewCompetitors] = useState<RawPoiRecord[]>([]);
  const [previewAnchors, setPreviewAnchors] = useState<AnchorRecord[]>([]);

  useEffect(() => {
    if (user && typeof user.defaultCapital === "number" && user.defaultCapital > 0) {
      setAvailableCapital(user.defaultCapital);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    fetch(`/api/preview?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`)
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.ok) return;
        setPreviewCompetitors(j.data.competitors ?? []);
        setPreviewAnchors(j.data.anchors ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lat, lng, radiusKm]);

  const [showCompetitors, setShowCompetitors] = useState(true);
  const [showVerified, setShowVerified] = useState(true);
  const [showAnchors, setShowAnchors] = useState(true);

  const [analyzing, setAnalyzing] = useState(false);
  const [progressIdx, setProgressIdx] = useState(0);
  const [error, setError] = useState("");

  const handleGeocode = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setError("");
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (json?.ok && Array.isArray(json.data?.results)) {
        setSuggestions(json.data.results);
      }
    } catch {
      setError("Geocoding lookup failed — click directly on the map or pick a Nagarbhavi preset.");
    } finally {
      setSearching(false);
    }
  };

  const applyPreset = (p: (typeof NAGARBHAVI_PRESETS)[number]) => {
    setLocationLabel(p.label);
    setLat(p.lat);
    setLng(p.lng);
    setSuggestions([]);
  };

  const handleGenerate = async () => {
    setError("");
    if (categoryId === "custom" && customCategory.trim().length < 2) {
      setError("Please describe your custom business category.");
      return;
    }
    setAnalyzing(true);
    setProgressIdx(0);

    const interval = setInterval(() => {
      setProgressIdx((prev) => Math.min(PROGRESS_STEPS.length - 1, prev + 1));
    }, 1800);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationLabel,
          lat,
          lng,
          radiusKm,
          categoryId,
          customCategory: categoryId === "custom" ? customCategory.trim() : undefined,
          availableCapital: Number(availableCapital) || 0,
        }),
      });
      const json = await res.json();
      clearInterval(interval);

      if (!res.ok || !json.ok) {
        setError(json?.error?.message ?? "Failed to generate feasibility report.");
        setAnalyzing(false);
        return;
      }

      setProgressIdx(PROGRESS_STEPS.length);
      const targetUrl = `/reports/${json.data.reportId}`;
      router.push(targetUrl);
      // Fallback hard navigation if App Router transition stalls in dev/network
      setTimeout(() => {
        if (window.location.pathname !== targetUrl) {
          window.location.assign(targetUrl);
        }
      }, 3500);
    } catch {
      clearInterval(interval);
      setError("Network error while running live spatial analysis.");
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          <Sparkles className="h-6 w-6 text-[#4F46E5]" />
          {t(locale, "analyzerTitle")}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {t(locale, "analyzerSubtitle")}
        </p>
      </div>

      {/* Main 2-Column Layout matching reference video */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Setup Panel */}
        <div className="space-y-4 rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Search className="h-4 w-4 text-[#0B8F5A]" />
              Setup Location & Category
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#0B8F5A]">
              <Database className="h-3 w-3" /> Live OSM
            </span>
          </div>

          {/* Search Input */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Search Nagarbhavi / Bengaluru Location
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleGeocode()}
                placeholder="e.g. KLE College, Chandra Layout..."
                className="flex-1 rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={handleGeocode}
                disabled={searching}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B8F5A] text-white shadow transition hover:bg-[#087449]"
                aria-label="Search location"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </button>
            </div>
            {suggestions.length > 0 && (
              <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-[#E5EBE8] bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setLocationLabel(s.displayName.split(",").slice(0, 3).join(", "));
                      setLat(Number(s.lat.toFixed(5)));
                      setLng(Number(s.lng.toFixed(5)));
                      setSuggestions([]);
                    }}
                    className="block w-full border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-emerald-50 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <div className="font-semibold">{s.displayName}</div>
                    <div className="text-[10px] text-slate-400">
                      {s.lat.toFixed(5)}, {s.lng.toFixed(5)} · {s.source}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Nagarbhavi Quick Chips */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Nagarbhavi Presets (PIN 560072)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NAGARBHAVI_PRESETS.map((p) => {
                const active = Math.abs(lat - p.lat) < 0.0005 && Math.abs(lng - p.lng) < 0.0005;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "border-[#0B8F5A] bg-emerald-50 text-[#0B8F5A]"
                        : "border-[#E5EBE8] bg-slate-50 text-slate-600 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Radius Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>Catchment Analysis Radius</span>
              <span className="font-bold text-[#0B8F5A]">{radiusKm} km</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {RADIUS_OPTIONS_KM.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRadiusKm(r)}
                  className={`rounded-xl py-2 text-xs font-bold transition ${
                    radiusKm === r
                      ? "bg-[#0B8F5A] text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-emerald-50 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Select Business Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
            >
              {BUSINESS_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {categoryId === "custom" && (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. Organic Juice Bar, Tailoring Boutique, Xerox Shop..."
                className="mt-2 w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
              />
            )}
          </div>

          {/* Available Capital */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Available Startup Capital (₹)
            </label>
            <input
              type="number"
              min={0}
              max={50000000}
              value={availableCapital}
              onChange={(e) => setAvailableCapital(Number(e.target.value))}
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Used for Factor 4 (Financial Feasibility, 15 pts) against Nagarbhavi capex + 6-mo
              working capital.
            </p>
          </div>

          {/* Data Mode Notice */}
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-[11px] text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
            <strong>Data Pipeline:</strong> Live OpenStreetMap Overpass API + Bengaluru Ward
            Demographics + Verified Vendor Venture Community DB. (Optional Google Places
            enrichment auto-activates when <code>GOOGLE_MAPS_API_KEY</code> is set.)
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Indigo CTA Button */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={analyzing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#4338CA] disabled:opacity-70"
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {analyzing ? "Analyzing Real-World Data..." : t(locale, "generateReport")}
          </button>

          {/* Live Step-by-Step Progress Tracker */}
          {analyzing && (
            <div className="space-y-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3">
              {PROGRESS_STEPS.map((step, i) => (
                <div
                  key={step}
                  className={`flex items-center gap-2 text-xs ${
                    i < progressIdx
                      ? "font-medium text-emerald-700"
                      : i === progressIdx
                        ? "font-bold text-[#4F46E5]"
                        : "text-slate-400"
                  }`}
                >
                  {i < progressIdx ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  ) : i === progressIdx ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5]" />
                  ) : (
                    <span className="h-3.5 w-3.5 rounded-full border border-slate-300" />
                  )}
                  {step}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Interactive Map Panel */}
        <div className="overflow-hidden rounded-2xl border border-[#E5EBE8] bg-white shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EBE8] px-4 py-3 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <MapPin className="h-4 w-4 text-rose-500" />
              Pin Exact Business Spot on Map
            </div>
            <div className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </div>
          </div>

          {/* Layer toggles */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E5EBE8] bg-slate-50/70 px-4 py-2 text-[11px] font-semibold dark:border-slate-800 dark:bg-slate-900/50">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showCompetitors}
                onChange={(e) => setShowCompetitors(e.target.checked)}
              />
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Competitors
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showVerified}
                onChange={(e) => setShowVerified(e.target.checked)}
              />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Verified Community
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={showAnchors}
                onChange={(e) => setShowAnchors(e.target.checked)}
              />
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Colleges/Transit/Anchors
            </label>
          </div>

          <DynamicMap
            centerLat={lat}
            centerLng={lng}
            radiusKm={radiusKm}
            competitors={previewCompetitors}
            anchors={previewAnchors}
            onPinChange={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
              setLocationLabel(`Custom Pin (${newLat.toFixed(4)}, ${newLng.toFixed(4)})`);
            }}
            showCompetitors={showCompetitors}
            showVerified={showVerified}
            showAnchors={showAnchors}
            heightClass="h-[510px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EBE8] px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800">
            <span>Click anywhere on map or drag the blue pin to adjust coordinates</span>
            <span className="font-semibold text-[#0B8F5A]">
              Coverage: Live OSM Overpass + Ward Demographics
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
