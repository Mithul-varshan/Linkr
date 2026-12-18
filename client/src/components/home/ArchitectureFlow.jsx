import React, { useState } from "react";
import {
  ArrowRight,
  Cpu,
  Database,
  Globe,
  HardDrive,
  KeyRound,
  Layers,
  ShieldCheck,
  Zap,
} from "lucide-react";

const NODES = [
  {
    id: "client",
    title: "React Spatial Client",
    port: ":5173",
    badge: "Vite + Three.js",
    icon: Globe,
    summary:
      "Validates URLs client-side, stores Bearer JWTs, renders QR codes in-browser, and talks exclusively to the API Gateway.",
    endpoints: ["POST /api/auth/*", "POST /shorten", "GET /my-links"],
  },
  {
    id: "gateway",
    title: "API Gateway / Reverse Proxy",
    port: ":5000",
    badge: "server/app.js",
    icon: Layers,
    summary:
      "Routes /api/auth/* to Auth Service and URL traffic to URL Service using http-proxy-middleware (with internal monolith fallback).",
    endpoints: ["GET /health", "Proxy -> :5002", "Proxy -> :5001"],
  },
  {
    id: "auth",
    title: "Auth Microservice",
    port: ":5002",
    badge: "auth-service",
    icon: KeyRound,
    summary:
      "Owns the users table, hashes passwords with bcryptjs, and signs stateless 7-day JWT tokens shared across services.",
    endpoints: ["POST /signup", "POST /login", "GET /me", "POST /verify"],
  },
  {
    id: "url",
    title: "URL Microservice",
    port: ":5001",
    badge: "url-service",
    icon: Zap,
    summary:
      "Verifies JWTs statelessly via shared secret, creates random/custom short codes, and serves fast 302 redirects.",
    endpoints: ["POST /shorten", "GET /my-links", "DELETE /my-links/:id", "GET /:code"],
  },
  {
    id: "redis",
    title: "Redis Cache Layer",
    port: ":6379",
    badge: "TTL 3600s",
    icon: HardDrive,
    summary:
      "Stores url:{shortCode} payloads for 1 hour on cache miss, invalidates on delete, and degrades cleanly to MySQL if offline.",
    endpoints: ["GET url:{code}", "SET EX 3600", "DEL url:{code}"],
  },
  {
    id: "mysql",
    title: "MySQL / TiDB Storage",
    port: "TLS 1.2",
    badge: "mysql2 pool",
    icon: Database,
    summary:
      "Durable relational persistence for users and urls tables, storing click counters, ownership, and global platform metrics.",
    endpoints: ["users (id, email, password)", "urls (short_code, original_url, clicks)"],
  },
];

const FLOWS = [
  {
    id: "shorten",
    label: "Shorten Flow",
    shortLabel: "Shorten",
    path: ["client", "gateway", "url", "mysql"],
    note: "POST /shorten -> optionalProtect verifies Bearer JWT (if present) -> inserts row in urls.",
  },
  {
    id: "redirect",
    label: "Redirect Flow (Cache-Aside)",
    shortLabel: "Redirect",
    path: ["client", "gateway", "url", "redis", "mysql"],
    note: "GET /:code -> checks Redis url:{code} -> falls back to MySQL on miss -> warms cache (1h TTL) -> 302 redirect.",
  },
  {
    id: "auth",
    label: "Auth Flow",
    shortLabel: "Auth",
    path: ["client", "gateway", "auth", "mysql"],
    note: "POST /api/auth/login -> Auth Service checks bcrypt hash in users -> signs JWT.",
  },
];

export default function ArchitectureFlow({ isDark }) {
  const [activeNode, setActiveNode] = useState("gateway");
  const [activeFlow, setActiveFlow] = useState("redirect");

  const currentFlow = FLOWS.find((f) => f.id === activeFlow) || FLOWS[0];
  const selectedNode = NODES.find((n) => n.id === activeNode) || NODES[1];
  const SelectedIcon = selectedNode.icon;

  return (
    <section className="w-full min-w-0 space-y-4 sm:space-y-5">
      <div
        className={`w-full min-w-0 rounded-[24px] border p-4 sm:rounded-[28px] sm:p-8 ${
          isDark
            ? "border-zinc-800 bg-zinc-900/75 text-zinc-100"
            : "border-stone-300/80 bg-white/90 text-zinc-900"
        } backdrop-blur-xl`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FF4D00]/30 bg-[#FF4D00]/10 px-3 py-1 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FF4D00]">
              <Cpu size={13} /> Live System Blueprint
            </div>
            <h2 className="font-display mt-3 text-xl font-bold tracking-tight sm:text-3xl">
              How Linkr routes every click under the hood
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {FLOWS.map((flow) => {
              const active = flow.id === activeFlow;
              return (
                <button
                  key={flow.id}
                  type="button"
                  onClick={() => {
                    setActiveFlow(flow.id);
                    setActiveNode(flow.path[1]);
                  }}
                  className={`rounded-full px-3.5 py-2 font-mono-tech text-xs font-semibold transition-all sm:py-1.5 ${
                    active
                      ? "bg-[#FF4D00] text-white shadow-[0_8px_20px_rgba(255,77,0,0.28)]"
                      : isDark
                        ? "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white"
                        : "border border-stone-300 bg-stone-50 text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <span className="sm:hidden">{flow.shortLabel}</span>
                  <span className="hidden sm:inline">{flow.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p
          className={`mt-4 rounded-2xl border px-4 py-3 font-mono-tech text-xs ${
            isDark
              ? "border-zinc-800 bg-zinc-950/80 text-zinc-300"
              : "border-stone-200 bg-stone-100/70 text-zinc-700"
          }`}
        >
          {currentFlow.note}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NODES.map((node) => {
            const Icon = node.icon;
            const inFlow = currentFlow.path.includes(node.id);
            const selected = activeNode === node.id;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setActiveNode(node.id)}
                className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                  selected
                    ? "border-[#FF4D00] ring-2 ring-[#FF4D00]/25"
                    : inFlow
                      ? isDark
                        ? "border-zinc-700 bg-zinc-950/80"
                        : "border-zinc-400 bg-white"
                      : isDark
                        ? "border-zinc-800/70 bg-zinc-950/40 opacity-55 hover:opacity-90"
                        : "border-stone-200 bg-stone-50/70 opacity-60 hover:opacity-95"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      selected
                        ? "bg-[#FF4D00] text-white"
                        : isDark
                          ? "bg-zinc-900 text-zinc-300"
                          : "bg-stone-200/70 text-zinc-800"
                    }`}
                  >
                    <Icon size={17} />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] font-semibold ${
                      isDark
                        ? "bg-zinc-800 text-zinc-300"
                        : "bg-stone-200/80 text-zinc-700"
                    }`}
                  >
                    {node.port}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="font-display text-base font-bold">{node.title}</p>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-zinc-500">
                    {node.badge}
                  </p>
                </div>

                {inFlow && (
                  <div className="mt-3 flex items-center gap-1 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#FF4D00]">
                    <span>Active in trace</span>
                    <ArrowRight size={11} />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div
          className={`mt-5 flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
            isDark
              ? "border-zinc-800 bg-zinc-950 text-zinc-100"
              : "border-zinc-900 bg-zinc-950 text-zinc-100"
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FF4D00]">
              <SelectedIcon size={14} />
              <span className="font-mono-tech uppercase tracking-wider">
                {selectedNode.title} ({selectedNode.port})
              </span>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-zinc-300">
              {selectedNode.summary}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:max-w-xs sm:justify-end">
            {selectedNode.endpoints.map((ep) => (
              <span
                key={ep}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono-tech text-[11px] text-zinc-300"
              >
                {ep}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: "Stateless JWT Trust",
            desc: "URL Service validates tokens locally using shared JWT_SECRET—zero extra round-trips to Auth Service.",
          },
          {
            icon: Zap,
            title: "Redis Cache-Aside",
            desc: "Hot links resolve directly from memory with automatic 1-hour TTL and DB fallback when Redis is offline.",
          },
          {
            icon: Layers,
            title: "Dual-Mode Gateway",
            desc: "Toggle between distributed microservices and in-process monolith mode purely via environment variables.",
          },
        ].map((card) => {
          const CardIcon = card.icon;
          return (
            <div
              key={card.title}
              className={`rounded-3xl border p-5 ${
                isDark
                  ? "border-zinc-800 bg-zinc-900/70 text-zinc-200"
                  : "border-stone-300/80 bg-white/85 text-zinc-800"
              }`}
            >
              <CardIcon size={18} className="text-[#FF4D00]" />
              <h3 className="font-display mt-3 text-base font-bold">{card.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
