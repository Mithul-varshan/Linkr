import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Copy,
  Database,
  Globe,
  HardDrive,
  Link2,
  MousePointerClick,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";

const formatShortDay = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${m}/${d}`;
};

const formatUptime = (seconds = 0) => {
  const s = Math.max(0, Number(seconds) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

export default function AdminDashboard({
  isDark,
  isAuthenticated,
  token,
  currentUserId,
  refreshKey = 0,
  onCopy,
  onNotify,
  onAuthExpired,
}) {
  const [subTab, setSubTab] = useState("platform");
  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [allLinks, setAllLinks] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [linkSearch, setLinkSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [manualTick, setManualTick] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;

    let cancelled = false;

    const loadAllAdminData = async () => {
      setLoading(true);
      setError("");

      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [analyticsRes, usersRes, linksRes] = await Promise.all([
          fetch(`${API_BASE_URL}/admin/analytics`, { headers }),
          fetch(`${API_BASE_URL}/admin/users`, { headers }),
          fetch(`${API_BASE_URL}/admin/links?limit=100`, { headers }),
        ]);

        if (cancelled) return;

        if (analyticsRes.status === 401 || usersRes.status === 401) {
          onAuthExpired?.();
          return;
        }

        if (analyticsRes.status === 403) {
          setError(
            "Admin privileges required. Log out and sign back in to refresh your admin JWT.",
          );
          return;
        }

        const analyticsJson = await analyticsRes.json().catch(() => ({}));
        if (!analyticsRes.ok) {
          setError(analyticsJson.message || "Unable to load platform analytics");
          return;
        }
        setData(analyticsJson);

        if (usersRes.ok) {
          const usersJson = await usersRes.json().catch(() => ({}));
          setUsers(usersJson.users || []);
        }

        if (linksRes.ok) {
          const linksJson = await linksRes.json().catch(() => ({}));
          setAllLinks(linksJson.links || []);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to reach Admin Analytics endpoint");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadAllAdminData();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token, refreshKey, manualTick, onAuthExpired]);

  const handleToggleRole = async (user) => {
    const nextRole = user.role === "admin" ? "user" : "admin";
    setBusyId(`role-${user.id}`);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${user.id}/role`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(json.message || "Failed to update role");
        return;
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, role: nextRole } : u)),
      );
      onNotify?.(`${user.email} is now ${nextRole}`);
    } catch {
      onNotify?.("Network error updating user role");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (user) => {
    setBusyId(`del-user-${user.id}`);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/users/${user.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(json.message || "Failed to delete user");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setManualTick((t) => t + 1);
      onNotify?.(`Deleted user ${user.email}`);
    } catch {
      onNotify?.("Network error deleting user");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLink = async (link) => {
    setBusyId(`del-link-${link.id}`);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/links/${link.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(json.message || "Failed to delete link");
        return;
      }
      setAllLinks((prev) => prev.filter((l) => l.id !== link.id));
      setManualTick((t) => t + 1);
      onNotify?.(`Deleted /${link.short_code} & purged cache`);
    } catch {
      onNotify?.("Network error deleting link");
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        String(u.id).includes(q),
    );
  }, [users, userSearch]);

  const filteredLinks = useMemo(() => {
    const q = linkSearch.trim().toLowerCase();
    if (!q) return allLinks;
    return allLinks.filter(
      (l) =>
        l.short_code.toLowerCase().includes(q) ||
        l.original_url.toLowerCase().includes(q),
    );
  }, [allLinks, linkSearch]);

  const cardSurface = isDark
    ? "border-zinc-800 bg-zinc-900/75 text-zinc-100"
    : "border-stone-300/80 bg-white/90 text-zinc-900 shadow-[0_24px_60px_rgba(15,23,42,0.05)]";

  const innerSurface = isDark
    ? "border-zinc-800/90 bg-zinc-950/70"
    : "border-stone-200 bg-stone-50/85";

  if (loading && !data) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-8 text-center backdrop-blur-xl sm:rounded-[28px] ${cardSurface}`}>
        <p className="font-mono-tech text-xs text-zinc-500">
          Loading Admin Console (Platform, API Telemetry &amp; Users)...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-6 text-center backdrop-blur-xl sm:rounded-[28px] sm:p-8 ${cardSurface}`}>
        <ShieldCheck size={24} className="mx-auto text-[#FF4D00]" />
        <p className="mt-3 text-sm text-red-400">{error}</p>
      </section>
    );
  }

  const totalUrls = data?.totalShortenedUrls || 0;
  const totalRedirects = data?.totalRedirects || 0;
  const totalUsers = data?.totalRegisteredUsers || 0;
  const totalAnon = data?.totalAnonymousLinks || 0;
  const totalAuth = data?.totalAuthenticatedLinks || 0;
  const avgPerUser = data?.averageLinksPerUser || 0;
  const anonPct = data?.linkDistribution?.anonymousPercent || 0;
  const authPct = data?.linkDistribution?.authenticatedPercent || 0;
  const popularLinks = data?.mostPopularLinks || [];
  const dailyRows = data?.dailyLinkCreations || [];
  const maxDaily = Math.max(1, ...dailyRows.map((d) => d.count));

  const api = data?.apiAnalytics || {
    uptimeSeconds: 0,
    totalRequests: 0,
    requestsLastMinute: 0,
    avgLatencyMs: 0,
    statusGroups: { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
    endpoints: [],
  };
  const cache = data?.cacheStats || {
    redisConnected: false,
    hits: 0,
    misses: 0,
    hitRatePercent: 0,
  };
  const authHealth = data?.serviceHealth?.auth || {};
  const urlHealth = data?.serviceHealth?.url || {};

  const overviewStats = [
    { label: "Total Shortened URLs", value: totalUrls.toLocaleString(), icon: Link2, accent: "text-[#FF4D00]" },
    { label: "Total Redirects", value: totalRedirects.toLocaleString(), icon: MousePointerClick, accent: "text-emerald-400" },
    { label: "Registered Users", value: totalUsers.toLocaleString(), icon: Users, accent: "text-blue-400" },
    { label: "Anonymous Links", value: totalAnon.toLocaleString(), icon: UserX, accent: "text-amber-400" },
    { label: "Authenticated Links", value: totalAuth.toLocaleString(), icon: UserCheck, accent: "text-emerald-400" },
    { label: "Avg Links / User", value: avgPerUser.toLocaleString(), icon: Activity, accent: "text-[#FF4D00]" },
  ];

  const adminTabs = [
    { id: "platform", label: "Platform Overview", icon: Globe },
    { id: "api", label: "API & Health", icon: Server },
    { id: "users", label: `Users (${users.length})`, icon: Users },
    { id: "moderation", label: `Moderation (${allLinks.length})`, icon: ShieldAlert },
  ];

  return (
    <section className="w-full min-w-0 space-y-4 sm:space-y-5">
      {/* Admin Header & Sub-Navigation */}
      <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF4D00]/30 bg-[#FF4D00]/10 px-3 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
              <ShieldCheck size={12} /> Admin Command Center
            </span>
            <h2 className="font-display mt-2 text-xl font-bold tracking-tight sm:text-2xl">
              Platform Telemetry, APIs &amp; Access Control
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setManualTick((t) => t + 1)}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-tech text-xs font-semibold transition-colors ${
              isDark
                ? "border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white"
                : "border-stone-300 bg-stone-100 text-zinc-700 hover:text-zinc-950"
            }`}
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {adminTabs.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-[#FF4D00] text-white shadow-[0_8px_20px_rgba(255,77,0,0.28)]"
                    : isDark
                      ? "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                      : "border border-stone-300 bg-stone-100 text-zinc-700 hover:text-zinc-950"
                }`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PLATFORM OVERVIEW */}
      {subTab === "platform" && (
        <>
          <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {overviewStats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 text-zinc-100 sm:p-4"
                  >
                    <Icon size={14} className={stat.accent} />
                    <p className="font-display mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
                      {stat.value}
                    </p>
                    <p className="mt-1 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
            {/* Link Creation Distribution */}
            <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 lg:col-span-5 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                    Ownership Split
                  </span>
                  <h3 className="font-display mt-0.5 text-lg font-bold">
                    Link Creation Distribution
                  </h3>
                </div>
                <Globe size={17} className="text-zinc-500" />
              </div>

              <div className="mt-5 flex h-5 w-full overflow-hidden rounded-full bg-zinc-500/15">
                {totalUrls > 0 && (
                  <>
                    <div
                      className="bg-amber-400 transition-all duration-300"
                      style={{ width: `${anonPct}%` }}
                      title={`Anonymous: ${anonPct}%`}
                    />
                    <div
                      className="bg-[#FF4D00] transition-all duration-300"
                      style={{ width: `${authPct}%` }}
                      title={`Authenticated: ${authPct}%`}
                    />
                  </>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className={`rounded-2xl border p-3.5 ${innerSurface}`}>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="font-mono-tech text-[11px] font-semibold">Anonymous</span>
                  </div>
                  <p className="font-display mt-2 text-2xl font-bold">{anonPct}%</p>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-zinc-500">
                    {totalAnon.toLocaleString()} links
                  </p>
                </div>

                <div className={`rounded-2xl border p-3.5 ${innerSurface}`}>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF4D00]" />
                    <span className="font-mono-tech text-[11px] font-semibold">Authenticated</span>
                  </div>
                  <p className="font-display mt-2 text-2xl font-bold">{authPct}%</p>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-zinc-500">
                    {totalAuth.toLocaleString()} links
                  </p>
                </div>
              </div>
            </div>

            {/* Daily Link Creation Count */}
            <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 lg:col-span-7 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                    Last 14 Days
                  </span>
                  <h3 className="font-display mt-0.5 text-lg font-bold">
                    Daily Link Creation Count
                  </h3>
                </div>
                <CalendarDays size={17} className="text-zinc-500" />
              </div>

              {dailyRows.length === 0 ? (
                <div className={`mt-5 rounded-2xl border border-dashed p-8 text-center ${innerSurface}`}>
                  <p className="text-xs text-zinc-500">No links created in the last 14 days.</p>
                </div>
              ) : (
                <div className="mt-5 flex h-44 items-end gap-2 overflow-x-auto pb-1">
                  {dailyRows.map((day) => {
                    const heightPct = Math.max(10, Math.round((day.count / maxDaily) * 100));
                    const authHeightPct =
                      day.count > 0 ? Math.round((day.authenticatedCount / day.count) * 100) : 0;

                    return (
                      <div
                        key={day.date}
                        className="flex min-w-[36px] flex-1 flex-col items-center gap-1.5"
                        title={`${day.date}: ${day.count} total (${day.authenticatedCount} auth, ${day.anonymousCount} anon)`}
                      >
                        <span className="font-mono-tech text-[10px] font-bold">{day.count}</span>
                        <div className="flex h-28 w-full max-w-[28px] items-end overflow-hidden rounded-lg bg-zinc-500/15">
                          <div
                            className="flex w-full flex-col justify-end bg-amber-400 transition-all"
                            style={{ height: `${heightPct}%` }}
                          >
                            <div className="w-full bg-[#FF4D00]" style={{ height: `${authHeightPct}%` }} />
                          </div>
                        </div>
                        <span className="font-mono-tech text-[10px] text-zinc-500">
                          {formatShortDay(day.date)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Most Popular Short Links */}
          <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                  Platform Leaderboard
                </span>
                <h3 className="font-display mt-0.5 text-lg font-bold">
                  Most Popular Short Links
                </h3>
              </div>
              <span className="font-mono-tech text-xs text-zinc-500">Top {popularLinks.length}</span>
            </div>

            {popularLinks.length === 0 ? (
              <div className={`mt-4 rounded-2xl border border-dashed p-6 text-center ${innerSurface}`}>
                <p className="text-xs text-zinc-500">No links on the platform yet.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {popularLinks.map((link, idx) => {
                  const shortUrl = `${API_BASE_URL}/${link.short_code}`;
                  return (
                    <div
                      key={link.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 ${innerSurface}`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono-tech text-xs font-bold ${
                            idx === 0
                              ? "bg-[#FF4D00] text-white"
                              : isDark
                                ? "bg-zinc-800 text-zinc-300"
                                : "bg-stone-200 text-zinc-700"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-mono-tech text-xs font-bold sm:text-sm">
                              /{link.short_code}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] ${
                                link.is_anonymous
                                  ? "bg-amber-500/15 text-amber-500"
                                  : "bg-emerald-500/15 text-emerald-500"
                              }`}
                            >
                              {link.is_anonymous ? "Anonymous" : "Authenticated"}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-zinc-500">{link.original_url}</p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right">
                          <p className="font-mono-tech text-xs font-bold">{link.clicks.toLocaleString()}</p>
                          <p className="font-mono-tech text-[10px] text-zinc-500">{link.click_share}%</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopy?.(shortUrl, `Copied /${link.short_code}`)}
                          className={`rounded-lg border p-2 ${
                            isDark
                              ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                              : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                          }`}
                          aria-label={`Copy /${link.short_code}`}
                        >
                          <Copy size={13} />
                        </button>
                        <a
                          href={shortUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`rounded-lg border p-2 ${
                            isDark
                              ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                              : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                          }`}
                          aria-label={`Open /${link.short_code}`}
                        >
                          <ArrowUpRight size={13} />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: API ANALYTICS & SYSTEM HEALTH */}
      {subTab === "api" && (
        <div className="space-y-4 sm:space-y-5">
          {/* API Overview KPIs */}
          <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
            <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
              Gateway Telemetry (Since Boot)
            </span>
            <h3 className="font-display mt-0.5 text-lg font-bold">
              API Traffic, Latency &amp; Status Codes
            </h3>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-white">
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                  Total Requests
                </p>
                <p className="font-display mt-1.5 text-2xl font-bold">
                  {api.totalRequests.toLocaleString()}
                </p>
                <p className="mt-1 font-mono-tech text-[11px] text-zinc-400">
                  {api.requestsLastMinute} req / last 60s
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-white">
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                  Avg Response Latency
                </p>
                <p className="font-display mt-1.5 text-2xl font-bold">
                  {api.avgLatencyMs} <span className="text-sm font-normal text-zinc-400">ms</span>
                </p>
                <p className="mt-1 font-mono-tech text-[11px] text-emerald-400">
                  Gateway Uptime: {formatUptime(api.uptimeSeconds)}
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-white">
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                  Redis Cache Hit Rate
                </p>
                <p className="font-display mt-1.5 text-2xl font-bold">
                  {cache.hitRatePercent}%
                </p>
                <p className="mt-1 font-mono-tech text-[11px] text-zinc-400">
                  {cache.hits} hits · {cache.misses} misses
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-white">
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                  Error Rate (4xx / 5xx)
                </p>
                <p className="font-display mt-1.5 text-2xl font-bold">
                  {api.statusGroups.s4xx + api.statusGroups.s5xx}
                </p>
                <p className="mt-1 font-mono-tech text-[11px] text-zinc-400">
                  2xx: {api.statusGroups.s2xx} · 3xx: {api.statusGroups.s3xx}
                </p>
              </div>
            </div>

            {/* Service & Cache Status Pills */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  label: "Auth Service",
                  status: authHealth.status || "alive",
                  detail:
                    authHealth.mode === "proxy"
                      ? `${authHealth.latencyMs ?? 0}ms latency`
                      : "Internal mode",
                  icon: Database,
                },
                {
                  label: "URL Service",
                  status: urlHealth.status || "alive",
                  detail:
                    urlHealth.mode === "proxy"
                      ? `${urlHealth.latencyMs ?? 0}ms latency`
                      : "Internal mode",
                  icon: Server,
                },
                {
                  label: "Redis Edge Cache",
                  status: cache.redisConnected ? "connected" : "fallback",
                  detail: cache.redisConnected ? "1h TTL active" : "MySQL fallback mode",
                  icon: HardDrive,
                },
              ].map((svc) => {
                const SvcIcon = svc.icon;
                const healthy = svc.status === "alive" || svc.status === "connected";
                return (
                  <div
                    key={svc.label}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${innerSurface}`}
                  >
                    <div className="flex items-center gap-3">
                      <SvcIcon size={16} className="text-[#FF4D00]" />
                      <div>
                        <p className="text-xs font-bold">{svc.label}</p>
                        <p className="font-mono-tech text-[11px] text-zinc-500">{svc.detail}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                        healthy
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-amber-500/15 text-amber-500"
                      }`}
                    >
                      {svc.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Per-Endpoint Breakdown */}
          <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
            <h3 className="font-display text-lg font-bold">Endpoint Hit Breakdown</h3>
            <p className="mt-0.5 text-xs text-zinc-500">
              Requests routed through the Gateway grouped by normalized endpoint.
            </p>

            {api.endpoints.length === 0 ? (
              <p className="mt-4 text-xs text-zinc-500">No endpoint hits recorded yet.</p>
            ) : (
              <div className="mt-4 space-y-2">
                {api.endpoints.map((ep) => (
                  <div
                    key={ep.route}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${innerSurface}`}
                  >
                    <span className="font-mono-tech text-xs font-semibold">{ep.route}</span>
                    <div className="flex items-center gap-3 font-mono-tech text-[11px]">
                      <span>{ep.hits} hits</span>
                      <span className="text-zinc-500">{ep.avgLatencyMs} ms</span>
                      <span
                        className={
                          ep.errors > 0 ? "text-red-400 font-semibold" : "text-emerald-500"
                        }
                      >
                        {ep.errors} err
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: USER MANAGEMENT */}
      {subTab === "users" && (
        <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Access Control
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Registered Users ({users.length})
              </h3>
            </div>

            <div
              className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-2 ${
                isDark ? "border-zinc-800 bg-zinc-950" : "border-stone-300 bg-stone-50"
              }`}
            >
              <Search size={14} className="text-zinc-500" />
              <input
                type="text"
                size={1}
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search email, role, or ID..."
                className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-zinc-500 sm:w-56 sm:text-xs"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {filteredUsers.length === 0 ? (
              <div className={`rounded-2xl border border-dashed p-8 text-center ${innerSurface}`}>
                <p className="text-xs text-zinc-500">No matching users found.</p>
              </div>
            ) : (
              filteredUsers.map((user) => {
                const isSelf = Number(user.id) === Number(currentUserId);
                return (
                  <div
                    key={user.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center ${innerSurface}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-[11px] text-zinc-500">
                          #{user.id}
                        </span>
                        <span className="truncate text-sm font-bold">{user.email}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase ${
                            user.role === "admin"
                              ? "bg-[#FF4D00]/15 text-[#FF4D00]"
                              : isDark
                                ? "bg-zinc-800 text-zinc-300"
                                : "bg-stone-200 text-zinc-700"
                          }`}
                        >
                          {user.role}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-500">
                            You
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono-tech text-[11px] text-zinc-500">
                        {user.linkCount || 0} links · {(user.totalClicks || 0).toLocaleString()} total clicks
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isSelf || busyId === `role-${user.id}`}
                        onClick={() => handleToggleRole(user)}
                        className={`rounded-xl border px-3 py-2 font-mono-tech text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          isDark
                            ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                            : "border-stone-300 bg-white text-zinc-800 hover:bg-stone-100"
                        }`}
                      >
                        {user.role === "admin" ? "Demote to User" : "Promote to Admin"}
                      </button>

                      <button
                        type="button"
                        disabled={isSelf || busyId === `del-user-${user.id}`}
                        onClick={() => handleDeleteUser(user)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                        aria-label={`Delete ${user.email}`}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LINK MODERATION */}
      {subTab === "moderation" && (
        <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Safety &amp; Spam Control
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Platform Link Moderation ({allLinks.length})
              </h3>
            </div>

            <div
              className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-2 ${
                isDark ? "border-zinc-800 bg-zinc-950" : "border-stone-300 bg-stone-50"
              }`}
            >
              <Search size={14} className="text-zinc-500" />
              <input
                type="text"
                size={1}
                value={linkSearch}
                onChange={(e) => setLinkSearch(e.target.value)}
                placeholder="Filter slug or destination..."
                className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-zinc-500 sm:w-56 sm:text-xs"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {filteredLinks.length === 0 ? (
              <div className={`rounded-2xl border border-dashed p-8 text-center ${innerSurface}`}>
                <p className="text-xs text-zinc-500">No links match your filter.</p>
              </div>
            ) : (
              filteredLinks.map((link) => {
                const shortUrl = `${API_BASE_URL}/${link.short_code}`;
                return (
                  <div
                    key={link.id}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center ${innerSurface}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-xs font-bold">
                          /{link.short_code}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] ${
                            link.is_anonymous
                              ? "bg-amber-500/15 text-amber-500"
                              : "bg-emerald-500/15 text-emerald-500"
                          }`}
                        >
                          {link.is_anonymous ? "Anonymous" : `User #${link.user_id}`}
                        </span>
                        <span className="font-mono-tech text-[10px] text-zinc-500">
                          {formatDate(link.created_at)} · {link.clicks} clicks
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-zinc-500">{link.original_url}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onCopy?.(shortUrl, `Copied /${link.short_code}`)}
                        className={`rounded-xl border p-2 ${
                          isDark
                            ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                            : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                        }`}
                        aria-label={`Copy /${link.short_code}`}
                      >
                        <Copy size={13} />
                      </button>
                      <a
                        href={shortUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`rounded-xl border p-2 ${
                          isDark
                            ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                            : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                        }`}
                        aria-label={`Open /${link.short_code}`}
                      >
                        <ArrowUpRight size={13} />
                      </a>
                      <button
                        type="button"
                        disabled={busyId === `del-link-${link.id}`}
                        onClick={() => handleDeleteLink(link)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono-tech text-[11px] font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
