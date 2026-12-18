import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  Filter,
  Link2,
  Lock,
  MousePointerClick,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import QRCode from "qrcode";
import { API_BASE_URL } from "../../config/api";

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

function InspectorCard({
  link,
  totalUserClicks,
  qrDataUrl,
  onDownloadQr,
  onCopy,
  onDelete,
  isDeleting,
  onCloseMobile,
}) {
  if (!link) return null;

  return (
    <div className="flex flex-col justify-between rounded-[24px] border border-zinc-800 bg-zinc-950 p-5 text-zinc-100">
      <div>
        {onCloseMobile && (
          <div className="mb-3 flex flex-col items-center">
            <div className="h-1 w-10 rounded-full bg-zinc-700" />
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] text-[#FF4D00]">
            Active Inspector
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] text-zinc-400">
              <Clock3 size={11} /> {link.date}
            </span>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                aria-label="Close inspector"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <a
          href={link.short}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center gap-1.5 font-mono-tech text-base font-bold text-white hover:text-[#FF4D00]"
        >
          <span className="truncate">/{link.shortCode}</span>
          <ArrowUpRight size={15} className="shrink-0" />
        </a>

        <p className="mt-1.5 break-all text-xs leading-relaxed text-zinc-400">
          {link.original}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
              <MousePointerClick size={12} className="text-[#FF4D00]" />
              Clicks
            </div>
            <p className="font-display mt-1 text-2xl font-bold text-white">
              {link.clicks.toLocaleString()}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">
              <QrCode size={12} className="text-emerald-400" />
              Share
            </div>
            <p className="font-display mt-1 text-2xl font-bold text-white">
              {totalUserClicks > 0
                ? Math.round((link.clicks / totalUserClicks) * 100)
                : 0}
              %
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for ${link.shortCode}`}
              className="h-20 w-20 shrink-0 rounded-lg bg-white p-1"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-xs text-zinc-500">
              QR...
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Instant QR Asset</p>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Print-ready PNG for /{link.shortCode}
            </p>
            <button
              type="button"
              onClick={() => onDownloadQr(link)}
              disabled={!qrDataUrl}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 font-mono-tech text-[11px] text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
            >
              <Download size={11} /> PNG
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-zinc-800 pt-4">
        <button
          type="button"
          onClick={() => onCopy?.(link.short, `Copied /${link.shortCode}`)}
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-zinc-200"
        >
          <Copy size={13} /> Copy URL
        </button>
        <button
          type="button"
          onClick={() => onDelete(link.id)}
          disabled={isDeleting}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 size={13} />
          {isDeleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  );
}

export default function RecentLinks({
  isDark,
  onCopy,
  isAuthenticated,
  token,
  onAuthExpired,
  onLoginClick,
  onSignupClick,
  refreshKey = 0,
  onLinksLoaded,
  onLinkDeleted,
  compact = false,
}) {
  const [links, setLinks] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [deletingIds, setDeletingIds] = useState(new Set());
  const deletingIdsRef = useRef(new Set());
  const [qrCodes, setQrCodes] = useState({});

  useEffect(() => {
    const loadLinks = async () => {
      if (!isAuthenticated || !token) {
        setLinks([]);
        setError("");
        setSelectedId(null);
        setMobileSheetOpen(false);
        onLinksLoaded?.([], 0);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_BASE_URL}/my-links`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();
        if (!response.ok) {
          if (response.status === 401) {
            onAuthExpired?.();
            return;
          }
          setError(data.message || "Unable to load your links");
          setLinks([]);
          return;
        }

        const mappedLinks = (data.links || []).map((item) => ({
          id: item.id,
          shortCode: item.short_code,
          short: `${API_BASE_URL}/${item.short_code}`,
          original: item.original_url,
          clicks: Number(item.clicks || 0),
          date: formatDate(item.created_at),
        }));

        setLinks(mappedLinks);
        setSelectedId((prev) =>
          mappedLinks.some((l) => l.id === prev)
            ? prev
            : mappedLinks[0]?.id || null,
        );
        onLinksLoaded?.(mappedLinks, Number(data.totalClicks || 0));
      } catch {
        setError("Unable to connect to server");
        setLinks([]);
      } finally {
        setLoading(false);
      }
    };

    loadLinks();
  }, [isAuthenticated, token, refreshKey, onAuthExpired, onLinksLoaded]);

  useEffect(() => {
    if (!mobileSheetOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileSheetOpen]);

  const filtered = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    const list = links.filter((link) => {
      if (!searchTerm) return true;
      return (
        link.short.toLowerCase().includes(searchTerm) ||
        link.shortCode?.toLowerCase().includes(searchTerm) ||
        link.original?.toLowerCase().includes(searchTerm)
      );
    });

    if (sortBy === "clicks") {
      return [...list].sort((a, b) => b.clicks - a.clicks);
    }
    return list;
  }, [links, search, sortBy]);

  const selectedLink = useMemo(
    () => filtered.find((l) => l.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  const maxClicks = useMemo(
    () => Math.max(1, ...links.map((l) => l.clicks)),
    [links],
  );

  const totalUserClicks = useMemo(
    () => links.reduce((sum, l) => sum + l.clicks, 0),
    [links],
  );

  useEffect(() => {
    if (!selectedLink || qrCodes[selectedLink.id]) return;

    QRCode.toDataURL(selectedLink.short, {
      width: 240,
      margin: 1,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((dataUrl) => {
        setQrCodes((prev) => ({ ...prev, [selectedLink.id]: dataUrl }));
      })
      .catch((err) => console.error("QR generation failed:", err));
  }, [selectedLink, qrCodes]);

  const handleDelete = async (id) => {
    if (!isAuthenticated || !token) return;
    if (deletingIdsRef.current.has(id)) return;

    deletingIdsRef.current = new Set(deletingIdsRef.current).add(id);
    setDeletingIds(deletingIdsRef.current);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/my-links/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const normalized = (data.message || "").toLowerCase();
        const expired =
          normalized.includes("not authorized") ||
          normalized.includes("invalid token") ||
          normalized.includes("token missing") ||
          normalized.includes("user not found");

        if (expired) {
          onAuthExpired?.();
          return;
        }

        if (
          normalized.includes("link not found") ||
          normalized.includes("url not found")
        ) {
          setLinks((prev) => prev.filter((l) => l.id !== id));
          setMobileSheetOpen(false);
          return;
        }

        setError(data.message || "Unable to delete link");
        return;
      }

      const updated = links.filter((l) => l.id !== id);
      setLinks(updated);
      if (selectedId === id) {
        setSelectedId(updated[0]?.id || null);
        setMobileSheetOpen(false);
      }
      setQrCodes((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      onLinksLoaded?.(
        updated,
        updated.reduce((acc, item) => acc + item.clicks, 0),
      );
      onLinkDeleted?.();
    } catch {
      setError("Unable to connect to server");
    } finally {
      deletingIdsRef.current = new Set(deletingIdsRef.current);
      deletingIdsRef.current.delete(id);
      setDeletingIds(new Set(deletingIdsRef.current));
    }
  };

  const handleDownloadQr = (link) => {
    const dataUrl = qrCodes[link.id];
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `qr-${link.shortCode || link.id}.png`;
    a.click();
  };

  const handleSelectLink = (id) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const displayedLinks = compact ? filtered.slice(0, 6) : filtered;

  return (
    <section
      className={`w-full min-w-0 rounded-[24px] border p-4 backdrop-blur-xl sm:rounded-[28px] sm:p-7 ${
        isDark
          ? "border-zinc-800 bg-zinc-900/75 text-zinc-100"
          : "border-stone-300/80 bg-white/90 text-zinc-900 shadow-[0_24px_60px_rgba(15,23,42,0.05)]"
      }`}
    >
      {/* Vault Header */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
              Link Vault
            </span>
            {isAuthenticated && (
              <span
                className={`rounded-full px-2 py-0.5 font-mono-tech text-[11px] ${
                  isDark
                    ? "bg-zinc-800 text-zinc-300"
                    : "bg-stone-200 text-zinc-700"
                }`}
              >
                {links.length} stored
              </span>
            )}
          </div>
          <h2 className="font-display mt-1 text-lg font-bold tracking-tight sm:text-2xl">
            Workspace Directory &amp; Inspector
          </h2>
        </div>

        {isAuthenticated && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div
              className={`flex min-h-[40px] flex-1 items-center gap-2 rounded-xl border px-3 py-2 sm:flex-initial ${
                isDark
                  ? "border-zinc-800 bg-zinc-950"
                  : "border-stone-300 bg-stone-50"
              }`}
            >
              <Search size={14} className="shrink-0 text-zinc-500" />
              <input
                type="text"
                size={1}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter slug or URL..."
                className="w-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-500 sm:w-48 sm:text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) => (prev === "newest" ? "clicks" : "newest"))
              }
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 font-mono-tech text-xs font-medium transition-colors ${
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-zinc-300 hover:text-white"
                  : "border-stone-300 bg-stone-50 text-zinc-700 hover:text-zinc-950"
              }`}
            >
              <Filter size={13} className="text-[#FF4D00]" />
              <span>{sortBy === "newest" ? "Newest" : "Top"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Split Body */}
      {!isAuthenticated ? (
        <div
          className={`mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed p-4 sm:mt-6 sm:flex-row sm:items-center sm:p-8 ${
            isDark
              ? "border-zinc-800 bg-zinc-950/60"
              : "border-stone-300 bg-stone-50/80"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D00]/15 text-[#FF4D00] sm:h-11 sm:w-11">
              <Lock size={18} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold sm:text-lg">
                Your Link Vault is locked
              </h3>
              <p className="mt-1 max-w-lg text-xs leading-relaxed text-zinc-500 sm:text-sm">
                Sign in to save shortened URLs, inspect per-link click share, export QR
                PNGs, and delete links with instant Redis cache invalidation.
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
      ) : loading ? (
        <div className="py-14 text-center font-mono-tech text-xs text-zinc-500">
          Syncing links from URL Service...
        </div>
      ) : error ? (
        <div className="py-12 text-center text-sm text-red-400">{error}</div>
      ) : filtered.length === 0 ? (
        <div
          className={`mt-5 rounded-2xl border border-dashed py-12 text-center ${
            isDark
              ? "border-zinc-800 bg-zinc-950/50"
              : "border-stone-300 bg-stone-50/70"
          }`}
        >
          <Sparkles size={20} className="mx-auto text-[#FF4D00]" />
          <p className="font-display mt-2 text-base font-semibold">
            {search ? "No matching links found" : "No saved links yet"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {search
              ? "Try clearing your filter query."
              : "Shorten a URL above while signed in to inspect it here."}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:mt-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          {/* Left: Link Rows */}
          <div className="min-w-0 w-full space-y-2.5">
            {displayedLinks.map((link) => {
              const isSelected = selectedLink?.id === link.id;
              const barWidth = Math.max(
                6,
                Math.round((link.clicks / maxClicks) * 100),
              );

              return (
                <div
                  key={link.id}
                  onClick={() => handleSelectLink(link.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectLink(link.id);
                    }
                  }}
                  className={`group cursor-pointer rounded-2xl border p-3.5 transition-all ${
                    isSelected
                      ? "border-[#FF4D00] ring-2 ring-[#FF4D00]/20 " +
                        (isDark ? "bg-zinc-950" : "bg-stone-50")
                      : isDark
                        ? "border-zinc-800/80 bg-zinc-950/50 hover:border-zinc-700"
                        : "border-stone-200 bg-stone-50/50 hover:border-stone-300 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? "bg-[#FF4D00] text-white"
                            : isDark
                              ? "bg-zinc-900 text-zinc-400"
                              : "bg-stone-200/70 text-zinc-700"
                        }`}
                      >
                        <Link2 size={15} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-mono-tech text-xs font-bold sm:text-sm">
                            /{link.shortCode}
                          </span>
                          <span className="hidden font-mono-tech text-[11px] text-zinc-500 sm:inline">
                            · {link.date}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {link.original}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 font-mono-tech text-[11px] font-semibold ${
                          isDark
                            ? "bg-zinc-900 text-zinc-300"
                            : "bg-stone-200/80 text-zinc-800"
                        }`}
                      >
                        {link.clicks.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCopy?.(link.short, `Copied /${link.shortCode}`);
                        }}
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                          isDark
                            ? "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                            : "border-stone-200 bg-white text-zinc-600 hover:text-zinc-950"
                        }`}
                        aria-label={`Copy ${link.short}`}
                      >
                        <Copy size={13} />
                      </button>
                      <ChevronRight
                        size={15}
                        className="text-zinc-500 lg:hidden"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Relative Click Velocity Bar */}
                  <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-zinc-500/15">
                    <div
                      className="h-full rounded-full bg-[#FF4D00] transition-all duration-300"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {compact && filtered.length > 6 && (
              <p className="pt-1 text-center font-mono-tech text-[11px] text-zinc-500">
                Showing top 6 of {filtered.length} links · Open Vault for all
              </p>
            )}
          </div>

          {/* Desktop Side-by-Side Inspector */}
          {selectedLink && (
            <aside className="hidden lg:block">
              <InspectorCard
                link={selectedLink}
                totalUserClicks={totalUserClicks}
                qrDataUrl={qrCodes[selectedLink.id]}
                onDownloadQr={handleDownloadQr}
                onCopy={onCopy}
                onDelete={handleDelete}
                isDeleting={deletingIds.has(selectedLink.id)}
              />
            </aside>
          )}
        </div>
      )}

      {/* Mobile Bottom-Sheet Inspector Drawer */}
      {mobileSheetOpen && selectedLink && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-label="Close inspector drawer"
          />
          <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto px-2 pb-2">
            <InspectorCard
              link={selectedLink}
              totalUserClicks={totalUserClicks}
              qrDataUrl={qrCodes[selectedLink.id]}
              onDownloadQr={handleDownloadQr}
              onCopy={onCopy}
              onDelete={handleDelete}
              isDeleting={deletingIds.has(selectedLink.id)}
              onCloseMobile={() => setMobileSheetOpen(false)}
            />
          </div>
        </div>
      )}
    </section>
  );
}
