# Walkthrough: Linkr — Current Implementation (Microservices + Analytics + Admin Command Center)

This document captures the current end-to-end architecture and implementation of **Linkr**, covering the **Auth Service** (Stage 1), **URL Service** (Stage 2), **Dual-Mode API Gateway**, **Per-User & Platform Analytics**, **Admin Role & RBAC**, **TiDB & Collision Hardening**, and the **Linkr Spatial Studio** frontend.

---

## 1. Current Architecture

```
                        React Spatial Studio
                          (Vite :5173)
                                │
                                │ HTTP + Bearer JWT (id, role)
                                ▼
                   ┌─────────────────────────┐
                   │   API Gateway / Server  │
                   │      server/ (:5000)    │
                   │  • API Telemetry & RPM  │
                   │  • /admin/* Aggregator  │
                   └────────────┬────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          │ /api/auth/*         │ /health (?db=1)     │ /shorten, /my-links/*
          │ /auth/*             │ (fans out to both)  │ /stats/*, /:code
          ▼                     │                     ▼
  ┌───────────────┐             │             ┌───────────────┐
  │ Auth Service  │◄────────────┴────────────►│  URL Service  │
  │   (:5002)     │                           │    (:5001)    │
  └───────┬───────┘                           └───────┬───────┘
          │                                           │
          │ users (id, email, password, role)         ├──────────────┐
          ▼                                           ▼              ▼
   ┌─────────────┐                             ┌─────────────┐  ┌─────────┐
   │ TiDB/MySQL  │                             │ TiDB/MySQL  │  │  Redis  │
   │ (Port 4000) │                             │ (Port 4000) │  │ (:6379) │
   └─────────────┘                             └─────────────┘  └─────────┘
```

### Dual-Mode Routing (`server/app.js`)
- **Microservices Proxy Mode:** When `AUTH_SERVICE_URL` and `URL_SERVICE_URL` are set in `.env`, `server/app.js` forwards requests using `http-proxy-middleware` (`createProxyMiddleware` + `fixRequestBody`, returning `503` if a downstream service is unreachable) and aggregates cross-service `/admin/*` endpoints.
- **Internal Monolith Fallback:** When those environment variables are omitted, `server/app.js` handles auth, URL, and admin logic using its internal models and controllers.

### Stateless JWT & RBAC Flow
```
Auth Service (:5002)
     │  Hashes passwords (bcryptjs) & signs JWT ({ id, role }, JWT_SECRET)
     │  Supports DB users.role ('user' | 'admin') & ADMIN_EMAILS allowlist
     ▼
  Client (localStorage)
     │  Sends Authorization: Bearer <token>
     ▼
Gateway (:5000) & URL Service (:5001)
     │  Verifies JWT signature locally via shared JWT_SECRET
     │  protect -> requires token | optionalProtect -> allows anonymous
     │  requireAdmin -> requires req.user.role === 'admin' (else 403)
     ▼
  MySQL urls table + Redis cache
```

---

## 2. Implemented Features & Engineering Highlights

| Area | Current Implementation |
| :--- | :--- |
| **Auth Service (`:5002`)** | Owns `users` table (`id`, `email`, `password`, `role`), `bcryptjs` hashing, JWT issuance with `role`, `/signup`, `/login`, `/me`, `/verify`, plus admin endpoints `/admin/stats`, `/admin/users`, `/admin/users/:id/role`, and `/admin/users/:id`. |
| **URL Service (`:5001`)** | Owns `urls` table, HTTP/HTTPS URL validation, custom & random short codes, `GET /my-links`, `GET /my-links/analytics`, `DELETE /my-links/:id`, global `/stats/*`, admin `/admin/analytics`, `/admin/users-summary`, `/admin/users/:id/purge-cache`, `/admin/links`, and `GET /:code` `302` redirects. |
| **User Analytics (`/my-links/analytics`)** | Returns per-user **Most clicked link**, **Least clicked link**, **Links with zero clicks**, **Top 5 links by clicks**, **Click share % per link**, **Recently created links**, and **Total links created this month**. |
| **Admin Console & RBAC** | Protected by `protect` + `requireAdmin`. Gateway aggregates Auth & URL stats (`Total URLs`, `Total Redirects`, `Registered Users`, `Anonymous vs Authenticated Links`, `Avg Links/User`, `14-day Daily Creation`, `Most Popular Links`), **Gateway API Telemetry** (requests, RPM, avg latency, `2xx/3xx/4xx/5xx`, per-endpoint hits/errors), **Redis Cache Hit Rate**, **User Management** (promote/demote, delete with Redis cache purge & self-protection), and **Link Moderation**. |
| **Redis Cache-Aside** | `redirectUrl` tracks `cacheHits`/`cacheMisses`, checks `url:{shortCode}` first, caches misses with `EX: 3600` (1h TTL), purges cache on delete, and falls back cleanly to MySQL when Redis is offline. |
| **Collision & Index Hardening** | `generateCode.js` uses `crypto.randomInt` to produce fixed 7-char Base62 codes (`62^7 ≈ 3.52T`). `urlController.js` blocks reserved route slugs (`health`, `shorten`, `my-links`, `stats`, `auth`, `api`), catches `ER_DUP_ENTRY` (`1062`) to return `409` on custom-slug races, and retries random codes up to `5` times. `urlModel.js` uses `WHERE short_code = ?` (index-friendly). |
| **TiDB Cloud Resilience** | All `db.js` pools configure `port: Number(process.env.DB_PORT) || 4000`, `connectTimeout: 30000`, `enableKeepAlive: true`, `keepAliveInitialDelay: 10000`, and TLS `minVersion: "TLSv1.2"`. |
| **Gateway Health Fan-Out** | `GET /health` pings `AUTH_SERVICE_URL/health` and `URL_SERVICE_URL/health` in parallel (30s timeout) so one external cron keeps all 3 Render services awake; `?db=1` additionally probes `SELECT 1` on `auth-service` to verify/warm TiDB. |
| **Spatial Studio UI (`client/`)** | Interactive Bento workspace with Daylight Paper / Dark Obsidian themes (`linkrTheme`), `Ctrl+K` / `⌘K` Command Palette, **AnalyticsDashboard**, role-gated **AdminDashboard** (auto-opens on admin login + `ADMIN` header badge), **Link Vault** + mobile bottom-sheet Inspector, QR PNG export, interactive Architecture trace view, and Three.js wireframe backdrop. |

---

## 3. Codebase Inventory

### Frontend (`client/`)
- [`client/index.html`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/index.html) & [`client/public/linkr-icon.svg`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/public/linkr-icon.svg): Fonts (`Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`) and Linkr SVG favicon.
- [`client/src/App.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/App.jsx): Auth state (`localStorage`), session sync (`GET /auth/me`), modal state.
- [`client/src/pages/HomePage.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/pages/HomePage.jsx): Bento workspace shell, top command rail, mobile bottom dock, Live Telemetry card, role-gated Admin routing, and `⌘K` hotkey.
- [`client/src/components/home/UrlShortener.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/UrlShortener.jsx): Link Forge composer, live host preview, custom slug toggle, and QR PNG export.
- [`client/src/components/home/RecentLinks.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/RecentLinks.jsx): Link Vault directory, click velocity bars, split desktop Active Inspector, and mobile bottom-sheet Inspector.
- [`client/src/components/home/AnalyticsDashboard.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/AnalyticsDashboard.jsx): Per-user analytics (Most/Least clicked, Top 5, Click share %, Zero-click links, Monthly count, Recent links).
- [`client/src/components/home/AdminDashboard.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/AdminDashboard.jsx): 4-tab Admin Command Center (Platform Overview, API & Health, Users, Moderation).
- [`client/src/components/home/CommandPalette.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/CommandPalette.jsx): `⌘K` / `Ctrl+K` quick actions & link search.
- [`client/src/components/home/ArchitectureFlow.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/ArchitectureFlow.jsx): Interactive service trace explorer (`Shorten`, `Redirect`, `Auth`).
- [`client/src/components/home/ThreeBackdrop.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/home/ThreeBackdrop.jsx): Pointer-reactive 3D wireframe icosahedron & orbital rings.
- [`client/src/components/auth/LoginModel.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/auth/LoginModel.jsx) & [`client/src/components/auth/SignupModel.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/auth/SignupModel.jsx): Responsive auth modals (bottom sheets on mobile).
- [`client/src/components/ui/Toast.jsx`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/client/src/components/ui/Toast.jsx): Floating pill toast notification.

### API Gateway & Monolith Fallback (`server/`)
- [`server/app.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/app.js): CORS, JSON parsing, API Telemetry middleware, `/admin/*` aggregators, Auth & URL reverse proxies, and `GET /health` (`?db=1` support).
- [`server/server.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/server.js): Boots Gateway on `PORT` (`5000`) and connects Redis in internal URL mode.
- [`server/config/db.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/config/db.js) & [`server/config/redis.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/config/redis.js): TiDB/MySQL pool (port `4000`, `30s` timeout) and Redis client.
- [`server/controllers/`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/controllers/urlController.js), [`server/models/`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/models/urlModel.js), [`server/routes/`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/routes/urlRoutes.js), [`server/middleware/authMiddleware.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/middleware/authMiddleware.js), [`server/utils/generateCode.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/server/utils/generateCode.js): Monolith fallback implementations + Gateway `protect` / `requireAdmin`.

### Auth Microservice (`services/auth-service/`)
- [`services/auth-service/server.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/server.js): Standalone server (`5002`) with `/health` (`?db=1` DB probe).
- [`services/auth-service/config/db.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/config/db.js): MySQL/TiDB connection pool.
- [`services/auth-service/models/userModel.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/models/userModel.js): `users` table queries (auth + admin user CRUD).
- [`services/auth-service/controllers/authController.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/controllers/authController.js): `signup`, `login`, `getMe`, `verifyToken`, `getUserStats`, `listUsers`, `changeUserRole`, `removeUser`.
- [`services/auth-service/middleware/authMiddleware.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/middleware/authMiddleware.js) & [`services/auth-service/routes/authRoutes.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/auth-service/routes/authRoutes.js): `protect`, `requireAdmin`, & path aliases.

### URL Microservice (`services/url-service/`)
- [`services/url-service/server.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/server.js): Standalone server (`5001`) with Redis fallback startup & `/health` (`?db=1` DB probe).
- [`services/url-service/config/db.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/config/db.js) & [`services/url-service/config/redis.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/config/redis.js): TiDB/MySQL pool and Redis client.
- [`services/url-service/utils/generateCode.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/utils/generateCode.js): Cryptographic 7-char Base62 generator.
- [`services/url-service/models/urlModel.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/models/urlModel.js): Index-friendly `urls` queries, user analytics, platform analytics, user link summaries, and admin link moderation queries.
- [`services/url-service/controllers/urlController.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/controllers/urlController.js): Shortening with `ER_DUP_ENTRY` retries, Redis cache-aside redirect + hit/miss tracking, user analytics, platform analytics, and admin moderation.
- [`services/url-service/middleware/authMiddleware.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/middleware/authMiddleware.js) & [`services/url-service/routes/urlRoutes.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/routes/urlRoutes.js): Stateless `protect`, `optionalProtect`, `requireAdmin`, and URL routes.

---

## 4. API Reference (via Gateway `:5000`)

| Endpoint | Auth | Downstream | Behavior |
| :--- | :--- | :--- | :--- |
| `GET /health` | Public | Gateway -> Auth & URL | Pings downstream `/health`; pass `?db=1` to probe TiDB via `auth-service` |
| `POST /api/auth/signup` (`/auth/signup`) | Public | Auth Service | Creates user in `users` and returns `{ user, token }` |
| `POST /api/auth/login` (`/auth/login`) | Public | Auth Service | Verifies password hash and returns `{ user: { id, email, role }, token }` |
| `GET /api/auth/me` (`/auth/me`) | `protect` | Auth Service | Returns `{ user }` (with `role`) from DB |
| `POST /api/auth/verify` (`/auth/verify`) | Bearer | Auth Service | Validates token and returns `{ valid, user }` |
| `POST /shorten` | `optionalProtect` | URL Service | Validates URL, allocates custom or Base62 code, returns `{ short_url }` |
| `GET /my-links` | `protect` | URL Service | Returns user's links + `totalClicks` |
| `GET /my-links/analytics` | `protect` | URL Service | Returns user's 7 link analytics metrics + click share % |
| `DELETE /my-links/:id` | `protect` | URL Service | Deletes owned link and purges `url:{code}` from Redis |
| `GET /stats/shortened` | Public | URL Service | Total shortened links across platform |
| `GET /stats/clicks` | Public | URL Service | Total redirect clicks across platform |
| `GET /admin/analytics` | `protect` + `requireAdmin` | Gateway Aggregator | Platform overview, daily creation, popular links, API telemetry, Redis hit rate, service health |
| `GET /admin/users` | `protect` + `requireAdmin` | Gateway Aggregator | Lists users enriched with `linkCount` and `totalClicks` |
| `PATCH /admin/users/:id/role` | `protect` + `requireAdmin` | Auth Service | Promotes/demotes user (`'user'` / `'admin'`), blocks self-demote |
| `DELETE /admin/users/:id` | `protect` + `requireAdmin` | URL + Auth Service | Purges user's Redis cache & deletes user (cascading links), blocks self-delete |
| `GET /admin/links` | `protect` + `requireAdmin` | URL Service | Lists recent platform links for moderation |
| `DELETE /admin/links/:id` | `protect` + `requireAdmin` | URL Service | Removes any link from TiDB & purges Redis cache |
| `GET /:code` | Public | URL Service | Checks Redis -> MySQL, warms cache (1h TTL), increments `clicks`, `302` redirect |

---

## 5. Running Locally

From `Linkr/`:
```bash
npm install
npm run dev
```

Or run each workspace individually with `nodemon` / Vite:
```bash
npm run dev:auth      # Auth Service on :5002
npm run dev:url       # URL Service on :5001
npm run dev:gateway   # API Gateway on :5000
npm run dev:client    # React Spatial Studio on :5173
```

---

## 6. Roadmap Status (`microservice.txt`)

- **Completed:** Stage 1 (`auth-service`), Stage 2 (`url-service`), Gateway proxy + health fan-out + API telemetry, Spatial Studio UI, Personal & Admin Analytics, `admin` RBAC + User Management + Link Moderation, TiDB port `4000`/timeout hardening, cryptographic Base62 + `ER_DUP_ENTRY` collision retries.
- **Planned next:** Stage 3 (Dedicated Analytics Service), Stage 5 (Docker Compose), Stage 6 (Redis Rate Limiting), Stage 7 (Kafka async click events), Stage 8 (Retries / Circuit Breakers).
