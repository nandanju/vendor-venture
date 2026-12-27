"use client";

import React, { useState, useEffect } from "react";
import { Eye, EyeOff, Shield, X, Loader2 } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useApp, type AuthModalTab } from "@/components/providers/AppContext";
import { useRouter } from "next/navigation";

const SHOW_DEMO_BUTTONS =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_ENABLE_DEMO_AUTH === "true";

export function AuthModal() {
  const { authModalOpen, authModalTab, openAuthModal, closeAuthModal, refreshUser } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<AuthModalTab>(authModalTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTab(authModalTab);
    setError("");
  }, [authModalTab, authModalOpen]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const isAdmin = tab === "admin";
  const isRegister = tab === "register";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, password }
        : { email, password, requireAdmin: isAdmin };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message ?? "Authentication failed.");
        return;
      }

      await refreshUser();
      closeAuthModal();
      setPassword("");
      if (isAdmin || json.data?.user?.role === "ADMIN") {
        router.push("/admin");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: "user" | "admin") => {
    if (role === "admin") {
      setTab("admin");
      setEmail("admin@vendorventure.in");
      setPassword("admin123");
    } else {
      setTab("login");
      setEmail("entrepreneur@vendorventure.in");
      setPassword("vendor123");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#062019]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vv-auth-modal-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#0B1220] to-[#062019] p-7 text-white shadow-2xl">
        <button
          onClick={closeAuthModal}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close sign in dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-3">
            {isAdmin ? (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/20 text-orange-400 ring-2 ring-orange-500/40">
                <Shield className="h-6 w-6" />
              </div>
            ) : (
              <BrandLogo size={50} />
            )}
          </div>
          <h2 id="vv-auth-modal-title" className="text-2xl font-bold tracking-tight">
            {isAdmin
              ? "Admin Portal Sign In"
              : isRegister
                ? "Create Account"
                : "Welcome Back"}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            {isAdmin
              ? "Sign in with authorized administrator credentials"
              : isRegister
                ? "Join Vendor Venture to save reports & earn +20 Pts"
                : "Sign in to access your feasibility reports & AI analytics"}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1" role="tablist">
          {(["login", "register", "admin"] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              role="tab"
              aria-selected={tab === tKey}
              onClick={() => {
                setTab(tKey);
                setError("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold capitalize transition ${
                tab === tKey
                  ? tKey === "admin"
                    ? "bg-[#F97316] text-white shadow"
                    : "bg-[#0B8F5A] text-white shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {tKey}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="vv-auth-name" className="mb-1 block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="vv-auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kiran Kumar"
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400"
              />
            </div>
          )}

          <div>
            <label htmlFor="vv-auth-email" className="mb-1 block text-xs font-medium text-slate-300">
              {isAdmin ? "Admin Email Address" : "Email Address"}
            </label>
            <input
              id="vv-auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isAdmin ? "admin@vendorventure.in" : "Enter your email"}
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <label htmlFor="vv-auth-password" className="mb-1 block text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <input
                id="vv-auth-password"
                type={showPass ? "text" : "password"}
                required
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={isRegister ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-slate-400 outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-200" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg transition disabled:opacity-60 ${
              isAdmin
                ? "bg-[#EA580C] hover:bg-[#C2410C]"
                : "bg-[#0B8F5A] hover:bg-[#087449]"
            }`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isAdmin && <Shield className="h-4 w-4" />}
            {isAdmin ? "Login as Admin" : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>

        {SHOW_DEMO_BUTTONS && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => fillDemo("user")}
              className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
            >
              Fill Demo User
            </button>
            <button
              type="button"
              onClick={() => fillDemo("admin")}
              className="rounded-lg bg-orange-500/15 px-2.5 py-1 text-[11px] font-medium text-orange-300 hover:bg-orange-500/25"
            >
              Fill Demo Admin
            </button>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="text-emerald-400 hover:underline"
            >
              Regular user? User Login
            </button>
          ) : (
            <>
              <span>
                {isRegister ? "Have an account?" : "Need an account?"}{" "}
                <button
                  type="button"
                  onClick={() => openAuthModal(isRegister ? "login" : "register")}
                  className="font-medium text-emerald-400 hover:underline"
                >
                  {isRegister ? "Login" : "Register"}
                </button>
              </span>
              <button
                type="button"
                onClick={() => openAuthModal("admin")}
                className="font-medium text-amber-400 hover:underline"
              >
                Admin Access
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
