<div align="center">

# 🐦 Phatter

**A full-stack Twitter/X clone built with modern web technologies**

### 🚀 [Live Demo Application](https://phatter-ngocphat003.vercel.app) · [📡 API Health Status](https://phatter-api.onrender.com/api/health)

[![Vercel](https://img.shields.io/badge/Vercel-Live%20App-black?style=for-the-badge&logo=vercel)](https://phatter-ngocphat003.vercel.app)
[![Render](https://img.shields.io/badge/Render-Live%20API-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://phatter-api.onrender.com)
[![Neon](https://img.shields.io/badge/NeonDB-Serverless%20Postgres-00E599?style=for-the-badge&logo=postgresql&logoColor=black)](https://neon.tech)
[![CI](https://github.com/NgocPhat003/Phatter/actions/workflows/ci.yml/badge.svg)](https://github.com/NgocPhat003/Phatter/actions/workflows/ci.yml)

<br/>

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-5-000000?style=flat&logo=express&logoColor=white)](https://expressjs.com)
[![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?style=flat&logo=socket.io)](https://socket.io)
[![Prisma](https://img.shields.io/badge/Prisma-8-2D3748?style=flat&logo=prisma)](https://www.prisma.io)
[![Zod](https://img.shields.io/badge/Zod-4-3068b7?style=flat&logo=zod&logoColor=white)](https://zod.dev)
[![React Hook Form](https://img.shields.io/badge/React%20Hook%20Form-7-EC5990?style=flat&logo=reacthookform&logoColor=white)](https://react-hook-form.com)
[![Zustand](https://img.shields.io/badge/Zustand-5-orange?style=flat)](https://zustand-demo.pmnd.rs)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite)](https://vite.dev)
[![PNPM](https://img.shields.io/badge/pnpm-Workspaces-F69220?style=flat&logo=pnpm&logoColor=white)](https://pnpm.io)

[Live Demo](#-live-demo--demo-accounts) · [Quality Engineering](#-quality-engineering--test-automation) · [Features](#-features) · [Architecture](#-architecture) · [Getting Started](#-getting-started) · [API Reference](#-api-reference)

</div>

---

## 🧪 Quality Engineering & Test Automation

Phatter is tested across the full test pyramid, and every layer runs automatically in CI on each pull request.

```
                ┌───────────────────────────┐
                │  Performance · Grafana k6 │  smoke · 50-VU load · auth spike, with p95/p99 SLAs
              ┌─┴───────────────────────────┴─┐
              │  E2E · Playwright (OOP POM)   │  Chromium desktop + Pixel 5 mobile, two-browser real-time chat
            ┌─┴───────────────────────────────┴─┐
            │  API contracts · SQL integrity    │  Playwright APIRequestContext · raw SQL on PostgreSQL 16
          ┌─┴───────────────────────────────────┴─┐
          │  Unit & integration · Vitest          │  Zod schemas, JWT/SHA-256, middleware, CORS, stores
          └───────────────────────────────────────┘
```

| Layer | Tooling | Tests | Highlights |
|---|---|---|---|
| Unit + mocked integration | Vitest, Supertest, Testing Library | 106 | shared Zod schemas, token crypto, security config, socket lifecycle |
| SQL integrity | Vitest + `pg` on real PostgreSQL | 19 | `23505` / `23503` / `23502`, cascade graphs, token-family revocation; each test rolled back |
| API contracts | Playwright `APIRequestContext` | 13 | cookie flags, refresh-token **replay detection**, 403 ownership, CORS boundary, no user enumeration |
| E2E UI | Playwright Page Object Model | 19 × 2 viewports | cold-start shield via `page.route()`, ConfirmModal, history sync, **two-browser Socket.io chat** |
| Performance | Grafana k6 | 3 scripts | staged VUs, custom `Trend`/`Rate` metrics, CI-failing thresholds |

**Framework design (`tests/e2e`):** an abstract `BasePage` is extended by `LoginPage`, `FeedPage` and `MessagesPage`. Pages are composed from component objects (`SidebarNav`, `PostCard`, `ConfirmDialog`). Fixtures from `test.extend` inject dependencies, and a typed `ApiClient` seeds data API-first. A `setup` project persists auth with `storageState`. Every test creates its own users, so the suite runs fully in parallel.

**Bugs this suite has found and fixed:** a same-second refresh-token collision that made login return 500, Socket.io connections being force-closed by a duplicate CONNECT, messages sent over the HTTP fallback not arriving in real time, an over-broad CORS allowlist, and a mock-OAuth backdoor in production. Each fix has a regression test that fails without it. See the [Defect Log](docs/qa/DEFECT_LOG.md).

📄 [Master Test Plan](docs/qa/TEST_PLAN.md) · 🧭 [Traceability Matrix](docs/qa/TEST_CASES.md) ([CSV](docs/qa/test-cases.csv)) · 🐞 [Defect Log & RCA](docs/qa/DEFECT_LOG.md) · ⚡ [Performance guide](tests/performance/README.md)

```bash
pnpm test        # Vitest (offline, ~10s)
pnpm test:db     # SQL integrity, needs TEST_DATABASE_URL
pnpm test:e2e    # Playwright API + desktop + mobile (stack running)
```

---

## 🌐 Live Demo & Demo Accounts

The full-stack application is live and hosted with automatic CI/CD:
- **Client (Frontend)**: [https://phatter-ngocphat003.vercel.app](https://phatter-ngocphat003.vercel.app)
- **Server (Backend API)**: [https://phatter-api.onrender.com](https://phatter-api.onrender.com)

### Quick Test Credentials
You can test the application instantly with the **Guest Sandbox** (no account required) or with pre-seeded demo accounts:

| Username | Email | Password | Role |
|---|---|---|---|
| `sarah_dev` | `sarah@phatter.com` | `password123` | Software Engineer |
| `alexchen` | `alex@phatter.com` | `password123` | Full-stack Dev |
| `elena_ai` | `elena@phatter.com` | `password123` | AI Researcher |
| `marcus_b` | `marcus@phatter.com` | `password123` | Product Designer |
| *Guest Sandbox* | *N/A* | *N/A* | Instant Sandbox (One-Click) |

*(Note: Free-tier Render web services spin down after inactivity. If the first request takes ~30s, the instance is waking up).*

---

## ✨ Features

### 🛡️ End-to-End Type Safety & Shared Validation
- **Isomorphic Shared Package (`@project-phatter/validation`)** — single source of truth for domain schemas consumed by both frontend forms and backend controllers
- **Separation of Wire Schemas vs. Form DTOs** — client forms extend core schemas (e.g., adding `confirmPassword` equality checks) while sending clean, stripped payloads to the API
- **High-Performance Form Management** — powered by **React Hook Form** with `@hookform/resolvers/zod`, eliminating keystroke re-renders via uncontrolled inputs and native DOM refs
- **Fail-Fast Server Environment Validation** — the Express server parses all environment variables on boot via Zod, halting immediately with clear diagnostics if configurations are missing or weak
- **Standardized Error Formatting** — centralized Express error middleware translates `ZodError` issues into structured `{ status, message, errors: [{ field, message }] }` responses

### 🔐 Security-First Authentication
- **Dual-Token System** — short-lived Access Tokens (15 min) + long-lived Refresh Tokens (7 days) stored in `HttpOnly` cookies to protect against XSS
- **Refresh Token Rotation (RTR)** — every `/refresh` call issues a brand-new token and invalidates the previous one
- **Replay Attack Detection** — reusing a rotated token triggers full session-family revocation across all devices
- **SHA-256 Token Hashing** — raw tokens are never stored in the database, only their hashes
- **Axios 401 Interceptor** with mutex lock — silently refreshes tokens in the background and retries queued requests
- **Cross-Domain Cookie Support** — configured with `sameSite: "none"` and `secure: true` to support decoupled deployments (Vercel ↔ Render)

### 🌐 OAuth 2.0 Social Login
- **GitHub** and **Google** OAuth flows with dynamic callback derivation
- Auto-generated unique usernames for social accounts
- Development Mock-OAuth bypass for rapid testing (disabled in production unless `ENABLE_MOCK_OAUTH=true`)

### 🏠 Feeds & Posts
- **Global feed** (all posts) and **Following feed** (only followed users)
- Create posts with optional image uploads via **Cloudinary**
- Sort by newest or trending
- Auto-extract **#hashtags** on post creation

### 🏷️ Hashtag System
- Trending hashtags sidebar with post counts
- Dedicated hashtag pages (`/hashtags/:tag`) filtering posts by tag

### 💬 Real-Time Direct Messages
- WebSocket-powered chat via **Socket.io**
- Typing indicators, read receipts, and online presence indicators
- Unread message badge count

### 🔔 Notifications
- In-app notifications for: likes, comments, replies, and follows
- Real-time delivery via Socket.io
- Unread notification count badge

### 👥 Social Graph
- Follow / Unfollow users
- Follower & Following counts on profiles
- User directory

### 🔖 Bookmarks
- Save posts to your personal bookmark collection

### 💭 Comments & Replies
- Nested comment threads (replies to replies)

### 🖼️ Profiles
- Editable bio and profile picture
- Per-user post history

### 🎭 Guest Sandbox
- Try the app without signing up — no account required

### ⚡ Atmospheric Shield & Cold-Start Interceptor
- **Frame-Zero Shield HUD** — intercepts view on first paint inside `main.tsx` while free-tier cloud containers wake from idle sleep
- **Active Probe Loop** — pings lightweight `/api/status` route every 3s with live telemetry, radar sweep animation, and transparent architectural notices for recruiters
- **Lazy Router Delay** — holds React Router and initial session loaders dormant in memory until the server confirms a clean 200 OK, eliminating 502/504 connection drops and broken auth states

---

## 🏗️ Architecture

```
Phatter/                        ← PNPM Monorepo
├── apps/
│   ├── client/                 ← React 19 + Vite (Frontend, hosted on Vercel)
│   └── server/                 ← Express 5 + Socket.io (Backend API, hosted on Render)
├── packages/
│   ├── db/                     ← Prisma 8 client + schema (NeonDB PostgreSQL)
│   └── validation/             ← Isomorphic Zod domain schemas (shared)
```

### Frontend (`apps/client`)
```
src/
├── features/           ← Feature-sliced architecture
│   ├── posts/
│   ├── messages/
│   ├── notifications/
│   ├── hashtags/
│   ├── follows/
│   ├── bookmarks/
│   └── users/
├── store/              ← Zustand global state
│   ├── useAuthStore.ts
│   ├── useNotificationStore.ts
│   └── usePostStore.ts
├── layouts/            ← MainLayout, sidebar, nav
├── routes/             ← Page-level route components (Login with React Hook Form)
├── lib/                ← Axios instance with interceptor, socket setup
└── hooks/              ← Custom React hooks
```

### Backend (`apps/server`)
```
src/
├── modules/            ← Feature-based API modules
│   ├── auth/           ← Register, Login, OAuth, Refresh, Logout
│   ├── posts/          ← CRUD, feed queries, hashtag extraction
│   ├── comments/       ← Nested comment threads
│   ├── likes/
│   ├── bookmarks/
│   ├── follows/
│   ├── users/          ← Profile, directory
│   ├── messages/       ← DM persistence, conversation list & Socket.io engine
│   ├── notifications/  ← Fan-out on write
│   └── uploads/        ← Cloudinary integration
└── shared/
    ├── config/         ← Fail-fast env.ts, cors.ts (exact-match allowlist), jwt.config.ts, cloudinary.config.ts
    ├── errors/         ← toAppError.ts (ZodError to structured response)
    ├── middleware/     ← auth.middleware.ts, errorHandler.ts, validate.middleware.ts
    └── utils/          ← tokens.util.ts, jwt.util.ts
```

### Shared Validation Package (`packages/validation`)
```
packages/validation/src/
├── auth.ts             ← LoginSchema, RegisterSchema, RegisterFormSchema (confirmPassword)
├── posts.ts            ← CreatePostSchema, CreateCommentSchema
├── messages.ts         ← SendMessageSchema
├── users.ts            ← UserProfileSchema (Cloudinary URL regex check)
├── common.ts           ← PaginationQuerySchema, positiveIntFromString
└── index.ts            ← Public barrel export
```

### Database Schema (PostgreSQL via NeonDB)

```
User ──< Post ──< Comment (self-referential, nested)
     ──< Like
     ──< Bookmark
     ──< DirectMessage (sender / receiver)
     ──< Notification (recipient / actor)
     ──< Follows (self-referential mesh)
     ──< RefreshToken   ← RTR sessions with family tracking
Post ──< PostTag >── Tag
```

---

## 🛡️ Auth & Validation Flow

```
   ┌─────────────────────────────────────────────────────────────┐
   │                 Vercel Client (React 19)                    │
   │  React Hook Form + zodResolver(RegisterFormSchema)          │
   │  (Instant client-side feedback + confirmPassword check)     │
   └──────────────────────────────┬──────────────────────────────┘
                                  │ POST (clean payload only)
                                  ▼
   ┌─────────────────────────────────────────────────────────────┐
   │                 Render Server (Express 5)                   │
   │  env.ts (Fail-fast boot validation of secrets & DB URL)     │
   │  auth.controller -> RegisterSchema.safeParse(req.body)      │
   │  errorHandler -> formats ZodError into structured JSON      │
   └──────────────────────────────┬──────────────────────────────┘
                                  │
          ┌──────── 200 OK ───────┤ ──── 401 ────────────────────┐
          ▼                       ▼                              ▼
    Protected Route       Cross-Domain Cookies        POST /api/auth/refresh
    (Access Token 15m)    sameSite: "none", secure    Verify hash(RT) & Rotate
```

**Replay Attack Protection:** If a stolen/rotated token is replayed, the entire token family (all sessions) is revoked immediately.

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) v20+
- [pnpm](https://pnpm.io) v9+ (`npm install -g pnpm`)
- A [NeonDB](https://neon.tech) PostgreSQL database (free tier works)
- A [Cloudinary](https://cloudinary.com) account for image uploads (free tier works)

### 1. Clone & Install

```bash
git clone https://github.com/NgocPhat003/Phatter.git
cd Phatter
pnpm install
```

### 2. Configure Environment Variables

Copy the example env files and fill in your credentials:

```bash
cp apps/server/.env.example apps/server/.env
cp apps/client/.env.example apps/client/.env
```

**`apps/server/.env`**

```env
# Database
DATABASE_URL="postgresql://user:password@your-neon-host/phatter?sslmode=require"

# JWT secrets (generate each with: openssl rand -hex 32)
# Production refuses to boot if they are missing, < 32 chars, or identical.
JWT_SECRET="your-access-token-secret"
JWT_REFRESH_SECRET="your-refresh-token-secret"

# Cloudinary
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"

# OAuth — GitHub
GITHUB_CLIENT_ID="your-github-client-id"
GITHUB_CLIENT_SECRET="your-github-client-secret"

# OAuth — Google
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
# Callback URLs are derived from SERVER_URL (or the request host): <SERVER_URL>/api/auth/{github,google}/callback
SERVER_URL=""

# App
CLIENT_ORIGIN="http://localhost:5173"
CORS_EXTRA_ORIGINS=""          # comma-separated exact origins, e.g. Vercel preview URLs
ENABLE_MOCK_OAUTH="false"      # mock social login is always on outside production
PORT=3000
```

**`apps/client/.env`**

```env
VITE_SERVER_URL="http://localhost:3000"
```

### 3. Create the Database Schema

```bash
# Empty database: create every table from the Prisma 8 contract and sign it
pnpm --filter phatter-db db:init

# Existing database: apply contract changes
pnpm --filter phatter-db db:update
```

> Prisma 8 has no `prisma db push`; use `db init` / `db update` instead.

### 4. Run the Development Server

```bash
pnpm dev
```

This starts both the client (`http://localhost:5173`) and server (`http://localhost:3000`) in parallel.

---

## 📡 API Reference

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/auth/register` | Create a new account | — |
| `POST` | `/api/auth/login` | Login with email + password | — |
| `POST` | `/api/auth/refresh` | Rotate refresh token, issue new access token | RT cookie |
| `POST` | `/api/auth/guest` | Create a guest sandbox session | — |
| `GET` | `/api/auth/me` | Current user | AT |
| `POST` | `/api/auth/logout` | Revoke session | RT cookie |
| `GET` | `/api/auth/github` | Start GitHub OAuth flow | — |
| `GET` | `/api/auth/google` | Start Google OAuth flow | — |
| `GET` | `/api/posts` | Feed (`?feed=following`, `?sort=`, `?tag=`) | optional |
| `POST` | `/api/posts` | Create a post | AT |
| `DELETE` | `/api/posts/:id` | Delete own post | AT |
| `GET` | `/api/posts/hashtags/trending` | Trending hashtags | — |
| `GET` | `/api/comments/:postId` | Comments for a post | optional |
| `POST` | `/api/comments/:postId` | Add a comment or reply | AT |
| `DELETE` | `/api/comments/:commentId` | Delete own comment | AT |
| `POST` | `/api/likes/:postId` | Like / unlike a post | AT |
| `GET` | `/api/bookmarks` | Bookmarked posts | AT |
| `POST` | `/api/bookmarks/:postId` | Bookmark / unbookmark a post | AT |
| `GET` | `/api/users` | User directory | optional |
| `GET` | `/api/users/:username` | User profile | optional |
| `PATCH` | `/api/users/me` | Update own profile | AT |
| `POST` / `DELETE` | `/api/follows/:username` | Follow / unfollow a user | AT |
| `GET` | `/api/follows/:username/followers` · `/following` | Follow lists | optional |
| `GET` | `/api/messages/conversations` | Conversation list | AT |
| `GET` / `POST` | `/api/messages/:partnerId` | DM history / send (HTTP fallback) | AT |
| `GET` | `/api/notifications` · `/unread-count` | Notifications | AT |
| `POST` | `/api/notifications/mark-read` | Mark notifications read | AT |
| `POST` | `/api/uploads` | Upload image to Cloudinary (`image` field) | AT |
| `GET` | `/api/status` · `/api/health` | Liveness (no DB) · DB health | — |

*AT = Access Token (via cookie) · RT = Refresh Token (via cookie) · optional = works signed-out, personalised when signed-in*

---

## 🧰 Tech Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend Framework** | React 19 | Feature-sliced architecture |
| **Build Tool** | Vite 8 | Fast HMR & bundling |
| **Language** | TypeScript 5+ | End-to-end strict typing |
| **Routing** | React Router v7 | URL-synced client routing with SPA rewrites |
| **Form Management** | React Hook Form 7 | High performance, zero keystroke re-renders |
| **State Management** | Zustand 5 | Auth, post, and notification stores |
| **Styling** | CSS Modules | Modular component styling |
| **HTTP Client** | Axios | Interceptor with mutex for silent token rotation |
| **Real-time** | Socket.io 4 | WebSockets for messaging & presence |
| **Icons** | Lucide React | Modern feather-based SVG icons |
| **Backend Framework** | Express 5 | REST API + centralized error handling |
| **Runtime** | Node.js 20+ | `tsx` TypeScript runtime |
| **ORM** | Prisma 8 | Neon PostgreSQL driver |
| **Database** | PostgreSQL | Hosted on NeonDB serverless |
| **Schema Validation** | Zod (`@project-phatter/validation`) | Shared isomorphic workspace package |
| **Auth** | JWT + bcryptjs | Dual-token with RTR & session family revocation |
| **File Uploads** | Multer + Cloudinary | Cloud image storage |
| **Monorepo** | PNPM Workspaces | Shared packages (`db`, `validation`) |
| **Frontend Deployment** | Vercel | Global Edge CDN with continuous deployment |
| **Backend Deployment** | Render | Managed Node web service with WebSocket support |

---

## 📁 Project Structure

```
Phatter/
├── apps/
│   ├── client/                 # React frontend
│   │   ├── src/
│   │   │   ├── features/       # Domain-driven feature modules
│   │   │   ├── store/          # Zustand stores
│   │   │   ├── layouts/        # Shell components
│   │   │   ├── routes/         # Page components
│   │   │   ├── lib/            # Axios, socket setup
│   │   │   ├── hooks/          # Custom hooks
│   │   │   └── types/          # Shared TS types
│   │   ├── vercel.json         # SPA route rewrites for Vercel
│   │   └── vite.config.ts
│   └── server/
│       └── src/
│           ├── modules/        # Feature-based API modules
│           └── shared/         # Config (env), errors, middleware, utils
├── packages/
│   ├── db/                     # Prisma schema + client
│   └── validation/             # Modular Zod schemas & form DTOs
├── tests/
│   ├── e2e/                    # Playwright OOP framework: pages, components, fixtures, API client, specs
│   └── performance/            # Grafana k6 smoke / load / stress scripts
├── docs/qa/                    # Test plan, RTM (MD + CSV), defect log & RCA
├── .github/                    # CI + performance workflows, bug report & PR templates
├── render.yaml                 # Render Blueprint for backend deployment
├── pnpm-workspace.yaml
└── package.json
```

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'feat: add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 👤 Author

**NgocPhat003** · [GitHub](https://github.com/NgocPhat003)

---

<div align="center">
  <sub>Built with ❤️ as a portfolio project</sub>
</div>
