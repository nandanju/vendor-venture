"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Search,
  Shield,
  Store,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { VideoVerificationModal } from "@/components/admin/VideoVerificationModal";
import { useApp } from "@/components/providers/AppContext";
import { COMMUNITY_REPORT_CATEGORIES } from "@/lib/config/categories";

type AdminSection = "dashboard" | "queue" | "businesses" | "analytics" | "users" | "audit";

interface AdminStats {
  kpis: {
    totalReported: number;
    pending: number;
    underReview: number;
    verified: number;
    rejected: number;
    pointsAwarded: number;
    totalReports: number;
    totalUsers: number;
    wardsIngested: number;
    civicMarkers: number;
  };
  statusBreakdown: Array<{ name: string; value: number; color: string }>;
  byCategory: Array<{ category: string; count: number }>;
  recentAuditLogs: Array<{
    id: string;
    actorName: string;
    action: string;
    entityName: string;
    statusTo?: string | null;
    note?: string | null;
    createdAt: string;
  }>;
}

interface AdminBiz {
  id: string;
  name: string;
  categoryId: string;
  categoryLabel: string;
  address: string;
  lat: number;
  lng: number;
  photoUrl?: string | null;
  status: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED";
  adminNote?: string | null;
  meetingRoomId?: string | null;
  submittedBy: { id: string; name: string; email: string };
  createdAt: string;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  loyaltyPoints: number;
  createdAt: string;
  _count: { reports: number; submissions: number };
}

export default function AdminCommandCenterPage() {
  const { user, openAuthModal } = useApp();
  const [section, setSection] = useState<AdminSection>("dashboard");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [businesses, setBusinesses] = useState<AdminBiz[]>([]);
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [catFilter, setCatFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [activeCallBiz, setActiveCallBiz] = useState<AdminBiz | null>(null);
  const [fullAuditLogs, setFullAuditLogs] = useState<AdminStats["recentAuditLogs"]>([]);
  const [rejectTarget, setRejectTarget] = useState<AdminBiz | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [adminError, setAdminError] = useState("");

  const loadAll = async () => {
    setAdminError("");
    try {
      const [sRes, bRes, uRes] = await Promise.all([
        fetch("/api/admin/stats"),
        fetch("/api/businesses"),
        fetch("/api/admin/users"),
      ]);
      if (sRes.ok) {
        const sj = await sRes.json();
        if (sj?.ok) setStats(sj.data);
      }
      if (bRes.ok) {
        const bj = await bRes.json();
        if (bj?.ok) setBusinesses(bj.data.businesses ?? []);
      }
      if (uRes.ok) {
        const uj = await uRes.json();
        if (uj?.ok) setUsersList(uj.data.users ?? []);
      }
    } catch {
      setAdminError("Failed to refresh admin dashboard data.");
    }
  };

  useEffect(() => {
    if (user?.role === "ADMIN") {
      loadAll();
    }
  }, [user]);

  useEffect(() => {
    if (user?.role === "ADMIN" && section === "audit") {
      fetch("/api/admin/audit-logs")
        .then((r) => r.json())
        .then((j) => {
          if (j?.ok && Array.isArray(j.data?.logs)) {
            setFullAuditLogs(j.data.logs);
          }
        })
        .catch(() => {});
    }
  }, [user, section]);

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-orange-200 bg-white p-10 text-center shadow-sm dark:border-orange-900/50 dark:bg-[#101A1F]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-orange-100 text-[#EA580C] dark:bg-orange-950/50">
          <Shield className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold">Admin Command Center</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
          This portal is strictly role-protected. Please sign in with authorized Administrator
          credentials to access the verification queue, WebRTC video audits, and live audit logs.
        </p>
        <button
          onClick={() => openAuthModal("admin")}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#EA580C] px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-[#C2410C]"
        >
          <Shield className="h-4 w-4" /> Login as Admin
        </button>
      </div>
    );
  }

  const submitDecision = async (
    bizId: string,
    decision: "VERIFY" | "REJECT",
    note?: string
  ) => {
    setAdminError("");
    const res = await fetch(`/api/admin/businesses/${bizId}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note: note ?? "" }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      setAdminError(errJson?.error?.message ?? "Failed to update submission.");
      throw new Error("Decision failed");
    }
    await loadAll();
  };

  const filteredBiz = businesses.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (catFilter !== "all" && b.categoryId !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !b.name.toLowerCase().includes(q) &&
        !b.categoryLabel.toLowerCase().includes(q) &&
        !b.address.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const maxCatCount = Math.max(
    1,
    ...(stats?.byCategory.map((c) => c.count) ?? [1])
  );

  const tabs: Array<{ id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "queue", label: "Verification Queue", icon: Video },
    { id: "businesses", label: "Businesses", icon: Store },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "users", label: "Users", icon: Users },
    { id: "audit", label: "Audit Logs", icon: ClipboardList },
  ];

  const statusPill = {
    PENDING: "bg-amber-100 text-amber-800",
    UNDER_REVIEW: "bg-blue-100 text-blue-800",
    VERIFIED: "bg-emerald-100 text-emerald-800",
    REJECTED: "bg-red-100 text-red-800",
  };

  return (
    <div className="space-y-6">
      {/* Admin Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-white px-5 py-4 shadow-sm dark:border-orange-900/40 dark:bg-[#101A1F]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-[#EA580C]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold">Admin Command Center</h1>
            <div className="text-xs text-slate-500">
              Logged in as <strong>{user.email}</strong> · Nagarbhavi Verification Desk
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  section === tab.id
                    ? "bg-[#EA580C] text-white"
                    : "text-slate-600 hover:bg-orange-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Reported", val: stats.kpis.totalReported, cls: "text-slate-900 dark:text-white" },
            { label: "Pending", val: stats.kpis.pending, cls: "text-amber-600 dark:text-amber-400" },
            { label: "Under Review", val: stats.kpis.underReview, cls: "text-blue-600 dark:text-blue-400" },
            { label: "Verified", val: stats.kpis.verified, cls: "text-[#0B8F5A] dark:text-emerald-400" },
            { label: "Rejected", val: stats.kpis.rejected, cls: "text-red-600 dark:text-red-400" },
            { label: "Points Awarded", val: `${stats.kpis.pointsAwarded} Pts`, cls: "text-amber-700 dark:text-amber-300" },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-[#E5EBE8] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {k.label}
              </div>
              <div className={`mt-1 text-2xl font-extrabold ${k.cls}`}>{k.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Analytics Row (Donut + Horizontal Bars + Audit Stream) */}
      {(section === "dashboard" || section === "analytics") && stats && (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Donut Chart */}
          <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Verification Status Breakdown</h2>
              <span className="text-[10px] font-bold text-slate-400">Real DB Data</span>
            </div>
            <div className="relative h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.statusBreakdown.filter((s) => s.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {stats.statusBreakdown
                      .filter((s) => s.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-xl font-extrabold">{stats.kpis.totalReported}</div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Reports</div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3 text-[11px] font-semibold">
              {stats.statusBreakdown.map((s) => (
                <span key={s.name} className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                  {s.name} ({s.value})
                </span>
              ))}
            </div>
          </div>

          {/* Horizontal Category Bars */}
          <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Businesses by Category</h2>
              <span className="text-[10px] font-bold text-slate-400">
                {stats.byCategory.length} Categories
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {stats.byCategory.map((c) => (
                <div key={c.category}>
                  <div className="mb-1 flex justify-between text-xs font-semibold">
                    <span className="truncate">{c.category}</span>
                    <span className="text-slate-500">{c.count} shop(s)</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#0B8F5A]"
                      style={{ width: `${Math.round((c.count / maxCatCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Audit Stream */}
          <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-bold">
                <Activity className="h-4 w-4 text-[#0B8F5A]" /> Audit Stream
              </h2>
              <span className="text-[10px] font-bold text-emerald-600">Live Logs</span>
            </div>
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
              {stats.recentAuditLogs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="truncate">{log.entityName}</span>
                    {log.statusTo && (
                      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] text-slate-800">
                        {log.statusTo}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    {log.action} · {log.actorName}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Users Table */}
      {section === "users" && (
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <h2 className="text-sm font-bold">Registered Users ({usersList.length})</h2>
          <div className="mt-3 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Points</th>
                  <th className="px-3 py-2">Reports / Shops</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-2 font-bold">{u.name}</td>
                    <td className="px-3 py-2 text-slate-500">{u.email}</td>
                    <td className="px-3 py-2">{u.role}</td>
                    <td className="px-3 py-2 font-bold text-amber-700">{u.loyaltyPoints} Pts</td>
                    <td className="px-3 py-2">
                      {u._count.reports} / {u._count.submissions}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Error Banner */}
      {adminError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200" role="alert">
          {adminError}
        </div>
      )}

      {/* Full Audit Log Table (fetches up to 100 entries from /api/admin/audit-logs) */}
      {section === "audit" && (
        <div className="rounded-2xl border border-[#E5EBE8] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
          <h2 className="text-sm font-bold">
            Full Audit Log Stream ({(fullAuditLogs.length > 0 ? fullAuditLogs : stats?.recentAuditLogs ?? []).length})
          </h2>
          <div className="mt-3 space-y-2">
            {(fullAuditLogs.length > 0 ? fullAuditLogs : stats?.recentAuditLogs ?? []).map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5EBE8] px-4 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <div>
                  <strong>{l.action}</strong> — {l.entityName}{" "}
                  <span className="text-slate-500 dark:text-slate-400">({l.note || "No note"})</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {l.actorName} · {new Date(l.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verification Queue & Submissions Grid */}
      {(section === "dashboard" || section === "queue" || section === "businesses") && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5EBE8] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#101A1F]">
            <div className="flex flex-wrap gap-1.5">
              {["ALL", "PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    statusFilter === st
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st === "ALL" ? "All Submissions" : st.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, category, location..."
                  className="rounded-xl border border-[#E5EBE8] bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-xl border border-[#E5EBE8] bg-slate-50 px-3 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">All Categories</option>
                {COMMUNITY_REPORT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredBiz.map((b) => (
              <div
                key={b.id}
                className="overflow-hidden rounded-2xl border border-[#E5EBE8] bg-white shadow-sm dark:border-slate-800 dark:bg-[#101A1F]"
              >
                <div className="relative flex h-36 items-center justify-center bg-slate-100 dark:bg-slate-800">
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
                    <Store className="h-10 w-10 text-slate-300" />
                  )}
                  <span className="absolute left-2.5 top-2.5 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white">
                    ID: {b.id.slice(-6)}
                  </span>
                  <span
                    className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      statusPill[b.status]
                    }`}
                  >
                    {b.status.replace("_", " ")}
                  </span>
                </div>

                <div className="space-y-2 p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                    <span className="uppercase">{b.categoryLabel}</span>
                    <span>{new Date(b.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="text-sm font-bold">{b.name}</h3>
                  <p className="text-xs text-slate-500">{b.address}</p>
                  <div className="font-mono text-[11px] text-slate-400">
                    {b.lat.toFixed(5)}, {b.lng.toFixed(5)} · by {b.submittedBy.name}
                  </div>

                  {b.adminNote && (
                    <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-slate-900">
                      <strong>Admin Note:</strong> {b.adminNote}
                    </div>
                  )}

                  {b.status === "REJECTED" ? (
                    <div className="rounded-xl bg-red-50 py-2 text-center text-xs font-bold text-red-700">
                      Rejected Submission (0 Points)
                    </div>
                  ) : b.status === "VERIFIED" ? (
                    <div className="rounded-xl bg-emerald-50 py-2 text-center text-xs font-bold text-[#0B8F5A]">
                      Verified & Live (+20 Pts Awarded)
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <button
                        onClick={() => setActiveCallBiz(b)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        <Video className="h-3.5 w-3.5" /> Video Verification Call
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => submitDecision(b.id, "VERIFY")}
                          className="flex items-center justify-center gap-1 rounded-xl bg-[#0B8F5A] py-2 text-xs font-bold text-white hover:bg-[#087449]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm (+20)
                        </button>
                        <button
                          onClick={() => {
                            setRejectTarget(b);
                            setRejectNote("");
                          }}
                          className="flex items-center justify-center gap-1 rounded-xl bg-red-600 py-2 text-xs font-bold text-white hover:bg-red-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Inline Reject Reason Modal (replaces browser prompt()) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-base font-extrabold text-red-700 dark:text-red-400">
              Reject Submission — {rejectTarget.name}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              A clear rejection reason is required and recorded in the permanent audit log.
            </p>
            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Storefront signage could not be verified at pinned coordinates."
              className="w-full rounded-xl border border-[#E5EBE8] bg-slate-50 p-3 text-xs outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                disabled={!rejectNote.trim()}
                onClick={async () => {
                  const id = rejectTarget.id;
                  const note = rejectNote.trim();
                  setRejectTarget(null);
                  await submitDecision(id, "REJECT", note).catch(() => {});
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      <VideoVerificationModal
        open={Boolean(activeCallBiz)}
        onClose={() => setActiveCallBiz(null)}
        role="ADMIN"
        business={activeCallBiz}
        onDecision={
          activeCallBiz
            ? (decision, note) => submitDecision(activeCallBiz.id, decision, note)
            : undefined
        }
      />
    </div>
  );
}
