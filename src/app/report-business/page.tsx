"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Loader2, MapPinPlus, Upload, Video } from "lucide-react";
import { DynamicMap } from "@/components/map/DynamicMap";
import { VideoVerificationModal } from "@/components/admin/VideoVerificationModal";
import { useApp } from "@/components/providers/AppContext";
import { COMMUNITY_REPORT_CATEGORIES } from "@/lib/config/categories";
import { NAGARBHAVI_CENTER } from "@/lib/config/nagarbhavi";
import { t } from "@/lib/i18n/dictionaries";

interface CommunityBiz {
  id: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  address: string;
  landmark?: string | null;
  lat: number;
  lng: number;
  photoUrl?: string | null;
  status: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";
  adminNote?: string | null;
  meetingRoomId?: string | null;
  submittedBy?: { id: string; name: string };
  createdAt: string;
}

export default function ReportBusinessPage() {
  const { user, locale, openAuthModal } = useApp();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(COMMUNITY_REPORT_CATEGORIES[0].id);
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lat, setLat] = useState<number>(NAGARBHAVI_CENTER.lat);
  const [lng, setLng] = useState<number>(NAGARBHAVI_CENTER.lng);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [businesses, setBusinesses] = useState<CommunityBiz[]>([]);
  const [activeCallBiz, setActiveCallBiz] = useState<CommunityBiz | null>(null);

  const loadBusinesses = async () => {
    try {
      const res = await fetch("/api/businesses");
      const json = await res.json();
      if (json?.ok) setBusinesses(json.data.businesses ?? []);
    } catch {
      setFeedback({ type: "err", msg: "Could not load community verifications." });
    }
  };

  useEffect(() => {
    loadBusinesses();
  }, []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      openAuthModal("login");
      return;
    }
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (json?.ok && json.data?.url) {
        setPhotoUrl(json.data.url);
        setFeedback({ type: "ok", msg: "Shop photo uploaded successfully!" });
      } else {
        setFeedback({ type: "err", msg: json?.error?.message ?? "Photo upload failed." });
      }
    } catch {
      setFeedback({ type: "err", msg: "Network error uploading shop photo." });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal("login");
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const cat = COMMUNITY_REPORT_CATEGORIES.find((c) => c.id === categoryId)!;
      const res = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          categoryId,
          categoryLabel: cat.label,
          address,
          landmark,
          lat,
          lng,
          photoUrl: photoUrl || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({ type: "err", msg: json?.error?.message ?? "Submission failed." });
        return;
      }
      setFeedback({
        type: "ok",
        msg: "Submitted to Audit Queue! Once Admin approves via Video Verification, +20 Loyalty Points will be added to your account.",
      });
      setName("");
      setAddress("");
      setLandmark("");
      setPhotoUrl("");
      await loadBusinesses();
    } catch {
      setFeedback({ type: "err", msg: "Network error submitting shop. Please retry." });
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = {
    PENDING: "bg-amber-100 text-amber-800",
    UNDER_REVIEW: "bg-blue-100 text-blue-800",
    VERIFIED: "bg-emerald-100 text-emerald-800",
    REJECTED: "bg-red-100 text-red-800",
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
          <Award className="h-3.5 w-3.5" /> Audit & Video Verification Required for +20 Points
        </span>
        <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold">
          <MapPinPlus className="h-6 w-6 text-[#0B8F5A]" />
          {t(locale, "reportBizTitle")}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Help map Nagarbhavi micro-businesses missing from Google Maps & OSM. Verified shops join
          the live feasibility dataset immediately.
        </p>
      </div>

      {/* 2-Column Form + Pin Map */}
      <div className="grid gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-5"
        >
          <h2 className="text-sm font-bold">Shop Submission Form</h2>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Shop / Business Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Laxmi Kirana & General Store"
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Business Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm outline-none dark:border-slate-700 dark:bg-slate-900"
            >
              {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Address / Street Details *
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 9th Main, Nagarbhavi 2nd Stage, 560072"
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Nearby Landmark Description
            </label>
            <input
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="e.g. Opposite Mahatma Gandhi BDA Park gate"
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#0B8F5A] dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Shop Photo (Upload or Image URL)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://... or upload →"
                className="flex-1 rounded-xl border border-[#E5EBE8] bg-slate-50 px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
              />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-emerald-50">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-mono font-bold text-[#065F46]">
            Coordinates: {lat.toFixed(5)}, {lng.toFixed(5)}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs ${
                feedback.type === "ok"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.msg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#065F46] py-3 text-sm font-bold text-white shadow transition hover:bg-[#064E3B] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting to Audit Queue...
              </>
            ) : (
              <>
                <Video className="h-4 w-4" />
                Request Video Verification
              </>
            )}
          </button>
          {!user && (
            <p className="text-center text-[11px] text-amber-700">
              Sign in required to submit & receive +20 Loyalty Points.
            </p>
          )}
        </form>

        {/* Right Pin Map */}
        <div className="overflow-hidden rounded-2xl border border-[#E5EBE8] bg-white shadow-sm dark:border-slate-800 dark:bg-[#101A1F] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5EBE8] bg-amber-50/70 px-4 py-2.5 text-xs font-semibold text-amber-900 dark:border-slate-800 dark:bg-amber-950/30 dark:text-amber-200">
            <span>Click anywhere on the map or drag the pin marker to set coordinates</span>
          </div>
          <DynamicMap
            centerLat={lat}
            centerLng={lng}
            onPinChange={(a, b) => {
              setLat(a);
              setLng(b);
            }}
            heightClass="h-[510px]"
          />
        </div>
      </div>

      {/* Community Verifications Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">
          Community Verifications ({businesses.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {businesses.map((b) => (
            <div
              key={b.id}
              className="overflow-hidden rounded-2xl border border-[#E5EBE8] bg-white shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
            >
              <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-emerald-50 to-slate-100 dark:from-slate-800 dark:to-slate-900">
                {b.photoUrl ? (
                  <img
                    src={b.photoUrl}
                    alt={b.name}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <MapPinPlus className="h-9 w-9 text-emerald-300 dark:text-emerald-700" />
                )}
                <span
                  className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    statusBadge[b.status]
                  }`}
                >
                  {b.status === "UNDER_REVIEW" ? "Under Review" : b.status}
                </span>
              </div>
              <div className="p-4">
                <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                  {b.categoryLabel}
                </span>
                <h3 className="mt-2 truncate text-sm font-bold">{b.name}</h3>
                <p className="mt-0.5 truncate text-xs text-slate-500">{b.address}</p>

                {b.status === "UNDER_REVIEW" &&
                  user &&
                  (user.role === "ADMIN" || user.id === b.submittedBy?.id) && (
                    <button
                      onClick={() => setActiveCallBiz(b)}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Video className="h-3.5 w-3.5" /> Join Video Verification
                    </button>
                  )}
                {b.status === "VERIFIED" && (
                  <div className="mt-3 flex items-center gap-1 text-xs font-bold text-[#0B8F5A]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Live in Scoring Engine (+20 Pts)
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <VideoVerificationModal
        open={Boolean(activeCallBiz)}
        onClose={() => setActiveCallBiz(null)}
        role="USER"
        business={activeCallBiz}
      />
    </div>
  );
}
