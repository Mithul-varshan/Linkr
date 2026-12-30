import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Copy,
  Layers,
  Link2,
  LogIn,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UserPlus,
  Workflow,
  X,
} from "lucide-react";

export default function CommandPalette({
  isOpen,
  onClose,
  isDark,
  onToggleTheme,
  isAuthenticated,
  isAdmin = false,
  onLoginClick,
  onSignupClick,
  onLogout,
  onNavigateView,
  onFocusComposer,
  links = [],
  onCopy,
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setQuery("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const actions = useMemo(() => {
    const base = [
      {
        id: "focus-composer",
        label: "Create a new short link",
        hint: "Jump to Link Forge",
        icon: Link2,
        run: () => {
          onNavigateView("studio");
          setTimeout(() => onFocusComposer?.(), 60);
        },
      },
      {
        id: "view-studio",
        label: "Open Studio Cockpit",
        hint: "Bento workspace",
        icon: Sparkles,
        run: () => onNavigateView("studio"),
      },
      {
        id: "view-vault",
        label: "Open Link Vault & Inspector",
        hint: "Full link table",
        icon: Layers,
        run: () => onNavigateView("vault"),
      },
      {
        id: "view-analytics",
        label: "Open Link Analytics",
        hint: "Top 5, share %, monthly",
        icon: BarChart3,
        run: () => onNavigateView("analytics"),
      },
      ...(isAdmin
        ? [
            {
              id: "view-admin",
              label: "Open Admin Platform Analytics",
              hint: "Platform overview",
              icon: ShieldCheck,
              run: () => onNavigateView("admin"),
            },
          ]
        : []),
      {
        id: "view-flow",
        label: "Explore System Architecture",
        hint: "Gateway, Auth, URL & Redis",
        icon: Workflow,
        run: () => onNavigateView("architecture"),
      },
      {
        id: "toggle-theme",
        label: isDark ? "Switch to Daylight Paper Theme" : "Switch to Dark Obsidian Theme",
        hint: "Appearance",
        icon: isDark ? Sun : Moon,
        run: () => onToggleTheme(),
      },
    ];

    if (!isAuthenticated) {
      base.push(
        {
          id: "login",
          label: "Sign in to Linkr",
          hint: "Auth Service",
          icon: LogIn,
          run: () => onLoginClick(),
        },
        {
          id: "signup",
          label: "Create a new account",
          hint: "Save & manage links",
          icon: UserPlus,
          run: () => onSignupClick(),
        },
      );
    } else {
      base.push({
        id: "logout",
        label: "Log out of session",
        hint: "Clear JWT token",
        icon: LogOut,
        run: () => onLogout(),
      });
    }

    return base;
  }, [
    isDark,
    isAuthenticated,
    isAdmin,
    onNavigateView,
    onFocusComposer,
    onToggleTheme,
    onLoginClick,
    onSignupClick,
    onLogout,
  ]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const filteredActions = actions.filter(
    (item) =>
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.hint.toLowerCase().includes(q),
  );

  const filteredLinks = links
    .filter(
      (link) =>
        !q ||
        link.shortCode?.toLowerCase().includes(q) ||
        link.original?.toLowerCase().includes(q),
    )
    .slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-4 sm:px-4 sm:pt-[12vh]">
      <button
        type="button"
        onClick={handleClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        aria-label="Close command palette"
      />

      <div
        className={`relative w-full max-w-xl overflow-hidden rounded-3xl border shadow-[0_32px_90px_rgba(0,0,0,0.45)] backdrop-blur-2xl ${
          isDark
            ? "border-zinc-800 bg-zinc-950/95 text-zinc-100"
            : "border-stone-300/80 bg-white/95 text-zinc-900"
        }`}
      >
        <div
          className={`flex items-center gap-3 border-b px-4 py-3.5 ${
            isDark ? "border-zinc-800" : "border-stone-200"
          }`}
        >
          <Search size={17} className="text-[#FF4D00]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search your short links..."
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-500 sm:text-sm"
          />
          <button
            type="button"
            onClick={handleClose}
            className={`rounded-lg p-1 transition-colors ${
              isDark
                ? "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                : "text-zinc-500 hover:bg-stone-100 hover:text-zinc-900"
            }`}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2.5">
          {filteredActions.length > 0 && (
            <div className="mb-2">
              <p className="px-3 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Quick Actions
              </p>
              <div className="space-y-1">
                {filteredActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => {
                        action.run();
                        handleClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-colors ${
                        isDark
                          ? "hover:bg-zinc-900 text-zinc-200"
                          : "hover:bg-stone-100 text-zinc-800"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
                            isDark
                              ? "border-zinc-800 bg-zinc-900 text-zinc-300"
                              : "border-stone-200 bg-stone-50 text-zinc-700"
                          }`}
                        >
                          <Icon size={15} />
                        </span>
                        <span className="text-sm font-semibold">{action.label}</span>
                      </div>
                      <span className="flex items-center gap-1.5 font-mono-tech text-[11px] text-zinc-500">
                        {action.hint}
                        <ArrowRight size={12} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredLinks.length > 0 && (
            <div>
              <p className="px-3 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                Copy Recent Link
              </p>
              <div className="space-y-1">
                {filteredLinks.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => {
                      onCopy?.(link.short, `Copied /${link.shortCode}`);
                      handleClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-colors ${
                      isDark ? "hover:bg-zinc-900" : "hover:bg-stone-100"
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate font-mono-tech text-xs font-semibold text-[#FF4D00]">
                        /{link.shortCode}
                      </p>
                      <p className="truncate text-xs text-zinc-500">{link.original}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 font-mono-tech text-[11px] text-zinc-500">
                      <Copy size={12} /> {link.clicks} clicks
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredActions.length === 0 && filteredLinks.length === 0 && (
            <div className="py-10 text-center text-sm text-zinc-500">
              No matching commands or links.
            </div>
          )}
        </div>

        <div
          className={`flex items-center justify-between border-t px-4 py-2.5 font-mono-tech text-[11px] text-zinc-500 ${
            isDark ? "border-zinc-800 bg-zinc-900/40" : "border-stone-200 bg-stone-50"
          }`}
        >
          <span>Linkr Command Bar</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
