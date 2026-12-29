# Linkr

A modern, full-stack **URL shortener & Spatial Link Studio** built with **React + Vite + Tailwind CSS + Three.js** on the frontend and a **Node.js + Express microservices backend** powered by **MySQL / TiDB** and **Redis**.

---

## Architecture

Linkr runs a **dual-mode API Gateway** (`server/`) in front of two independent microservices (`services/auth-service` and `services/url-service`). When `AUTH_SERVICE_URL` and `URL_SERVICE_URL` are set, the Gateway reverse-proxies requests via `http-proxy-middleware`; when omitted, it falls back seamlessly to internal routes.

```mermaid
flowchart LR
    Client["React Spatial Studio\n(Vite :5173)"]
    Gateway["API Gateway\n(server :5000)"]
    Auth["Auth Service\n(services/auth-service :5002)"]
    Url["URL Service\n(services/url-service :5001)"]
    Redis[("Redis :6379\nCache (TTL 1h)")]
    DB[("MySQL / TiDB\nusers & urls")]

    Client -->|"HTTP + Bearer JWT"| Gateway
    Gateway -->|"/api/auth/*, /auth/*"| Auth
    Gateway -->|"/shorten, /my-links, /stats/*, /:code"| Url
    Auth -->|"users table"| DB
    Url -->|"urls table"| DB
    Url <-->|"Cache-Aside & Invalidation"| Redis
```

---

## Features

- **Spatial Studio UI (`client/`)**
  - Interactive Bento workspace with **Daylight Paper** & **Dark Obsidian** themes (`linkrTheme` persisted in `localStorage`)
  - Global **Command Palette** (`Ctrl+K` / `⌘K`) to navigate views, toggle theme, open auth, or search/copy links
  - Mobile-first layout with a floating bottom navigation dock and slide-up **Link Inspector** drawer
  - Live **System Blueprint** view tracing how requests move through Gateway, Auth, URL, Redis, and MySQL
  - Client-side **QR Code** generation & PNG download (`qrcode`) + interactive Three.js wireframe backdrop
- **URL Shortening & Redirects (`services/url-service/`)**
  - Anonymous or authenticated link creation (`POST /shorten` via `optionalProtect`)
  - Custom slug validation (`3–50` alphanumeric/hyphen/underscore chars, `409` on conflict) or random short code generation
  - **Redis cache-aside** (`url:{code}`, 1-hour TTL) with automatic MySQL fallback when Redis is offline and cache purge on delete
  - Per-user link management (`GET /my-links`, `DELETE /my-links/:id`) and global platform counters (`/stats/shortened`, `/stats/clicks`)
- **Stateless Auth (`services/auth-service/`)**
  - Owns the `users` table with `bcryptjs` password hashing and JWT token signing (`jsonwebtoken`)
  - Downstream `url-service` verifies Bearer tokens statelessly using the shared `JWT_SECRET`
- **Keep-Alive Health Fan-Out (`server/app.js`)**
  - `GET /health` pings both `AUTH_SERVICE_URL/health` and `URL_SERVICE_URL/health` in parallel so a single external cron job can monitor and keep all three services awake

---

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS v4, Three.js, Lucide Icons, `qrcode`
- **Backend & Gateway:** Node.js (`22.x`), Express 5, `http-proxy-middleware`, `jsonwebtoken`, `bcryptjs`
- **Data & Caching:** MySQL / TiDB (`mysql2/promise` with TLS), Redis (`redis`)
- **Monorepo Tooling:** npm workspaces + `concurrently` + `nodemon`

---

## Project Structure

```text
Linkr/
├── client/                  # React + Vite + Three.js frontend (:5173)
├── server/                  # API Gateway / monolith fallback (:5000)
├── services/
│   ├── auth-service/        # Standalone Auth microservice (:5002)
│   └── url-service/         # Standalone URL microservice (:5001)
└── package.json             # Root npm workspaces & dev orchestration
```

---

## Local Setup

### 1) Prerequisites

- **Node.js `22.x`**
- **MySQL / TiDB** database with `users` and `urls` tables
- **Redis** (optional—services start in MySQL fallback mode if Redis is offline):
  ```bash
  docker run --name urlshortener-redis -p 6379:6379 -d redis
  ```

### 2) Install Dependencies

From the `Linkr/` root directory:

```bash
npm install
```

### 3) Configure Environment Variables

**`services/auth-service/.env`**
```env
PORT=5002
DB_HOST=your_database_host
DB_USER=your_database_user
DB_PASS=your_database_password
DB_NAME=your_database_name
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
```

**`services/url-service/.env`**
```env
PORT=5001
DB_HOST=your_database_host
DB_USER=your_database_user
DB_PASS=your_database_password
DB_NAME=your_database_name
JWT_SECRET=your_jwt_secret_key
REDIS_URL=redis://localhost:6379
```

**`server/.env`**
```env
PORT=5000
AUTH_SERVICE_URL=http://localhost:5002
URL_SERVICE_URL=http://localhost:5001
DB_HOST=your_database_host
DB_USER=your_database_user
DB_PASS=your_database_password
DB_NAME=your_database_name
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d
REDIS_URL=redis://localhost:6379
```

> Leave `AUTH_SERVICE_URL` and `URL_SERVICE_URL` unset in `server/.env` to run `server/` in standalone monolith mode.

**`client/.env`**
```env
VITE_API_BASE_URL=http://localhost:5000
```

### 4) Run Locally

Start all 4 workspaces (`auth-service`, `url-service`, `server`, `client`) together:

```bash
npm run dev
```

Or run individual workspaces:

```bash
npm run dev:auth      # Auth Service on :5002
npm run dev:url       # URL Service on :5001
npm run dev:gateway   # API Gateway on :5000
npm run dev:client    # React Client on :5173
```

Build the production frontend:

```bash
npm run build
```

---

## API Endpoints (via Gateway `:5000`)

| Method & Path | Auth | Service | Description |
| :--- | :--- | :--- | :--- |
| `GET /health` | Public | Gateway | Aggregated health check (pings Auth & URL services) |
| `POST /api/auth/signup` | Public | Auth | Register user and issue JWT (also `/auth/signup`) |
| `POST /api/auth/login` | Public | Auth | Authenticate user and issue JWT (also `/auth/login`) |
| `GET /api/auth/me` | Bearer | Auth | Return authenticated user profile (also `/auth/me`) |
| `POST /api/auth/verify` | Bearer | Auth | Verify JWT against Auth Service (also `/auth/verify`) |
| `POST /shorten` | Optional Bearer | URL | Create short URL with optional `custom_code` |
| `GET /my-links` | Bearer | URL | List signed-in user's links & total clicks |
| `DELETE /my-links/:id` | Bearer | URL | Delete user-owned link & purge Redis cache |
| `GET /stats/shortened` | Public | URL | Total shortened links across platform |
| `GET /stats/clicks` | Public | URL | Total redirect clicks across platform |
| `GET /:code` | Public | URL | Resolve short code (Redis -> MySQL), increment clicks, `302` redirect |
