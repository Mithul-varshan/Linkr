import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Command,
  Layers,
  Link2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Workflow,
} from "lucide-react";
import UrlShortener from "../components/home/UrlShortener";
import RecentLinks from "../components/home/RecentLinks";
import AnalyticsDashboard from "../components/home/AnalyticsDashboard";
import AdminDashboard from "../components/home/AdminDashboard";
import ThreeBackdrop from "../components/home/ThreeBackdrop";
import CommandPalette from "../components/home/CommandPalette";
import ArchitectureFlow from "../components/home/ArchitectureFlow";
import Toast from "../components/ui/Toast";
import LoginModel from "../components/auth/LoginModel";
import SignupModel from "../components/auth/SignupModel";
import { API_BASE_URL } from "../config/api";

function TelemetrySparkline({ links }) {
  const points = useMemo(() => {
    const values =
      links && links.length > 1
        ? links
            .slice(0, 10)
            .reverse()
            .map((l) => l.clicks)
        : [2, 5, 3, 8, 6, 12, 9, 15, 11, 18];

    const max = Math.max(1, ...values);
    const width = 280;
    const height = 56;
    return values
      .map((val, idx) => {
        const x = (idx / Math.max(1, values.length - 1)) * width;
        const y = height - (val / max) * (height - 10) - 5;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [links]);

  return (
    <svg
      viewBox="0 0 280 56"
      className="h-14 w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="linkrSpark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ff4d00" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#ff4d00" stopOpacity="1" />
        </linearGradient>
      </defs>
      <polyline
        fill="none"
        stroke="url(#linkrSpark)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function HomePage({
  activeModal,
  isAuthenticated,
  authUser,
  authToken,
  onLoginClick,
  onSignupClick,
  onCloseModal,
  onAuthSuccess,
  onLogout,
  onAuthExpired,
}) {
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem("linkrTheme") === "dark";
  });
  const [activeView, setActiveView] = useState("studio");
  const [commandOpen, setCommandOpen] = useState(false);
  const [toastState, setToastState] = useState({ show: false, message: "" });
  const [refreshKey, setRefreshKey] = useState(0);
  const [totalShortened, setTotalShortened] = useState(null);
  const [totalClicks, setTotalClicks] = useState(null);
  const [userLinks, setUserLinks] = useState([]);
  const [userClicks, setUserClicks] = useState(0);

  const composerInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("linkrTheme", isDark ? "dark" : "light");
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }, [isDark]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadStats = async () => {
      try {
        const [urlsRes, clicksRes] = await Promise.all([
          fetch(`${API_BASE_URL}/stats/shortened`),
          fetch(`${API_BASE_URL}/stats/clicks`),
        ]);
        if (cancelled) return;

        if (urlsRes.ok) {
          const urlsData = await urlsRes.json();
          if (!cancelled) setTotalShortened(Number(urlsData.totalUrls || 0));
        } else {
          setTotalShortened(0);
        }

        if (clicksRes.ok) {
          const clicksData = await clicksRes.json();
          if (!cancelled) setTotalClicks(Number(clicksData.totalClicks || 0));
        } else {
          setTotalClicks(0);
        }
      } catch {
        if (!cancelled) {
          setTotalShortened((prev) => (prev === null ? 0 : prev));
          setTotalClicks((prev) => (prev === null ? 0 : prev));
        }
      }
    };

    loadStats();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const handleCopy = useCallback(async (text, customMessage = "Link copied to clipboard") => {
    if (!text) return;

    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      } else {
        throw new Error("Clipboard API unavailable");
      }
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setToastState({ show: true, message: customMessage });
    }
  }, []);

  const handleLinkCreated = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const handleLinkDeleted = useCallback(() => {
    setToastState({ show: true, message: "Link deleted & cache purged" });
    setRefreshKey((k) => k + 1);
  }, []);

  const handleLinksLoaded = useCallback((loadedLinks, total) => {
    setUserLinks(loadedLinks);
    setUserClicks(total);
  }, []);

  const topLink = useMemo(() => {
    if (!userLinks.length) return null;
    return [...userLinks].sort((a, b) => b.clicks - a.clicks)[0];
  }, [userLinks]);

  const isAdmin = isAuthenticated && authUser?.role === "admin";

  const handleAuthSuccessWithRole = useCallback(
    (payload) => {
      onAuthSuccess?.(payload);
      if (payload?.user?.role === "admin") {
        setActiveView("admin");
      }
    },
    [onAuthSuccess],
  );

  const navItems = [
    { id: "studio", label: "Studio", mobileLabel: "Studio", icon: Sparkles },
    {
      id: "vault",
      label: isAuthenticated ? `Vault (${userLinks.length})` : "Vault",
      mobileLabel: "Vault",
      icon: Layers,
    },
    {
      id: "analytics",
      label: "Analytics",
      mobileLabel: "Stats",
      icon: BarChart3,
    },
    ...(isAdmin
      ? [
          {
            id: "admin",
            label: "Admin",
            mobileLabel: "Admin",
            icon: ShieldCheck,
          },
        ]
      : []),
    { id: "architecture", label: "Architecture", mobileLabel: "Trace", icon: Workflow },
  ];

  return (
    <main
      className={`relative min-h-screen w-full overflow-x-clip transition-colors duration-300 ${
        isDark
          ? "bg-[#09090b] bg-studio-grid-dark text-zinc-100"
          : "bg-[#f4f3ef] bg-studio-grid-light text-zinc-900"
      }`}
    >
      <ThreeBackdrop isDark={isDark} />

      <Toast
        show={toastState.show}
        message={toastState.message}
        onClose={() => setToastState({ show: false, message: "" })}
      />

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        onLoginClick={onLoginClick}
        onSignupClick={onSignupClick}
        onLogout={onLogout}
        onNavigateView={setActiveView}
        onFocusComposer={() => composerInputRef.current?.focus()}
        links={userLinks}
        onCopy={handleCopy}
      />

      <LoginModel
        isOpen={activeModal === "login"}
        isDark={isDark}
        onClose={onCloseModal}
        onSwitchToSignup={onSignupClick}
        onSuccess={handleAuthSuccessWithRole}
      />

      <SignupModel
        isOpen={activeModal === "signup"}
        isDark={isDark}
        onClose={onCloseModal}
        onSwitchToLogin={onLoginClick}
        onSuccess={handleAuthSuccessWithRole}
      />

      {/* Floating Top Command Rail */}
      <header className="sticky top-0 z-30 mx-auto w-full max-w-7xl px-3 pt-3 sm:px-6 sm:pt-4">
        <div
          className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 backdrop-blur-2xl sm:px-4 sm:py-2.5 ${
            isDark
              ? "border-zinc-800/90 bg-zinc-950/85 shadow-[0_16px_40px_rgba(0,0,0,0.4)]"
              : "border-stone-300/80 bg-white/90 shadow-[0_16px_40px_rgba(15,23,42,0.06)]"
          }`}
        >
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveView("studio")}
            className="flex min-w-0 shrink-0 items-center gap-2 text-left sm:gap-2.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF4D00] text-white shadow-[0_8px_20px_rgba(255,77,0,0.28)] sm:h-9 sm:w-9">
              <Link2 size={16} strokeWidth={2.5} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-bold tracking-tight">
                  Linkr
                </span>
                <span
                  className={`hidden rounded-md px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold sm:inline-block ${
                    isDark
                      ? "bg-zinc-800 text-zinc-400"
                      : "bg-stone-200 text-zinc-600"
                  }`}
                >
                  OS
                </span>
              </div>
              <div className="hidden items-center gap-1.5 font-mono-tech text-[10px] text-zinc-500 sm:flex">
                <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-500" />
                GATEWAY ONLINE
              </div>
            </div>
          </button>

          {/* Desktop Segmented View Switcher */}
          <nav
            aria-label="Workspace views"
            className={`hidden items-center gap-1 rounded-xl p-1 md:flex ${
              isDark ? "bg-zinc-900" : "bg-stone-200/70"
            }`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? isDark
                        ? "bg-zinc-800 text-white shadow-sm"
                        : "bg-white text-zinc-950 shadow-sm"
                      : isDark
                        ? "text-zinc-400 hover:text-zinc-200"
                        : "text-zinc-500 hover:text-zinc-950"
                  }`}
                >
                  <Icon size={13} className={active ? "text-[#FF4D00]" : ""} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className={`hidden h-9 items-center justify-center gap-1.5 rounded-xl border px-2.5 font-mono-tech text-[11px] transition-colors sm:inline-flex ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                  : "border-stone-300 bg-stone-100 text-zinc-600 hover:text-zinc-950"
              }`}
              aria-label="Open Command Bar"
              title="Open Command Bar (Ctrl/Cmd + K)"
            >
              <Command size={13} />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-9 sm:w-9 ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                  : "border-stone-300 bg-stone-100 text-zinc-700 hover:text-zinc-950"
              }`}
              aria-label="Toggle theme"
              title="Switch Studio Theme"
            >
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>

            {!isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className={`whitespace-nowrap shrink-0 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 ${
                    isDark
                      ? "text-zinc-300 hover:bg-zinc-900 hover:text-white"
                      : "text-zinc-700 hover:bg-stone-200/70 hover:text-zinc-950"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={onSignupClick}
                  className="whitespace-nowrap shrink-0 rounded-xl bg-[#FF4D00] px-3 py-2 text-xs font-bold text-white shadow-[0_8px_20px_rgba(255,77,0,0.25)] transition-colors hover:bg-[#e64500] sm:px-3.5"
                >
                  Start
                </button>
              </>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {isAdmin && (
                  <span className="rounded-lg border border-[#FF4D00]/40 bg-[#FF4D00]/15 px-2 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#FF4D00]">
                    ADMIN
                  </span>
                )}
                <span
                  className={`hidden max-w-[140px] truncate rounded-xl border px-2.5 py-1.5 font-mono-tech text-[11px] sm:inline-block ${
                    isDark
                      ? "border-zinc-800 bg-zinc-900 text-zinc-300"
                      : "border-stone-300 bg-stone-100 text-zinc-700"
                  }`}
                  title={authUser?.email}
                >
                  {authUser?.email}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className={`whitespace-nowrap shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 ${
                    isDark
                      ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
                      : "border-stone-300 bg-white text-zinc-700 hover:bg-stone-100"
                  }`}
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom App Dock */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed bottom-3.5 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 md:hidden"
      >
        <div
          className={`grid gap-1 rounded-2xl border p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.28)] backdrop-blur-2xl ${
            isAdmin ? "grid-cols-5" : "grid-cols-4"
          } ${
            isDark
              ? "border-zinc-800 bg-zinc-950/90"
              : "border-stone-300/90 bg-white/90"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold transition-all ${
                  active
                    ? "bg-[#FF4D00] text-white shadow-[0_6px_16px_rgba(255,77,0,0.3)]"
                    : isDark
                      ? "text-zinc-400 active:bg-zinc-900"
                      : "text-zinc-600 active:bg-stone-100"
                }`}
              >
                <Icon size={13} className="shrink-0" />
                <span className="truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Workspace Stage */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-8">
        {(activeView === "studio" || (activeView === "admin" && !isAdmin)) && (
          <div className="space-y-4 sm:space-y-5">
            {/* Top Bento Row: Link Forge (7 cols) + Obsidian Telemetry Card (5 cols) */}
            <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
              <div className="min-w-0 w-full lg:col-span-7">
                <UrlShortener
                  isDark={isDark}
                  inputRef={composerInputRef}
                  onCopy={handleCopy}
                  isAuthenticated={isAuthenticated}
                  token={authToken}
                  onSignupClick={onSignupClick}
                  onAuthExpired={onAuthExpired}
                  onLinkCreated={handleLinkCreated}
                />
              </div>

              {/* High-Contrast Telemetry Bento Cell */}
              <div className="flex min-w-0 w-full flex-col justify-between rounded-[24px] border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 shadow-[0_24px_60px_rgba(0,0,0,0.22)] sm:rounded-[28px] sm:p-7 lg:col-span-5">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
                      <Activity size={13} className="shrink-0" /> Live Telemetry
                    </span>
                    <span className="shrink-0 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 font-mono-tech text-[10px] text-zinc-400">
                      REDIS + MYSQL
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
                    <div className="min-w-0 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3 sm:p-4">
                      <p className="truncate font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                        Global Links
                      </p>
                      <p className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:mt-1.5 sm:text-3xl">
                        {totalShortened === null
                          ? "—"
                          : totalShortened.toLocaleString()}
                      </p>
                    </div>

                    <div className="min-w-0 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3 sm:p-4">
                      <p className="truncate font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                        Global Clicks
                      </p>
                      <p className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:mt-1.5 sm:text-3xl">
                        {totalClicks === null ? "—" : totalClicks.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Sparkline & Personal Velocity */}
                  <div className="mt-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-zinc-300">
                        <TrendingUp size={14} className="shrink-0 text-[#FF4D00]" />
                        <span className="truncate">
                          {isAuthenticated ? "Your Click Distribution" : "Redirect Signal"}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono-tech text-xs font-bold text-white">
                        {isAuthenticated
                          ? `${userClicks.toLocaleString()} clicks`
                          : "302 Edge"}
                      </span>
                    </div>
                    <div className="mt-2">
                      <TelemetrySparkline links={userLinks} />
                    </div>
                  </div>
                </div>

                {/* Bottom Spotlight inside Telemetry Card */}
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-3 sm:px-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
                      {topLink ? "Top Performing Slug" : "System Stack"}
                    </p>
                    <p className="truncate font-mono-tech text-xs font-semibold text-white">
                      {topLink
                        ? `/${topLink.shortCode} · ${topLink.clicks} clicks`
                        : "Gateway :5000 -> Auth :5002 / URL :5001"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView("architecture")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 font-mono-tech text-[11px] font-semibold text-zinc-200 transition-colors hover:bg-zinc-700"
                  >
                    Trace <ArrowUpRight size={12} />
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Bento Row: Link Vault & Inspector */}
            <RecentLinks
              isDark={isDark}
              onCopy={handleCopy}
              isAuthenticated={isAuthenticated}
              token={authToken}
              onAuthExpired={onAuthExpired}
              onLoginClick={onLoginClick}
              onSignupClick={onSignupClick}
              refreshKey={refreshKey}
              onLinksLoaded={handleLinksLoaded}
              onLinkDeleted={handleLinkDeleted}
              compact
            />
          </div>
        )}

        {activeView === "vault" && (
          <RecentLinks
            isDark={isDark}
            onCopy={handleCopy}
            isAuthenticated={isAuthenticated}
            token={authToken}
            onAuthExpired={onAuthExpired}
            onLoginClick={onLoginClick}
            onSignupClick={onSignupClick}
            refreshKey={refreshKey}
            onLinksLoaded={handleLinksLoaded}
            onLinkDeleted={handleLinkDeleted}
            compact={false}
          />
        )}

        {activeView === "analytics" && (
          <AnalyticsDashboard
            isDark={isDark}
            isAuthenticated={isAuthenticated}
            token={authToken}
            refreshKey={refreshKey}
            onCopy={handleCopy}
            onAuthExpired={onAuthExpired}
            onLoginClick={onLoginClick}
            onSignupClick={onSignupClick}
          />
        )}

        {activeView === "admin" && isAdmin && (
          <AdminDashboard
            isDark={isDark}
            isAuthenticated={isAuthenticated}
            token={authToken}
            currentUserId={authUser?.id}
            refreshKey={refreshKey}
            onCopy={handleCopy}
            onNotify={(message) => setToastState({ show: true, message })}
            onAuthExpired={onAuthExpired}
          />
        )}

        {activeView === "architecture" && <ArchitectureFlow isDark={isDark} />}
      </div>

      {/* Minimal Studio Status Footer */}
      <footer className="relative z-10 mx-auto max-w-7xl px-3 pb-24 pt-2 sm:px-6 md:pb-8">
        <div
          className={`flex flex-col items-start justify-between gap-3 border-t pt-5 font-mono-tech text-[11px] text-zinc-500 sm:flex-row sm:items-center ${
            isDark ? "border-zinc-800/80" : "border-stone-300/80"
          }`}
        >
          <span>LINKR SPATIAL STUDIO // MICROSERVICES EDITION</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hover:text-[#FF4D00]"
            >
              Command Bar (⌘K)
            </button>
            <button
              type="button"
              onClick={() => setActiveView("architecture")}
              className="hover:text-[#FF4D00]"
            >
              System Blueprint
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
