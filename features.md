# Linkr — Complete Features List

A full breakdown of every feature currently implemented across **Linkr** (`client/`, `server/`, `services/auth-service/`, and `services/url-service/`).

---

## 1. URL Shortening & Redirect Engine

- **Anonymous & Authenticated Shortening (`POST /shorten`):**
  - Anyone can shorten a link immediately without an account (`user_id = NULL` via `optionalProtect`), or sign in to bind links to their workspace (`user_id = req.user.id`).
- **Strict URL Validation:**
  - Validates `http://` and `https://` URLs (supporting public domains, `localhost`, and IPv4 hosts) on both the React client and backend controllers.
- **Cryptographic 7-Character Base62 Short Codes:**
  - Auto-generated slugs use Node's `crypto.randomInt` across `0-9a-zA-Z` (`62^7 ≈ 3.52 trillion` combinations) in [`generateCode.js`](file:///c:/Users/ASUS/Desktop/Linkr/Linkr/services/url-service/utils/generateCode.js).
- **Custom Slugs (`custom_code`):**
  - Users can specify custom aliases (`3–50` characters; letters, numbers, `-`, `_`) with live URL preview before shortening.
- **Reserved Route Protection:**
  - Blocks reserved API slugs (`health`, `shorten`, `my-links`, `stats`, `auth`, `api`) so custom short links never collide with backend endpoints.
- **Atomic Collision & Race-Condition Handling:**
  - Backed by a `UNIQUE` constraint on `urls.short_code` (`ER_DUP_ENTRY` / `1062`):
    - Custom slug conflicts return `409 Conflict` (`"This custom code is already taken"`), even under concurrent requests.
    - Auto-generated slug collisions automatically retry up to `5` times with fresh Base62 candidates.
- **Fast `302` Redirection (`GET /:code`):**
  - Index-friendly `WHERE short_code = ?` lookups, automatic click increment (`clicks = clicks + 1`), and `302` redirects.

---

## 2. Caching, Database & Resilience

- **Redis Cache-Aside Layer + Hit/Miss Telemetry:**
  - Redirect lookups check `url:{shortCode}` in Redis first, track `cacheHits` / `cacheMisses` / `hitRatePercent`, cache misses for 1 hour (`EX: 3600`), and purge the cached key automatically when a link or user is deleted.
- **Graceful Redis Fallback:**
  - If Redis is offline or unreachable at startup or runtime, `url-service` and `server` catch connection errors (with capped reconnect attempts) and serve traffic directly from MySQL/TiDB.
- **TiDB Cloud / MySQL Connection Resilience:**
  - Configured for TiDB Cloud Serverless on port `4000` with TLS `v1.2`, `30s` `connectTimeout` (handling cold serverless wakes), and TCP keep-alive (`enableKeepAlive: true`, `keepAliveInitialDelay: 10000`).

---

## 3. Link Management & Personal User Analytics

- **Personal Link Vault (`GET /my-links`):**
  - Fetches all links owned by the authenticated user (newest first) along with per-link click counts and total personal clicks.
- **Ownership-Protected Deletion (`DELETE /my-links/:id`):**
  - Validates link IDs, enforces `id` + `user_id` ownership in SQL so users can only delete their own links, and invalidates the Redis entry.
- **User Link Analytics (`GET /my-links/analytics` & `AnalyticsDashboard.jsx`):**
  - **Most clicked link** & **Least clicked link** spotlights with click share `%` and quick copy.
  - **Top 5 links by clicks** ranked `#1–#5` bar leaderboard.
  - **Click share per link** color-coded stacked bar and per-link `%` list.
  - **Links with zero clicks** count and actionable unclicked-links list.
  - **Recently created links** (latest 5) with timestamps and click counts.
  - **Total links created this month** with % of all-time user links.
- **Global Platform Counters (`GET /stats/shortened`, `GET /stats/clicks`):**
  - Live public totals (`Global Links` and `Global Clicks`) shown in the Studio Telemetry card.

---

## 4. Authentication, Roles & Security

- **User Signup & Login (`POST /api/auth/signup`, `POST /api/auth/login`):**
  - Normalizes emails (`trim().toLowerCase()`), prevents duplicate registrations (`409`), hashes passwords with `bcryptjs` (10 salt rounds), and issues signed JWTs (`jsonwebtoken`).
- **Role-Based Access Control (`user` & `admin`):**
  - Stores `role` (`VARCHAR(20) DEFAULT 'user'`) in the `users` table, embeds `role` into JWT claims, and supports `ADMIN_EMAILS` env var allowlisting.
  - Enforces `requireAdmin` middleware (`403 Forbidden` for non-admin accounts) across Gateway, Auth Service, and URL Service.
- **Stateless JWT Verification & Auto-Expiry Handling:**
  - Downstream `url-service` verifies Bearer JWT signatures locally via shared `JWT_SECRET` without extra DB/service round-trips; the React app verifies saved tokens via `GET /auth/me` on load and automatically clears expired sessions on `401`.

---

## 5. Admin Command Center (`AdminDashboard.jsx`)

Role-gated (`authUser.role === "admin"`) with an **`ADMIN`** header badge and automatic redirect to Admin view on admin sign-in:

- **Platform Overview Tab (`GET /admin/analytics`):**
  - **Total shortened URLs**, **Total redirects**, **Total registered users**, **Total anonymous links**, **Total authenticated links**, and **Average links created per user**.
  - **Link creation distribution** (`Anonymous %` vs `Authenticated %`).
  - **Daily link creation count** (14-day stacked bar chart splitting anonymous vs. authenticated links).
  - **Most popular short links** (platform-wide top 10 with ownership badge and click share).
- **API & Health Tab:**
  - Gateway uptime, total API requests since boot, requests in the last 60s (RPM), average response latency (`ms`), `2xx / 3xx / 4xx / 5xx` status counts, normalized **Endpoint Hit Breakdown**, live Auth/URL service status & latency, and **Redis Cache Hit Rate %**.
- **User Management Tab (`GET /admin/users`, `PATCH /admin/users/:id/role`, `DELETE /admin/users/:id`):**
  - Searchable user directory enriched with each user's link count and total clicks.
  - Promote/demote user roles (`user` ↔ `admin`) and delete users (purging their cached Redis links + cascading DB links), with self-demote and self-delete protection.
- **Link Moderation Tab (`GET /admin/links`, `DELETE /admin/links/:id`):**
  - Searchable platform-wide link directory (showing anonymous and user-owned links) with one-click Admin deletion and Redis cache purge for spam/abuse control.

---

## 6. Linkr Spatial Studio Frontend (`client/`)

- **Bento Workspace Cockpit:**
  - Modern split Bento UI featuring the **Link Forge** composer, high-contrast **Live Telemetry** card (with SVG sparkline and top-slug spotlight), **Link Vault**, **Analytics**, **Admin**, and **Architecture** views.
- **Daylight Paper & Dark Obsidian Themes:**
  - One-click light/dark theme toggle persisted in `localStorage` (`linkrTheme`).
- **Interactive 3D Spatial Backdrop (`ThreeBackdrop.jsx`):**
  - Pointer-reactive Three.js wireframe icosahedron, dual orbital rings, and sparse particle field that adapts to light and dark themes.
- **In-Browser QR Code Generator & PNG Export:**
  - Generates high-contrast QR codes locally (`qrcode`) right after shortening and inside the Link Inspector, with one-click PNG downloads (`qr-<slug>.png`).
- **Command Palette (`Ctrl+K` / `⌘K`):**
  - Spotlight-style quick launcher to switch views (including Admin for admins), jump to the URL composer, toggle theme, open auth modals, or search and copy saved links.
- **Interactive System Blueprint (`ArchitectureFlow.jsx`):**
  - Visualizes live request traces (`Shorten`, `Redirect`, `Auth`) across React, API Gateway, Auth Service, URL Service, Redis, and MySQL.
- **Mobile-First Responsive UI:**
  - Floating bottom navigation dock, slide-up mobile **Link Inspector** drawer, bottom-sheet Login/Signup modals, `16px` mobile inputs (preventing iOS Safari auto-zoom), and floating pill Toast notifications.

---

## 7. Microservices, Gateway & Developer Experience

- **Dual-Mode API Gateway (`server/app.js`):**
  - Reverse-proxies `/api/auth/*` and `/auth/*` to `AUTH_SERVICE_URL` and URL routes to `URL_SERVICE_URL` via `http-proxy-middleware`, aggregates cross-service `/admin/*` endpoints, or runs in internal monolith mode when proxy env vars are unset.
- **Keep-Alive Health Fan-Out (`GET /health` & `?db=1`):**
  - Gateway `/health` pings both `AUTH_SERVICE_URL/health` and `URL_SERVICE_URL/health` in parallel so a single external cron job keeps all three Render services awake; adding `?db=1` also probes `SELECT 1` on TiDB via `auth-service`.
- **Monorepo Workspace Orchestration (`package.json`):**
  - Coordinates `client`, `server`, `services/auth-service`, and `services/url-service` via npm workspaces with `nodemon` hot-reloading (`npm run dev`).
