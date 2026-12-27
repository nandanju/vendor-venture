"use client";

import React, { useEffect, useState } from "react";
import { Award, Save, User as UserIcon } from "lucide-react";
import { useApp } from "@/components/providers/AppContext";
import { LOCALES, type SupportedLocale } from "@/lib/i18n/dictionaries";

interface LedgerEntry {
  id: string;
  delta: number;
  reason: string;
  createdAt: string;
}

export default function ProfilePage() {
  const { user, openAuthModal, refreshUser, setLocale } = useApp();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [name, setName] = useState("");
  const [lang, setLang] = useState<SupportedLocale>("en");
  const [defaultCapital, setDefaultCapital] = useState(250000);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setLang(user.preferredLanguage as SupportedLocale);
    setDefaultCapital(user.defaultCapital);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) setLedger(j.data.ledger ?? []);
      })
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#E5EBE8] bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
        <UserIcon className="mx-auto h-10 w-10 text-slate-300" />
        <h1 className="mt-3 text-xl font-extrabold">Sign in to view your Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Track your +20 Pt shop verification rewards, preferred language, and default startup
          capital.
        </p>
        <button
          onClick={() => openAuthModal("login")}
          className="mt-5 rounded-full bg-[#0B8F5A] px-6 py-2.5 text-sm font-bold text-white"
        >
          Sign In / Register
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          preferredLanguage: lang,
          defaultCapital: Math.max(0, Math.min(5_000_000, Number(defaultCapital) || 0)),
        }),
      });
      if (res.ok) {
        setLocale(lang);
        await refreshUser();
        setSavedMsg("Profile preferences saved!");
      } else {
        const j = await res.json().catch(() => ({}));
        setErrorMsg(j?.error?.message ?? "Failed to save profile preferences.");
      }
    } catch {
      setErrorMsg("Network error saving preferences.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0B8F5A] text-lg font-extrabold text-white">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-lg font-extrabold">{user.name}</h1>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Preferred Language
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLocale)}
                className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label}) {!l.ready ? "— Soon" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Default Available Capital (₹)
              </label>
              <input
                type="number"
                min={0}
                max={5000000}
                value={defaultCapital}
                onChange={(e) => setDefaultCapital(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 px-3.5 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            {errorMsg && <div className="text-xs font-semibold text-red-600" role="alert">{errorMsg}</div>}
            {savedMsg && <div className="text-xs font-semibold text-[#0B8F5A]">{savedMsg}</div>}
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B8F5A] py-2.5 text-sm font-bold text-white hover:bg-[#087449]"
            >
              <Save className="h-4 w-4" /> Save Preferences
            </button>
          </form>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 p-6 dark:border-amber-800 dark:from-amber-950/40 dark:to-yellow-950/20">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-amber-800 dark:text-amber-300">
            <Award className="h-4 w-4" /> Total Loyalty Balance
          </div>
          <div className="mt-1 text-3xl font-extrabold text-amber-950 dark:text-amber-100">
            {user.loyaltyPoints} Points
          </div>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            Earn +20 points every time an Admin verifies an unmapped Nagarbhavi shop you submit.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <h2 className="text-sm font-bold">Loyalty Points Ledger</h2>
          {ledger.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No points transactions yet. Submit an unmapped shop to start earning rewards.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {ledger.map((row) => (
                <div key={row.id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <div className="font-semibold">{row.reason}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(row.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-[#0B8F5A]">
                    +{row.delta} Pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
