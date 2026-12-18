import React, { useEffect } from "react";
import { Check, X } from "lucide-react";

export default function Toast({ show, message = "Link copied to clipboard", onClose }) {
  useEffect(() => {
    if (!show) return undefined;
    const timer = setTimeout(onClose, 2600);
    return () => clearTimeout(timer);
  }, [show, onClose]);

  if (!show) return null;

  return (
    <div className="animate-toast-pill fixed bottom-20 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-full border border-zinc-800 bg-zinc-950/95 px-4 py-2.5 text-zinc-100 shadow-[0_20px_50px_rgba(0,0,0,0.35)] backdrop-blur-xl md:bottom-6">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF4D00] text-white">
        <Check size={13} strokeWidth={3} />
      </span>
      <span className="truncate text-xs font-semibold tracking-tight sm:text-sm">{message}</span>
      <button
        type="button"
        onClick={onClose}
        className="ml-1 rounded-full p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
}
