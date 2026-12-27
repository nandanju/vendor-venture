"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SupportedLocale } from "@/lib/i18n/dictionaries";
import type { UserSession } from "@/types";

export type AuthModalTab = "login" | "register" | "admin";

interface AppContextValue {
  user: UserSession | null;
  loadingUser: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  locale: SupportedLocale;
  setLocale: (loc: SupportedLocale) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [locale, setLocaleState] = useState<SupportedLocale>("en");
  const [darkMode, setDarkMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>("login");

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const json = await res.json();
      if (json?.ok && json.data?.user) {
        setUser(json.data.user);
        if (json.data.user.preferredLanguage) {
          setLocaleState(json.data.user.preferredLanguage as SupportedLocale);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const savedLoc = localStorage.getItem("vv_locale") as SupportedLocale | null;
    if (savedLoc) setLocaleState(savedLoc);
    const savedDark = localStorage.getItem("vv_dark") === "true";
    setDarkMode(savedDark);
    document.documentElement.classList.toggle("dark", savedDark);
  }, [refreshUser]);

  const setLocale = (loc: SupportedLocale) => {
    setLocaleState(loc);
    localStorage.setItem("vv_locale", loc);
    if (user) {
      fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage: loc }),
      }).catch(() => {});
    }
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem("vv_dark", String(next));
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const openAuthModal = (tab: AuthModalTab = "login") => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => setAuthModalOpen(false);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingUser,
        refreshUser,
        logout,
        locale,
        setLocale,
        darkMode,
        toggleDarkMode,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
