import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../../config/api";

export default function SignupModel({
  isOpen,
  isDark = false,
  onClose,
  onSwitchToLogin,
  onSuccess,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const emailRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => emailRef.current?.focus(), 40);

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setError("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const handleClose = () => {
    setError("");
    onClose();
  };

  if (!isOpen) return null;

  const canSubmit = email.trim() && password.trim() && password.length >= 6;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit || isLoading) return;

    try {
      setIsLoading(true);
      setError("");

      const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Signup failed");
        return;
      }

      if (typeof onSuccess === "function") {
        onSuccess({
          user: data.user,
          token: data.token,
        });
      }

      setEmail("");
      setPassword("");
    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-md"
        onClick={handleClose}
        aria-label="Close signup modal"
      />

      <div
        className={`relative max-h-[92vh] w-full max-w-[420px] overflow-y-auto rounded-t-[28px] border p-5 shadow-[0_30px_90px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:rounded-[28px] sm:p-7 ${
          isDark
            ? "border-zinc-800 bg-zinc-950/95 text-zinc-100"
            : "border-stone-300 bg-white/95 text-zinc-900"
        }`}
      >
        <div
          className={`flex items-center justify-between border-b pb-5 ${
            isDark ? "border-zinc-800" : "border-stone-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF4D00] text-white shadow-[0_10px_24px_rgba(255,77,0,0.28)]">
              <Link2 size={18} strokeWidth={2.5} />
            </div>
            <div>
              <span className="font-display block text-base font-bold tracking-tight">
                Linkr Studio
              </span>
              <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FF4D00]">
                <Sparkles size={10} /> New Workspace
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
              isDark
                ? "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                : "border-stone-200 bg-stone-100 text-zinc-500 hover:text-zinc-900"
            }`}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="pt-5 pb-1">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            Create your account
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Save custom slugs, monitor clicks, and export QR assets
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-500">
              Email Address
            </label>
            <div
              className={`flex items-center rounded-xl border px-3.5 py-2.5 transition-all focus-within:border-[#FF4D00] focus-within:ring-2 focus-within:ring-[#FF4D00]/20 ${
                isDark
                  ? "border-zinc-800 bg-zinc-900/70"
                  : "border-stone-300 bg-stone-50"
              }`}
            >
              <Mail size={15} className="mr-2.5 shrink-0 text-zinc-500" />
              <input
                ref={emailRef}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent text-base outline-none placeholder:text-zinc-500 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-xs font-semibold text-zinc-500">
                Password
              </label>
              <span className="font-mono-tech text-[10px] text-zinc-500">
                Min. 6 chars
              </span>
            </div>
            <div
              className={`relative flex items-center rounded-xl border px-3.5 py-2.5 transition-all focus-within:border-[#FF4D00] focus-within:ring-2 focus-within:ring-[#FF4D00]/20 ${
                isDark
                  ? "border-zinc-800 bg-zinc-900/70"
                  : "border-stone-300 bg-stone-50"
              }`}
            >
              <Lock size={15} className="mr-2.5 shrink-0 text-zinc-500" />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full bg-transparent pr-8 text-base outline-none placeholder:text-zinc-500 sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-zinc-500 hover:text-zinc-300"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit || isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-4 py-3 text-sm font-bold text-white shadow-[0_10px_24px_rgba(255,77,0,0.28)] transition-all hover:bg-[#e64500] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Sign Up Free</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>

          <p className="pt-1 text-center text-xs text-zinc-500">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-bold text-[#FF4D00] underline-offset-4 hover:underline"
            >
              Log in
            </button>
          </p>

          <div
            className={`flex items-center justify-center gap-1.5 border-t pt-3 font-mono-tech text-[11px] text-zinc-500 ${
              isDark ? "border-zinc-800" : "border-stone-200"
            }`}
          >
            <ShieldCheck size={13} className="text-[#FF4D00]" />
            <span>Free workspace · Instant JWT access</span>
          </div>
        </form>
      </div>
    </div>
  );
}
