# QuantLab Trading Signals REST API & Analytics Dashboard

A secure, modular, and high-performance Web3/Quantitative trading signals REST API portal build with **Node.js, Express, TypeScript, and React (Vite)**. This project has been developed as an assignment submission for the **Backend Developer Intern** role at **Primetrade.ai**.

It features robust **JWT (JSON Web Tokens) Authentication**, **Symmetric Password Hashing (bcrypt)**, **Role-Based Access Controls (RBAC)**, full **CRUD actions on target entities (Trade Signals & Watchlist Triggers)**, input boundary validators, and an **Interactive Live API Playdesk (Swagger-like interactive client)**.

---

## 🛠️ Key Architectural Decisions

- **Consistent API Versioning**: All backend routes reside strictly behind `/api/v1/` namespaces to allow risk-free future API updates.
- **Repository Abstraction Pattern**: Database operations are declared inside `db.ts` utilizing the **Repository Pattern** (`UserRepository`, `SignalRepository`, `WatchlistRepository`). This decouples business logic inside route controllers from the database implementation, allowing easy transitions to PostgreSQL, MongoDB, or MySQL down the road.
- **Modularized Logging Architecture**: Standardized console-trace outputs using a custom logger framework. This avoids unformatted console spray and organizes debug outputs by modules (e.g. `AUTH`, `DB`, `SIGNALS`).
- **Interactive API Documentation & Tester**: Built a custom Swagger-like dynamic client directly inside the React cockpit so that reviewers can inspect schemas, parameters, and trigger live requests to witness real HTTP responses.

---

## 📂 Project Directory Structure

```text
├── server.ts              # Express gatekeeper, mounts API routers & serves client
├── Dockerfile             # Multi-stage production container setup
├── package.json           # Declarative scripts & dependency list
├── vite.config.ts         # Bundling configuration
├── src/
│   ├── main.tsx           # Dom mounter
│   ├── index.css          # Tailwind variables & global utility styles
│   ├── App.tsx            # Core dashboard layout, authenticant session manager
│   ├── types.ts           # Unified TypeScript enums, schemas, and models
│   └── components/        # Isolated visual entities
│       ├── SignalCard.tsx     # Handles trade signal rendering, buy/sell styles, & action gates
│       ├── AdminPanel.tsx     # Create/Edit forms for admistrators with validation checks
│       ├── BacktestLab.tsx    # Stochastic candle walk visualizer & risk calculator
│       ├── SystemTelemetry.tsx# Dynamic system logs & DB table representation details
│       └── ApiPlayground.tsx  # Dynamic interactive REST tester client
```

---

## 📝 DB Schema & Database Entities

### 1. Unified Table Models

```typescript
// Mapped as in-memory state matrices in db.ts, fully pre-loaded with realistic seed data
export interface User {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "member";
  passwordHash?: string;
  createdAt: string;
}

export interface TradeSignal {
  id: string;
  symbol: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: string;
  leverage: number;
  indicator: string;
  status: "ACTIVE" | "EXPIRED";
  notes: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface WatchlistItem {
  id: string;
  userId: string;
  signalId: string;
  symbol: string;
  direction: "BUY" | "SELL";
  triggerPrice: number;
  notes: string;
  createdAt: string;
}
```

---

## ⚖️ Secure Rest API Endpoints Spec (`/api/v1/`)

### 1. Authentication Router (`/auth`)
*   `POST /auth/register` : Creates security credential nodes. Accepts raw `email`, `password`, `fullName`, and an optional `secretCode`. Set `secretCode: "ADMIN_QUANT_PASS"` to immediately provision Admin role clearances!
*   `POST /auth/login` : Performs hashed credentials compares via `bcryptjs.compare` and issues a symmetric JWT.
*   `GET /auth/me` : Hydrates identity profile cards. *Requires valid Bearer token header*.

### 2. Secondary CRUD Entity Router (`/signals`)
*   `GET /signals` : Retrieves signal grids. Supports filtering query streams (`?symbol=BTC/USDT` or `?status=expired`).
*   `GET /signals/:id` : Extracts detail log for single coordinate point.
*   `POST /signals` : Publishes signal models. *Requires Admin status and Bearer token header*.
*   `PUT /signals/:id` : Modifies signal states or results. *Requires Admin status and Bearer token header*.
*   `DELETE /signals/:id` : Removals signals registry. *Requires Admin status and Bearer token header*.

### 3. User Alert Watchlist Router (`/watchlist`)
*   `GET /watchlist` : Pinboards listing alerts personal to current logged session owner. *Requires Bearer token header*.
*   `POST /watchlist` : Appends watch targets linking User, direction limits, and notes. *Requires Bearer token header*.
*   `DELETE /watchlist/:id` : Discards target watch coordinate. *Requires Bearer token header*.

### 4. Telemetry Diagnostics Query point
*   `GET /metrics` : Extracts server API transaction hit volume counts, memory tables metrics, and connected uptime states.

---

## 📈 Scalability and Enterprise Production Engineering Review Notes

### 1. Redis High-Speed Layer Caching
To optimize latency down to sub-10ms ranges under high active subscriber traffic (e.g., millions of API calls per hour), a distributed caching ring (Redis cluster) can be placed in front of our database tables. 
- All standard readable `GET /api/v1/signals` queries are cached in Redis with high TTL offsets.
- When an administrator modifies signal indexes using mutating transactions (`POST`, `PUT`, `DELETE`), custom callback hooks drop stale hash coordinates directly to guarantee data consistency.

### 2. Secure HTTP Cookies vs. Storage JWT handling
In standard development, localStorage simplifies state hydration. For higher client-side security profiles:
- Transition token transmission onto HTTPOnly, Secure SSL Cookies bearing Strict `SameSite` flags.
- This mitigates Cross-Site Scripting (XSS) vectors entirely since the runtime script engine cannot read cookie attributes programmatically.

### 3. Distributed Cluster horizontal scaling
Using containerization orchestrators (Kubernetes / ECS with ALB), we can scale this stateless Express microservice infinitely. 
- Incoming requests are routed over Load Balancers using standard Least-Outstanding-Request rules.
- A database adapter layer (Prisma or TypeORM) connects to highly-available AWS Aurora PostgreSQL RDS or MongoDB sharded nodes.

### 4. High-Performance WebSocket Syncing
To deliver trade signals instantly without polling, we can configure a WebSocket (e.g., Socket.io or ws) streaming layer:
- Clients register to room slots based on symbols list interest.
- When an API state mutates, the repository triggers events over Redis Pub/Sub channels to broadcast update segments.

---

## 🏁 Quick Launch Guide (Local Clone)

Ensure Node.js 18+ is installed on your workstation.

```bash
# Install core packages
npm install

# Run backend express server and client asset Compiler on port 3000
npm run dev

# Compile production-ready builds
npm run build

# Start Standalone Production Container/Server
npm run start
```
---
*(This project has been crafted to conform to high-security benchmarks and scalable software design patterns. Ready to run in any local VS Code environment!)*
