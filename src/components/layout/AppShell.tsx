"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Calculator,
  ChevronDown,
  FileText,
  Home,
  Languages,
  LogOut,
  MapPinPlus,
  Menu,
  MessageCircle,
  Moon,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import { AuthModal } from "@/components/auth/AuthModal";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useApp } from "@/components/providers/AppContext";
import { LOCALES, t, type SupportedLocale } from "@/lib/i18n/dictionaries";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout, locale, setLocale, darkMode, toggleDarkMode, openAuthModal } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const navItems = [
    { href: "/", label: t(locale, "navHome"), icon: Home },
    { href: "/analyzer", label: t(locale, "navAnalyzer"), icon: BarChart3 },
    {
      href: "/report-business",
      label: t(locale, "navReportBusiness"),
      icon: MapPinPlus,
      badge: "+20 Pts",
      badgeClass: "bg-amber-100 text-amber-800",
    },
    { href: "/finance", label: t(locale, "navFinance"), icon: Calculator },
    { href: "/reports", label: t(locale, "navMyReports"), icon: FileText },
    { href: "/profile", label: t(locale, "navProfile"), icon: UserIcon },
    {
      href: "/whatsapp",
      label: t(locale, "navWhatsApp"),
      icon: MessageCircle,
      badge: "24/7",
      badgeClass: "bg-emerald-100 text-emerald-800",
    },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-900 dark:bg-[#0B1215] dark:text-slate-100">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5EBE8] bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-[#101A1F]/95 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle navigation"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size={38} />
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {t(locale, "brandName")}
              </div>
              <div className="hidden text-[11px] font-medium text-[#0B8F5A] sm:block">
                {t(locale, "brandTagline")}
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Switcher */}
          <div className="flex items-center gap-1.5 rounded-full border border-[#E5EBE8] bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
            <Languages className="h-3.5 w-3.5 text-[#0B8F5A]" />
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="bg-transparent font-medium outline-none"
              aria-label="Select language"
            >
              {LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code} className="text-slate-900">
                  {loc.nativeLabel} {!loc.ready ? "(Soon)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Loyalty Points Pill */}
          <Link
            href="/profile"
            className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100 sm:flex"
          >
            <Award className="h-3.5 w-3.5 text-amber-600" />
            <span>{user?.loyaltyPoints ?? 0} Pts</span>
          </Link>

          {/* Theme Toggle */}
          <button
            onClick={toggleDarkMode}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5EBE8] bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* User Profile / Login Button */}
          {user ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-[#E5EBE8] bg-white py-1 pl-1 pr-3 text-xs font-semibold shadow-sm transition hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white ${
                    user.role === "ADMIN" ? "bg-[#EA580C]" : "bg-[#0B8F5A]"
                  }`}
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E5EBE8] bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  onMouseLeave={() => setUserMenuOpen(false)}
                >
                  <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                    <div className="text-xs font-bold">{user.name}</div>
                    <div className="truncate text-[11px] text-slate-500">{user.email}</div>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        user.role === "ADMIN"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {user.role}
                    </span>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setUserMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <UserIcon className="h-3.5 w-3.5" /> My Profile
                  </Link>
                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#EA580C] hover:bg-orange-50 dark:hover:bg-orange-950/30"
                    >
                      <Shield className="h-3.5 w-3.5" /> Admin Command Center
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <LogOut className="h-3.5 w-3.5" /> {t(locale, "signOut")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => openAuthModal("admin")}
                className="hidden items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[#EA580C] transition hover:bg-orange-100 sm:flex"
              >
                <Shield className="h-3.5 w-3.5" /> Admin
              </button>
              <button
                onClick={() => openAuthModal("login")}
                className="rounded-full bg-[#0B8F5A] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#087449]"
              >
                {t(locale, "signIn")}
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex">
        {/* Sidebar Overlay (Mobile) */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left Navigation Sidebar */}
        <aside
          className={`fixed left-0 top-16 z-20 flex h-[calc(100vh-4rem)] w-64 flex-col justify-between border-r border-[#E5EBE8] bg-white p-4 transition-transform dark:border-slate-800 dark:bg-[#101A1F] lg:sticky lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="space-y-1">
            <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-emerald-50/70 px-3 py-2.5 dark:bg-emerald-950/30">
              <BrandLogo size={30} />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  Vendor Venture
                </div>
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#0B8F5A]">
                  Nagarbhavi · 560072
                </div>
              </div>
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-[#0B8F5A] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : item.badgeClass
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            <div className="pt-2">
              <Link
                href="/admin"
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  pathname.startsWith("/admin")
                    ? "bg-[#EA580C] text-white shadow-sm"
                    : "text-[#EA580C] hover:bg-orange-50 dark:hover:bg-orange-950/30"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Shield className="h-4 w-4" />
                  <span>{t(locale, "navAdmin")}</span>
                </span>
              </Link>
            </div>
          </div>

          {/* Bottom Loyalty Points Card matching reference video */}
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50 p-3.5 dark:border-amber-800/40 dark:from-amber-950/40 dark:to-yellow-950/20">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <Award className="h-3.5 w-3.5" />
              {t(locale, "loyaltyPoints")}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-amber-900 dark:text-amber-200">
              {user?.loyaltyPoints ?? 0} PTS
            </div>
            <Link
              href="/report-business"
              className="mt-1.5 inline-block text-[11px] font-semibold text-[#0B8F5A] hover:underline"
            >
              Report unmapped shop → +20 Pts
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>

          {/* Attribution Footer */}
          <footer className="no-print mx-auto mt-10 max-w-7xl border-t border-[#E5EBE8] pt-4 text-[11px] text-slate-500 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Vendor Venture</strong> — Hyper-Local Business Intelligence calibrated for
                Nagarbhavi, Bengaluru (PIN 560072).
              </span>
              <span>
                Map & POI Data: ©{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-[#0B8F5A]"
                >
                  OpenStreetMap contributors
                </a>{" "}
                · Overpass API · Nominatim
              </span>
            </div>
          </footer>
        </main>
      </div>

      {/* Floating WhatsApp AI Launcher Pill */}
      {!pathname.startsWith("/whatsapp") && (
        <Link
          href="/whatsapp"
          className="vv-fab fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-[#16A34A] px-4 py-3 text-sm font-bold text-white shadow-xl transition hover:scale-105 hover:bg-[#15803D]"
        >
          <MessageCircle className="h-5 w-5" />
          <span>WhatsApp AI</span>
        </Link>
      )}

      <AuthModal />
    </div>
  );
}
