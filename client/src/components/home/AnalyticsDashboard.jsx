import React, { useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Clock3,
  Copy,
  Ghost,
  Lock,
  MousePointerClick,
  PieChart,
  Sparkles,
  Trophy,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";

const SHARE_COLORS = [
  "#FF4D00",
  "#10B981",
  "#3B82F6",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
];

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

const currentMonthLabel = () =>
  new Date().toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
  });

export default function AnalyticsDashboard({
  isDark,
  isAuthenticated,
  token,
  refreshKey = 0,
  onCopy,
  onAuthExpired,
  onLoginClick,
  onSignupClick,
}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;

    let cancelled = false;

    const loadAnalytics = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_BASE_URL}/my-links/analytics`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (!response.ok) {
          if (response.status === 401) {
            onAuthExpired?.();
            return;
          }
          setError(data.message || "Unable to load link analytics");
          return;
        }

        setAnalytics(data);
      } catch {
        if (!cancelled) {
          setError("Unable to connect to analytics service");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadAnalytics();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token, refreshKey, onAuthExpired]);

  const cardSurface = isDark
    ? "border-zinc-800 bg-zinc-900/75 text-zinc-100"
    : "border-stone-300/80 bg-white/90 text-zinc-900 shadow-[0_24px_60px_rgba(15,23,42,0.05)]";

  const innerSurface = isDark
    ? "border-zinc-800/90 bg-zinc-950/70"
    : "border-stone-200 bg-stone-50/85";

  if (!isAuthenticated) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-5 backdrop-blur-xl sm:rounded-[28px] sm:p-8 ${cardSurface}`}>
        <div
          className={`flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed p-5 sm:flex-row sm:items-center sm:p-8 ${innerSurface}`}
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D00]/15 text-[#FF4D00]">
              <Lock size={19} />
            </div>
            <div>
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Personal Analytics
              </span>
              <h2 className="font-display mt-1 text-lg font-bold sm:text-xl">
                Sign in to unlock your link performance insights
              </h2>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-zinc-500 sm:text-sm">
                View your most and least clicked links, top 5 performers, click share
                breakdown, zero-click links, and monthly creation totals.
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:shrink-0">
            <button
              type="button"
              onClick={onLoginClick}
              className={`min-h-[42px] rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                isDark
                  ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                  : "border-stone-300 bg-white text-zinc-900 hover:bg-stone-100"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onSignupClick}
              className="min-h-[42px] rounded-xl bg-[#FF4D00] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(255,77,0,0.25)] transition-colors hover:bg-[#e64500]"
            >
              Get started
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (loading && !analytics) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-8 text-center backdrop-blur-xl sm:rounded-[28px] ${cardSurface}`}>
        <p className="font-mono-tech text-xs text-zinc-500">
          Computing link analytics...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-8 text-center backdrop-blur-xl sm:rounded-[28px] ${cardSurface}`}>
        <p className="text-sm text-red-400">{error}</p>
      </section>
    );
  }

  const totalLinks = analytics?.totalLinks || 0;
  const totalClicks = analytics?.totalClicks || 0;
  const linksThisMonth = analytics?.linksCreatedThisMonth || 0;
  const zeroClickCount = analytics?.zeroClickCount || 0;
  const mostClicked = analytics?.mostClickedLink || null;
  const leastClicked = analytics?.leastClickedLink || null;
  const topLinks = analytics?.topLinks || [];
  const zeroClickLinks = analytics?.zeroClickLinks || [];
  const recentLinks = analytics?.recentLinks || [];
  const shareLinks = analytics?.clickShareByLink || [];
  const topMaxClicks = Math.max(1, ...(topLinks.map((l) => l.clicks) || [1]));

  const buildShortUrl = (link) =>
    link ? `${API_BASE_URL}/${link.short_code}` : "";

  if (totalLinks === 0) {
    return (
      <section className={`w-full min-w-0 rounded-[24px] border p-8 text-center backdrop-blur-xl sm:rounded-[28px] ${cardSurface}`}>
        <Sparkles size={22} className="mx-auto text-[#FF4D00]" />
        <h2 className="font-display mt-3 text-xl font-bold">
          No link analytics yet
        </h2>
        <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
          Shorten your first link in Studio while signed in to see click share, top
          links, and monthly totals here.
        </p>
      </section>
    );
  }

  return (
    <section className="w-full min-w-0 space-y-4 sm:space-y-5">
      {/* Header Banner */}
      <div className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
              <BarChart3 size={13} /> Personal Link Analytics
            </span>
            <h2 className="font-display mt-1 text-xl font-bold tracking-tight sm:text-2xl">
              Performance Breakdown
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 font-mono-tech text-[11px] ${
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-zinc-300"
                  : "border-stone-300 bg-stone-100 text-zinc-700"
              }`}
            >
              {totalLinks.toLocaleString()} links · {totalClicks.toLocaleString()} clicks
            </span>
          </div>
        </div>

        {/* Top KPI Grid: Most Clicked, Least Clicked, Created This Month, Zero Clicks */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Most Clicked Link */}
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#FF4D00]">
                  <Trophy size={12} /> Most Clicked
                </span>
                {mostClicked && (
                  <span className="font-mono-tech text-[11px] font-bold text-emerald-400">
                    {mostClicked.click_share}% share
                  </span>
                )}
              </div>
              <p className="font-display mt-2 text-2xl font-bold text-white">
                {mostClicked ? mostClicked.clicks.toLocaleString() : 0}{" "}
                <span className="text-xs font-normal text-zinc-400">clicks</span>
              </p>
              {mostClicked && (
                <p className="mt-1 truncate font-mono-tech text-xs text-zinc-300">
                  /{mostClicked.short_code}
                </p>
              )}
            </div>
            {mostClicked && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
                <span className="truncate text-[11px] text-zinc-400">
                  {mostClicked.original_url}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy?.(
                      buildShortUrl(mostClicked),
                      `Copied /${mostClicked.short_code}`,
                    )
                  }
                  className="shrink-0 rounded-lg bg-zinc-800 p-1.5 text-zinc-200 hover:bg-zinc-700"
                  aria-label="Copy most clicked link"
                >
                  <Copy size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Least Clicked Link */}
          <div className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 ${innerSurface}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <ArrowDownRight size={12} className="text-amber-500" /> Least Clicked
                </span>
                {leastClicked && (
                  <span className="font-mono-tech text-[11px] text-zinc-500">
                    {leastClicked.click_share}% share
                  </span>
                )}
              </div>
              <p className="font-display mt-2 text-2xl font-bold">
                {leastClicked ? leastClicked.clicks.toLocaleString() : 0}{" "}
                <span className="text-xs font-normal text-zinc-500">clicks</span>
              </p>
              {leastClicked && (
                <p className="mt-1 truncate font-mono-tech text-xs font-semibold text-[#FF4D00]">
                  /{leastClicked.short_code}
                </p>
              )}
            </div>
            {leastClicked && (
              <div
                className={`mt-3 flex items-center justify-between gap-2 border-t pt-2.5 ${
                  isDark ? "border-zinc-800" : "border-stone-200"
                }`}
              >
                <span className="truncate text-[11px] text-zinc-500">
                  {leastClicked.original_url}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy?.(
                      buildShortUrl(leastClicked),
                      `Copied /${leastClicked.short_code}`,
                    )
                  }
                  className={`shrink-0 rounded-lg border p-1.5 ${
                    isDark
                      ? "border-zinc-800 bg-zinc-900 text-zinc-300"
                      : "border-stone-300 bg-white text-zinc-700"
                  }`}
                  aria-label="Copy least clicked link"
                >
                  <Copy size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Total Links Created This Month */}
          <div className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 ${innerSurface}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <Calendar size={12} className="text-[#FF4D00]" /> This Month
                </span>
                <span className="font-mono-tech text-[10px] text-zinc-500">
                  {currentMonthLabel()}
                </span>
              </div>
              <p className="font-display mt-2 text-3xl font-bold">
                {linksThisMonth.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {linksThisMonth === 1 ? "link created" : "links created"} this month
              </p>
            </div>
            <div
              className={`mt-3 border-t pt-2.5 font-mono-tech text-[11px] text-zinc-500 ${
                isDark ? "border-zinc-800" : "border-stone-200"
              }`}
            >
              {totalLinks > 0
                ? `${Math.round((linksThisMonth / totalLinks) * 100)}% of your all-time links`
                : "0% of total"}
            </div>
          </div>

          {/* Zero Clicks Summary */}
          <div className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 ${innerSurface}`}>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <Ghost size={12} className="text-zinc-400" /> Zero-Click Links
                </span>
                <span className="font-mono-tech text-[10px] text-zinc-500">
                  0 clicks
                </span>
              </div>
              <p className="font-display mt-2 text-3xl font-bold">
                {zeroClickCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {zeroClickCount === 0
                  ? "Every link has been clicked!"
                  : "Waiting for their first click"}
              </p>
            </div>
            <div
              className={`mt-3 border-t pt-2.5 font-mono-tech text-[11px] text-zinc-500 ${
                isDark ? "border-zinc-800" : "border-stone-200"
              }`}
            >
              {totalLinks > 0
                ? `${Math.round((zeroClickCount / totalLinks) * 100)}% unclicked`
                : "0% unclicked"}
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Top 5 Links + Click Share per Link */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        {/* Top 5 Links by Clicks */}
        <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Leaderboard
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Top 5 Links by Clicks
              </h3>
            </div>
            <MousePointerClick size={17} className="text-zinc-500" />
          </div>

          <div className="mt-4 space-y-3">
            {topLinks.map((link, index) => {
              const barPct = Math.max(
                6,
                Math.round((link.clicks / topMaxClicks) * 100),
              );

              return (
                <div
                  key={link.id}
                  className={`rounded-2xl border p-3 ${innerSurface}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono-tech text-[11px] font-bold ${
                          index === 0
                            ? "bg-[#FF4D00] text-white"
                            : isDark
                              ? "bg-zinc-800 text-zinc-300"
                              : "bg-stone-200 text-zinc-700"
                        }`}
                      >
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-mono-tech text-xs font-bold">
                          /{link.short_code}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {link.original_url}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono-tech text-xs font-bold">
                        {link.clicks.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onCopy?.(buildShortUrl(link), `Copied /${link.short_code}`)
                        }
                        className={`rounded-lg border p-1.5 ${
                          isDark
                            ? "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                            : "border-stone-300 bg-white text-zinc-600 hover:text-zinc-950"
                        }`}
                        aria-label={`Copy /${link.short_code}`}
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-500/15">
                    <div
                      className="h-full rounded-full bg-[#FF4D00] transition-all duration-300"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Click Share per Link */}
        <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Traffic Distribution
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Click Share per Link
              </h3>
            </div>
            <PieChart size={17} className="text-zinc-500" />
          </div>

          {/* Stacked Multi-Segment Bar */}
          {totalClicks > 0 ? (
            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-zinc-500/15">
              {shareLinks
                .filter((l) => l.clicks > 0)
                .map((link, idx) => (
                  <div
                    key={link.id}
                    title={`/${link.short_code}: ${link.click_share}%`}
                    style={{
                      width: `${Math.max(1.5, link.click_share)}%`,
                      backgroundColor: SHARE_COLORS[idx % SHARE_COLORS.length],
                    }}
                  />
                ))}
            </div>
          ) : (
            <div className="mt-4 h-3 w-full rounded-full bg-zinc-500/15" />
          )}

          <div className="mt-4 max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {shareLinks.map((link, idx) => (
              <div
                key={link.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${innerSurface}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        link.clicks > 0
                          ? SHARE_COLORS[idx % SHARE_COLORS.length]
                          : "#71717a",
                    }}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-mono-tech text-xs font-semibold">
                      /{link.short_code}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {link.clicks.toLocaleString()} clicks
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-tech text-xs font-bold ${
                    isDark
                      ? "bg-zinc-900 text-zinc-200"
                      : "bg-stone-200 text-zinc-800"
                  }`}
                >
                  {link.click_share}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Zero-Click Links + Recently Created Links */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        {/* Links with Zero Clicks */}
        <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Needs Promotion
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Links with Zero Clicks
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 font-mono-tech text-xs font-semibold ${
                isDark ? "bg-zinc-800 text-zinc-300" : "bg-stone-200 text-zinc-700"
              }`}
            >
              {zeroClickCount}
            </span>
          </div>

          {zeroClickLinks.length === 0 ? (
            <div className={`mt-4 rounded-2xl border border-dashed p-6 text-center ${innerSurface}`}>
              <p className="text-xs font-semibold">No zero-click links!</p>
              <p className="mt-1 text-[11px] text-zinc-500">
                All of your shortened links have received at least 1 click.
              </p>
            </div>
          ) : (
            <div className="mt-4 max-h-[270px] space-y-2 overflow-y-auto pr-1">
              {zeroClickLinks.map((link) => (
                <div
                  key={link.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${innerSurface}`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono-tech text-xs font-bold">
                      /{link.short_code}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {link.original_url}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono-tech text-[10px] text-zinc-500">
                      {formatDate(link.created_at)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onCopy?.(buildShortUrl(link), `Copied /${link.short_code}`)
                      }
                      className={`rounded-lg border p-1.5 ${
                        isDark
                          ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                          : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                      }`}
                      aria-label={`Copy /${link.short_code}`}
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recently Created Links */}
        <div className={`min-w-0 w-full rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-6 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                Latest Activity
              </span>
              <h3 className="font-display mt-0.5 text-lg font-bold">
                Recently Created Links
              </h3>
            </div>
            <Clock3 size={17} className="text-zinc-500" />
          </div>

          <div className="mt-4 space-y-2">
            {recentLinks.map((link) => {
              const shortUrl = buildShortUrl(link);
              return (
                <div
                  key={link.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${innerSurface}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono-tech text-xs font-bold">
                        /{link.short_code}
                      </span>
                      <span className="shrink-0 font-mono-tech text-[10px] text-zinc-500">
                        {formatDate(link.created_at)}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-zinc-500">
                      {link.original_url}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono-tech text-[11px] font-semibold ${
                        isDark
                          ? "bg-zinc-900 text-zinc-300"
                          : "bg-stone-200 text-zinc-700"
                      }`}
                    >
                      {link.clicks}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onCopy?.(shortUrl, `Copied /${link.short_code}`)
                      }
                      className={`rounded-lg border p-1.5 ${
                        isDark
                          ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                          : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                      }`}
                      aria-label={`Copy /${link.short_code}`}
                    >
                      <Copy size={12} />
                    </button>
                    <a
                      href={shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`rounded-lg border p-1.5 ${
                        isDark
                          ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                          : "border-stone-300 bg-white text-zinc-700 hover:text-zinc-950"
                      }`}
                      aria-label={`Open /${link.short_code}`}
                    >
                      <ArrowUpRight size={12} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
