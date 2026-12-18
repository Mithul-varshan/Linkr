import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe2,
  Link2,
  Loader2,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  Terminal,
} from "lucide-react";
import QRCode from "qrcode";
import { API_BASE_URL } from "../../config/api";

const extractHost = (value) => {
  try {
    const parsed = new URL(value.trim());
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export default function UrlShortener({
  isDark,
  inputRef,
  onCopy,
  isAuthenticated,
  token,
  onSignupClick,
  onAuthExpired,
  onLinkCreated,
}) {
  const [url, setUrl] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [shortened, setShortened] = useState(null);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [showQr, setShowQr] = useState(true);

  const liveHost = useMemo(() => extractHost(url), [url]);

  useEffect(() => {
    if (!shortened?.short) return undefined;
    let cancelled = false;

    QRCode.toDataURL(shortened.short, {
      width: 240,
      margin: 1,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch((err) => console.error("QR generation failed:", err));

    return () => {
      cancelled = true;
    };
  }, [shortened]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = "linkr-qr.png";
    link.click();
  };

  const handleAuthFailure = (message) => {
    const normalized = (message || "").toLowerCase();
    const expired =
      normalized.includes("not authorized") ||
      normalized.includes("invalid token") ||
      normalized.includes("token missing") ||
      normalized.includes("user not found");

    if (expired) {
      onAuthExpired?.();
      return true;
    }
    return false;
  };

  const handleShorten = async () => {
    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
      setNotice({ type: "error", text: "Paste a destination URL to forge a short link." });
      return;
    }

    try {
      if (!/^https?:\/\//i.test(trimmedUrl)) {
        setNotice({
          type: "error",
          text: "URL must begin with http:// or https://",
        });
        return;
      }

      const parsedUrl = new URL(trimmedUrl);
      const hostname = parsedUrl.hostname.toLowerCase();
      const isIpv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname);
      const hasPublicDomain =
        hostname.includes(".") &&
        !hostname.startsWith(".") &&
        !hostname.endsWith(".");

      if (
        !hostname ||
        (hostname !== "localhost" && !isIpv4 && !hasPublicDomain) ||
        (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:")
      ) {
        setNotice({
          type: "error",
          text: "Enter a valid domain, localhost, or IPv4 URL.",
        });
        return;
      }
    } catch {
      setNotice({
        type: "error",
        text: "Please enter a valid http:// or https:// URL.",
      });
      return;
    }

    setNotice({ type: "", text: "" });
    setIsSubmitting(true);

    try {
      const payload = { original_url: trimmedUrl };
      if (useCustom && customCode.trim()) {
        payload.custom_code = customCode.trim();
      }

      const headers = { "Content-Type": "application/json" };
      if (isAuthenticated && token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`${API_BASE_URL}/shorten`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        if (!handleAuthFailure(data.message)) {
          setNotice({
            type: "error",
            text: data.message || "Unable to shorten URL",
          });
        }
        return;
      }

      setShortened({
        short: data.short_url,
        original: trimmedUrl,
      });
      setShowQr(true);
      setCustomCode("");
      setUseCustom(false);
      setNotice(
        isAuthenticated
          ? { type: "success", text: "Saved to your Link Vault." }
          : {
              type: "info",
              text: "Link ready. Sign in anytime to save and track links in your Vault.",
            },
      );
      onLinkCreated?.(data.short_url);
    } catch {
      setNotice({
        type: "error",
        text: "Unable to connect to the Linkr gateway.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border p-4 backdrop-blur-xl transition-colors sm:rounded-[28px] sm:p-7 ${
        isDark
          ? "border-zinc-800 bg-zinc-900/75 text-zinc-100"
          : "border-stone-300/80 bg-white/90 text-zinc-900 shadow-[0_24px_60px_rgba(15,23,42,0.06)]"
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF4D00]/25 bg-[#FF4D00]/10 px-3 py-1 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
            <Sparkles size={12} /> Link Forge
          </div>

          <div className="flex items-center gap-2">
            {liveHost && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[11px] ${
                  isDark
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-emerald-600/20 bg-emerald-50 text-emerald-700"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {liveHost}
              </span>
            )}
            <span
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tech text-[11px] sm:inline-flex ${
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-zinc-400"
                  : "border-stone-200 bg-stone-100 text-zinc-600"
              }`}
            >
              <Terminal size={11} /> ⌘K
            </span>
          </div>
        </div>

        {/* Title */}
        <div className="mt-4 sm:mt-5">
          <h1 className="font-display text-[1.65rem] font-bold leading-[1.08] tracking-tight sm:text-4xl lg:text-[2.6rem]">
            Compress long URLs into{" "}
            <span className="text-[#FF4D00]">trackable signals.</span>
          </h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-zinc-500 sm:mt-2.5 sm:text-sm">
            Instant short codes, custom campaign slugs, and scannable QR assets—served from
            Redis edge cache with MySQL telemetry.
          </p>
        </div>

        {/* Input Console */}
        <div className="mt-5 space-y-3 sm:mt-6">
          <div
            className={`flex flex-col gap-2 rounded-2xl border p-2 transition-all focus-within:border-[#FF4D00] focus-within:ring-2 focus-within:ring-[#FF4D00]/20 sm:flex-row sm:items-center sm:gap-2.5 ${
              isDark
                ? "border-zinc-800 bg-zinc-950/90"
                : "border-stone-300 bg-stone-50/90"
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 sm:gap-3 sm:px-2.5">
              <Link2 size={18} className="shrink-0 text-[#FF4D00]" />
              <input
                ref={inputRef}
                type="text"
                size={1}
                inputMode="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (notice.text) setNotice({ type: "", text: "" });
                }}
                onKeyDown={(e) => e.key === "Enter" && handleShorten()}
                placeholder="Paste destination URL..."
                className="w-full min-w-0 flex-1 bg-transparent font-mono-tech text-base outline-none placeholder:text-zinc-500 sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={handleShorten}
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(255,77,0,0.28)] transition-all hover:bg-[#e64500] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:h-11 sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Forging...</span>
                </>
              ) : (
                <>
                  <span>Shorten</span>
                  <ArrowUpRight size={15} />
                </>
              )}
            </button>
          </div>

          {/* Custom Slug Drawer */}
          {useCustom && (
            <div
              className={`flex flex-wrap items-center gap-2 rounded-2xl border px-3.5 py-2.5 ${
                isDark
                  ? "border-zinc-800 bg-zinc-950/70"
                  : "border-stone-300/90 bg-stone-100/70"
              }`}
            >
              <span className="font-mono-tech text-xs text-zinc-500">
                {API_BASE_URL || "linkr.app"}/
              </span>
              <input
                type="text"
                size={1}
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleShorten()}
                placeholder="launch-2026"
                className="w-full min-w-[100px] flex-1 bg-transparent font-mono-tech text-base font-semibold outline-none placeholder:text-zinc-500 sm:text-sm"
              />
              <span className="font-mono-tech text-[10px] text-zinc-500">
                3–50 chars · a-z 0-9 _ -
              </span>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => setUseCustom((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-tech text-[11px] font-medium transition-colors ${
                useCustom
                  ? "border-[#FF4D00]/40 bg-[#FF4D00]/10 text-[#FF4D00]"
                  : isDark
                    ? "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                    : "border-stone-300 bg-stone-100 text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <SlidersHorizontal size={11} />
              {useCustom ? "Custom slug enabled" : "Add custom slug"}
            </button>

            {!isAuthenticated && onSignupClick && (
              <button
                type="button"
                onClick={onSignupClick}
                className="font-mono-tech text-[11px] font-semibold text-zinc-500 transition-colors hover:text-[#FF4D00]"
              >
                Create free account to save links →
              </button>
            )}
          </div>
        </div>

        {/* Notice */}
        {notice.text && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
              notice.type === "error"
                ? "border-red-500/30 bg-red-500/10 text-red-400"
                : notice.type === "success"
                  ? isDark
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-emerald-600/25 bg-emerald-50 text-emerald-700"
                  : isDark
                    ? "border-zinc-800 bg-zinc-950 text-zinc-300"
                    : "border-stone-300 bg-stone-100 text-zinc-700"
            }`}
          >
            {notice.type === "error" ? (
              <AlertCircle size={14} className="shrink-0" />
            ) : (
              <Check size={14} className="shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}
      </div>

      {/* Forged Link Result Dock */}
      {shortened && (
        <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 shadow-inner">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF4D00]/15 text-[#FF4D00]">
                <Globe2 size={18} />
              </div>
              <div className="min-w-0">
                <a
                  href={shortened.short}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate font-mono-tech text-sm font-semibold text-white hover:text-[#FF4D00]"
                >
                  {shortened.short}
                </a>
                <p className="mt-0.5 truncate text-xs text-zinc-400">
                  {shortened.original}
                </p>
              </div>
            </div>

            <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => onCopy?.(shortened.short, "Short link copied")}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-zinc-950 transition-colors hover:bg-zinc-200 sm:h-9 sm:flex-initial"
              >
                <Copy size={13} /> Copy
              </button>
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:h-9 ${
                  showQr
                    ? "border-[#FF4D00]/50 bg-[#FF4D00]/15 text-[#FF4D00]"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white"
                }`}
                title="Toggle QR code"
              >
                <QrCode size={14} /> QR
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(shortened.short, "_blank", "noopener,noreferrer")
                }
                className="inline-flex min-h-[40px] w-10 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 transition-colors hover:text-white sm:h-9 sm:w-9"
                aria-label="Open short link"
              >
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          {showQr && qrDataUrl && (
            <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t border-zinc-800 pt-4 sm:flex-row">
              <div className="flex items-center gap-3.5">
                <img
                  src={qrDataUrl}
                  alt="QR code for shortened URL"
                  className="h-20 w-20 rounded-xl bg-white p-1.5"
                />
                <div>
                  <p className="font-display text-sm font-semibold text-white">
                    Scannable QR Ready
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Generated locally in-browser as high-contrast PNG.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 font-mono-tech text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800"
              >
                <Download size={13} /> Download PNG
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
