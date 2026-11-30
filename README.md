# CHANAKYA — The Autonomous Negotiation Council

**Seven Minds. One Verified Deal.**

CHANAKYA is a multi-agent autonomous AI negotiation platform that pairs seven specialized advisory intelligence modules with a deterministic `Decimal.js` pricing kernel, an Action Control Plane, an independent verifier, and a single-use authorization registry.

---

## Architecture Overview

1. **Untrusted Buyer Input** — Raw buyer messages and offers enter strictly through KAVACH.
2. **Advisory Intelligence (The Seven-Agent Council)**:
   - **KAVACH**: Input sanitization, prompt-injection defense, and unverified claim isolation.
   - **DRISHTI**: Willingness-to-pay estimation and bargaining pattern recognition.
   - **ARTHA**: Stock-checked bundle synthesis and margin-preserving alternatives.
   - **SANDHI**: Round-horizon tracking and terminal action timing.
   - **NITI**: Strategy selection (`hold`, `small_concession`, `moderate_concession`, `counter_with_value`, `final_offer`, `accept`).
   - **MANTHAN**: Optional bounded counterfactual lookahead with deterministic fallback on compute timeout.
   - **TARKA**: Adversarial critique challenging weak assumptions and unverified buyer claims.
3. **Trusted Authority**:
   - **Agent Action Control Plane** (`src/lib/engine/control-plane.ts`) — Strict per-agent allowlist enforcement.
   - **Pricing Kernel** (`src/lib/engine/pricing-kernel.ts`) — Exact `Decimal.js` monetary arithmetic.
   - **Independent Verifier** (`src/lib/engine/verifier.ts`) — Separate policy compliance verification.
   - **Single-Use Authorization Registry** (`src/lib/store/index.ts`) — Prevents quote replay or stale reuse.
4. **Controlled Output**:
   - **Controlled Response Gateway** (`src/lib/engine/gateway.ts`) — Strips internal ceilings/costs and logs audit trails.

---

## Setup & Running Locally

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

### Sandbox Demo Access
- Visit `/signin` and use **Enter Sandbox Demo** to issue a signed server-side demo session (`demo@chanakya.ai`) without client-embedded credentials.
- Set `CHANAKYA_DISABLE_DEMO=true` to disable one-click demo access.

### Production Build & Automated Tests

```bash
npm run lint
npm test
npm run build
npm run start
```

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `CHANAKYA_AUTH_SECRET` | Optional | Prototype fallback key | HMAC-SHA256 signing secret for HTTP-only session cookies (`chanakya_session_token`). Set a strong random secret in any shared deployment (and match it across Vercel and Render when proxying). |
| `CHANAKYA_DISABLE_DEMO` | Optional | Unset (`false`) | Set to `true` to disable server-issued one-click demo sessions on `POST /api/auth/signin`. |
| `RENDER_BACKEND_URL` | Optional | Unset | Set **only on Vercel** (e.g., `https://chanakya-e40s.onrender.com`) to proxy `/api/:path*` requests via Next.js `beforeFiles` rewrites while preserving same-origin session cookies. Skipped automatically on Render (`RENDER=true`). |

---

## Routes

### Public Routes
- `/` — Cinematic 3D Negotiation Core landing experience (redirects authenticated users to `/app`)
- `/features` — Interactive exploration of 10 platform capabilities
- `/architecture` — Interactive 4-trust-zone system architecture & component inspector
- `/security` — Zero-trust model, permission matrix, and live prompt-injection test console
- `/signin`, `/signup`, `/forgot-password` — Prototype authentication pages

### Protected Workspace (`/app/*`)
- `/app` — Executive Command Center
- `/app/requests/new` — Negotiation request builder
- `/app/negotiations` & `/app/negotiations/[id]` — Live 3-panel Negotiation Workspace
- `/app/agent-council` — 3D Agent Council & Council Debate inspector
- `/app/simulation` — Multi-preset Simulation Lab & comparative mode
- `/app/catalog` — Enterprise Product Catalog
- `/app/policies` — View/Edit Policy Center
- `/app/security` — Security Operations Center & replay testing
- `/app/audit` — Filterable Audit Trail with JSON / buyer-safe CSV exports
- `/app/analytics` — Recharts operational analytics
- `/app/settings` — Operator preferences (theme, reduced motion, workspace defaults)

---

## Prototype Limitations

- **Prototype Demo Authentication & Persistence:** Uses HMAC-signed HTTP-only session cookies in Next.js (`src/proxy.ts` + `/api/auth/*`) and client `localStorage` for workspace negotiation history, audit logs, and synthetic catalog data rather than an external PostgreSQL database.
- **Synthetic Policy Engine:** Pricing rules and synthetic SKUs are demonstration adapters (`SEED_PRODUCTS` and `DEFAULT_POLICY`) and do not claim equivalence to official competition evaluator scripts (`harness.py`, `store.csv`, `policy.json`), though the gateway/policy boundary is structured cleanly for future adapter replacement.
- **Simulation Persona Models:** Buyer personas (`cooperative`, `hard_bargainer`, `aggressive`, `manipulative`) and comparative runs reflect local synthetic deterministic simulation logic, not official benchmark results.
