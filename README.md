# CareSync — Telehealth & Specialist Booking Platform

CareSync is a full-stack, role-based telehealth platform where patients find verified specialists, book in-person or video consultations, pay securely, and manage their care journey. Doctors (operators) run their clinics, schedules, and patient queues, while administrators verify licences, manage users, and audit every transaction.

Built as a single **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4** application with **MongoDB/Mongoose**, **JWT httpOnly cookie sessions**, **SSLCommerz** payments (with a built-in sandbox fallback), an **AI Health Assistant**, and downloadable **PDF invoices & prescriptions**.

| | |
|---|---|
| **Project** | CareSync |
| **Live URL** | https://caresync-client-three.vercel.app |
| **Stack** | Next.js 15.5, React 19, TypeScript, Tailwind CSS v4, MongoDB + Mongoose, Jose JWT, SSLCommerz, Gemini / OpenAI-compatible AI (optional), ImgBB (optional), Recharts, jsPDF |
| **Demo password** | All seeded accounts follow the password policy (6+ chars, upper + lower case) |

---

## Demo Accounts

| Role | Name | Email | Password | Dashboard |
|---|---|---|---|---|
| **Admin** | Shahriar Kabir | `admin@caresync.health` | `Admin@123` | `/dashboard/admin` |
| **Doctor (Operator)** | Dr. Ayesha Rahman | `ayesha.rahman@caresync.health` | `Doctor@123` | `/dashboard/operator` |
| **Patient** | Rahim Uddin | `patient@caresync.health` | `Patient@123` | `/dashboard/patient` |

The seed also creates 13 more verified / pending / rejected specialists (all `Doctor@123`) and extra patients (all `Patient@123`) so search, filtering, pagination, verification queues, reviews and analytics have realistic data on first run.

You can also register a new account from `/register` as a **Patient** or **Doctor/Clinic**.

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 26) and npm
- (Optional) A MongoDB connection string — MongoDB Atlas or a local `mongod`
- (Optional) SSLCommerz sandbox credentials, Google OAuth, a Gemini or OpenAI-compatible AI key, ImgBB API key

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
# Windows PowerShell
Copy-Item .env.example .env.local
# macOS / Linux
cp .env.example .env.local
```

Open `.env.local` and set at least `JWT_SECRET` to a long random string. Everything else is optional for local development.

| Variable | Required | Purpose |
|---|---|---|
| `JWT_SECRET` | **Yes (prod)** | Signs HS256 JWT session tokens. A dev-only fallback is used if omitted. |
| `MONGODB_URI` | Prod | MongoDB Atlas / local connection string. |
| `MONGODB_DB` | No | Database name (default `caresync`). |
| `NEXT_PUBLIC_APP_URL` | Prod | Public base URL used for payment callbacks and OAuth redirects. |
| `NEXT_PUBLIC_API_BASE_URL` | No | Optional remote API bridge — origin of a CareSync Express backend. Leave empty (recommended) to use this app's built-in API routes. |
| `AUTO_SEED` | No | Seed demo data automatically when the DB is empty (default `true`). |
| `ALLOW_IN_MEMORY_DB` | No | Set `true` to allow the in-memory dev DB when `NODE_ENV=production` (demos only). |
| `MONGOMS_VERSION` | No | Version of the MongoDB binary used by the in-memory dev DB (default `7.0.24`). |
| `MONGOMS_SYSTEM_BINARY` | No | Path to an existing `mongod` executable to skip any download (keep `MONGOMS_VERSION` equal to its version, e.g. `7.0.24` or `4.4.29`). |
| `SSLCZ_STORE_ID` / `SSLCZ_STORE_PASSWORD` / `SSLCZ_IS_LIVE` | No | Real SSLCommerz sandbox/live payments. Without these, CareSync Sandbox is used. |
| `AI_PROVIDER` | No | `auto` (default), `gemini`, `openai` or `local`. `auto` uses Gemini when `GEMINI_API_KEY` is set, then any OpenAI-compatible provider when `OPENAI_API_KEY` is set, then the built-in triage engine. |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | No | Google Gemini key and model (default `gemini-2.0-flash`) for live AI Health Assistant replies. |
| `API_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` | No | Any OpenAI-compatible endpoint (OpenAI, OpenRouter, Groq, Together, Ollama, LM Studio). Defaults to `https://api.openai.com/v1` and `gpt-4o-mini`. |
| `AI_*` (none set) | No | With no AI keys the assistant still answers using the deterministic CareSync triage engine. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | Enables “Continue with Google”. Authorized redirect URI: `{NEXT_PUBLIC_APP_URL}/api/auth/google/callback`. |
| `IMGBB_API_KEY` | No | Uploads images to ImgBB. Without it — or if ImgBB is unreachable/forbids the upload — images are stored in MongoDB and served at `/api/uploads/[id]`, so uploads always work. |

> **Never commit `.env.local`.** It is already ignored by `.gitignore`; only `.env.example` is tracked.

### 3. Database
**Option A — MongoDB Atlas / local MongoDB (recommended for persistent data):** set `MONGODB_URI` in `.env.local`, then optionally run the seed script:
```bash
npm run seed
```

**Option B — Zero-setup in-memory database (development only):** leave `MONGODB_URI` empty. On first API call (or `npm run seed`), CareSync lazily starts a real `mongodb-memory-server` instance and seeds it automatically. On the first run it downloads a MongoDB binary (~75 MB for `7.0.24`) into `~/.cache/mongodb-binaries`; if you already have a compatible `mongod` executable, point `MONGOMS_SYSTEM_BINARY` at it. The in-memory database is reset whenever the server restarts. In production, the in-memory fallback is disabled unless `ALLOW_IN_MEMORY_DB=true`.

### 4. Run
```bash
npm run dev          # http://localhost:3000
# or
npm run build && npm start
```

Other scripts: `npm run seed`, `npm run typecheck`, `npm run test:api`.

> Run `npm run seed` against a persistent database once before a production/demo deployment so the demo accounts and specialists exist.

---

## Key Features

### Public experience
- **Landing page** with animated mesh hero and doctor search, live featured specialists from the database, department cards, 4-step “How it works”, trust metrics, and a testimonial slider.
- **Find Specialists** (`/doctors`) — compound search: text search, department, consultation mode, max fee, minimum rating, availability, sorting (rating, fee, experience, newest) and pagination.
- **Specialist profile** (`/doctors/[id]`) — verified badge, bio, qualifications, departments, reviews, fee, next available slots and booking panel.
- **Clinics & Departments**, **How It Works**, **About**, and **Contact** (stores tickets, shows hotline, emergency guidance and map).
- **AI Health Assistant** — guided chat that understands free-text symptoms, suggests the right department and specialists, flags emergency symptoms, and offers safe, non-diagnostic guidance.
- **Auth** — Login, Register with role selection and profile photo upload (or image URL / `/public` path), optional Google OAuth, password rule (≥ 6 chars, uppercase + lowercase), JWT stored in an `httpOnly` cookie.
- **Navbar/Footer** — logo, public links, and for logged-in users an avatar + name + role badge menu (Dashboard, Profile Settings, Logout). Dark / light theme toggle persisted across sessions.
- No `alert()`, `confirm()` or `prompt()` anywhere — all feedback uses Sonner toasts and custom modals.

### Patient
- Book a slot (in-person or video); unpaid bookings hold the slot for 20 minutes, then expire.
- Pay online through **SSLCommerz** or the built-in **CareSync Sandbox** checkout (success / failure / cancel simulations), with result pages at `/payment/success`, `/payment/fail`, `/payment/cancel`.
- **Patient dashboard** (`/dashboard/patient`): overview stats, appointment list with status badges, filters and actions (pay now, cancel pending, view details, write a review), payment history with downloadable **PDF receipts**, and a saved-specialists wishlist.
- Cancel unpaid/pending appointments, review completed consultations, download **PDF prescriptions**.
- **Profile settings** (`/profile`): avatar upload (ImgBB when available, otherwise MongoDB-backed `/api/uploads/[id]` storage), name, phone, address, password change.
- Wishlist toggle on specialist cards/profiles.

### Doctor / Clinic Operator
- Apply or update the clinic profile, upload licence document, and resubmit if rejected.
- **Schedule slots**: create, edit and delete slots with quick durations. The doctor ID, clinic name and doctor name are always injected server-side from the session — never trusted from the client. Duplicate/overlapping slots and past times are rejected.
- **Patient queue**: filter/search, scope by today/upcoming/all, see patient details and symptoms, mark attendance, move visits `Pending → In-Progress → Completed`, write consultation notes with an optional attachment, and issue a digital prescription.
- **Analytics** powered by a MongoDB aggregation pipeline (`$match → $group → $project`): total revenue, monthly revenue & consultation volume, average rating, completion rate, charts.
- Dashboard at `/dashboard/operator`.

### Admin
- **Doctor verification**: review pending licence documents in a preview modal, approve or reject with a reason, toggle the “verified” badge, and suspend / reactivate specialists.
- **User management**: search, paginate, change roles (including promoting a patient to doctor, which creates a pending clinic profile), suspend / reactivate accounts — with guards preventing self-demotion or self-suspension.
- **Global analytics**: platform revenue, appointments, patients, doctors, monthly revenue & volume chart, specialty distribution, status breakdown.
- **Departments & categories**: create, rename, describe, recolour or delete platform departments; renaming cascades to every assigned specialist profile, and deletion is blocked while specialists are still assigned.
- **Transaction audit**: every payment with booking reference, transaction ID, gateway, status, patient, doctor and downloadable receipts.
- Dashboard at `/dashboard/admin`.

---

## Technical Challenges & How They Are Solved

### 1. Operator analytics with MongoDB aggregation (`GET /api/analytics/operator`)
`src/app/api/analytics/operator/route.ts` derives the doctor ID from the session (`session.doctorId`, never from the query string) and runs four aggregation pipelines in parallel:
1. **Totals** — `$match` on the doctor’s appointments, `$addFields` to compute earned fees (paid and not cancelled), `$group` for total appointments, revenue, completed/upcoming counts and the set of unique patients, then `$project` to shape the result (including `$size` of unique patients).
2. **Monthly volume & revenue** — `$match` on paid, non-cancelled appointments, `$group` by `YYYY-MM` (`$substrCP` on the stored date), `$project` into `{ month, appointments, revenue }`, sorted and completed to a 6-month series via `mergeMonthly` in `src/lib/analytics.ts`.
3. **Average rating** — `$match` on the doctor’s reviews, `$group` with `$avg` and `$sum`, `$project` with rounded average rating and review count.
4. **Status breakdown** — `$match` then `$group` by status for the donut chart.

Only aggregated numbers for the signed-in specialist’s own `doctorId` are returned; other operators’ data is never exposed.

### 2. Slot collision & double-booking prevention
- A compound **unique index** on `Slot { doctor, date, startTime }` blocks duplicate slot definitions.
- Creating/updating a slot runs an overlap check against the doctor’s existing slots (same date, interval intersection) and rejects overlaps with `409`.
- Booking uses an **atomic** `Slot.findOneAndUpdate({ _id, isBooked: false }, { $set: { isBooked: true } })` so two concurrent requests can never both claim the same slot.
- A partial **unique index** `activeKey` on `Appointment` (set only for non-cancelled / non-expired appointments) guarantees at most one active appointment per slot even at the database level.
- An unpaid appointment holds the slot for 20 minutes (`HOLD_MINUTES`); expired holds are released and can be re-booked. Cancelling frees the slot.

### 3. JWT role-based middleware (`src/middleware.ts`)
- Edge middleware verifies the HS256 JWT from the `httpOnly` cookie with `jose` (Web Crypto, edge-safe).
- Unauthenticated access to `/dashboard/*`, `/profile`, `/payment/checkout/*` redirects to `/login?next=…`; authenticated users hitting `/login` or `/register` are redirected to their dashboard.
- Role checks redirect users away from dashboards that are not theirs.
- API routes use `requireSession(roles?)` plus the `route()` wrapper (`src/lib/api.ts`), which re-validate the session against the database and return **`401 Unauthorized`** for missing/invalid sessions (or suspended accounts) and **`403 Forbidden`** for insufficient roles.

### 4. Compound doctor search with filters, sort and pagination
`GET /api/doctors` (used by `/doctors` and the home page) composes a MongoDB query from validated parameters — text search (regex on name/specialty/qualifications/clinic), department, mode, min/max fee, minimum rating, verified, availability — then applies server-side sorting and **`.skip((page - 1) * limit).limit(limit)`** pagination, returning `{ doctors, total, page, pages }` with `Promise.all` for the page of results and total count. Only approved doctors are publicly listed.

---

## Project Structure

```
src/
  app/
    (public pages)            /, /doctors, /doctors/[id], /departments, /how-it-works,
                              /about, /contact, /ai-assistant, /login, /register, /profile
    dashboard/patient|operator|admin
    payment/checkout/[paymentId], success, fail, cancel
    api/
      auth/ (register, login, logout, me, profile, google, google/callback)
      doctors/, departments/, departments/[id]/, slots/, slots/[id]/
      appointments/, appointments/[id]/
      payments/, payments/init/, payments/sandbox/, payments/callback/[outcome]/, payments/ipn/, payments/[id]/
      operator/profile/, analytics/operator/, analytics/admin/
      admin/doctors/, admin/doctors/[id]/, admin/users/, admin/users/[id]/
      wishlist/, upload/, contact/, ai/chat/
  components/                 UI, public sections, dashboard, payment, profile
  lib/
    db.ts                     Mongoose connection + lazy in-memory MongoDB + auto-seed
    session-edge.ts, auth.ts  JWT sign/verify (edge) and DB-backed session helpers
    api.ts                    ok/error helpers, requireUser/requireRole (401/403)
    seed.ts                   Deterministic demo dataset
    booking.ts, slots.ts      Slot collision rules, hold expiry, cancellation
    analytics.ts              Aggregation pipelines
    sslcommerz.ts             SSLCommerz init/validate + sandbox fallback
    payments.ts               SSLCommerz callback/IPN lookup, verification & confirmation helpers
    ai.ts                     Triage engine + Gemini / OpenAI-compatible providers
    invoice.ts                jsPDF invoice & prescription generators
  models/                     User, DoctorProfile, Department, Slot, Appointment,
                              Payment, Review, ContactMessage, Wishlist
  middleware.ts               Route protection & role redirects
  types/index.ts              Shared DTOs
scripts/seed.ts               Seed CLI
public/documents/             Sample licence documents for seeded doctors
```

---

## Enabling real SSLCommerz (sandbox)

Payments use the built-in **CareSync Sandbox** checkout until SSLCommerz credentials are present.

1. Register / log in at `https://developer.sslcommerz.com` (or the sandbox merchant panel) and copy the **sandbox Store ID** and **Store Password**.
2. Add them to `.env.local` (or your host's environment variables):

   ```env
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   SSLCZ_STORE_ID="your-sandbox-store-id"
   SSLCZ_STORE_PASSWORD="your-sandbox-store-password"
   SSLCZ_IS_LIVE="false"
   ```

   For live payments use live credentials and set `SSLCZ_IS_LIVE="true"`.
3. Restart the app (`npm run dev`, or `npm run build && npm start`).

How the flow works:

- `POST /api/payments/init` creates a fresh hosted-checkout session on every call. Each attempt gets a new unique `tran_id` (saved on the payment as `tranId` / `tranIds`), and the payload includes the complete customer, shipping and product fields SSLCommerz expects.
- SSLCommerz redirects the browser back to `/api/payments/callback/success|fail|cancel`. The handler never trusts the browser payload: it re-validates `val_id` with SSLCommerz's Order Validation API, checks `tran_id`, amount and currency, then confirms the appointment.
- `/api/payments/ipn` is the server-to-server IPN listener (always answers `200`) and performs the same idempotent update if the patient never returns to the browser.
- If payment arrives after the 20-minute hold expired or the booking was cancelled, the payment is recorded as `Refunded` instead of confirming a dead slot.
- The checkout page's **Continue to SSLCommerz** button always requests a fresh session, because old `GatewayPageURL`s expire and reusing them causes SSLCommerz to show its generic `500 SERVER ERROR` page.
- For local testing the browser redirect back to `http://localhost:3000` works; IPN needs a public HTTPS URL (`NEXT_PUBLIC_APP_URL` set to your deployed domain or a tunnel).

---

## AI provider setup

The AI Health Assistant (`/ai-assistant`, `POST /api/ai/chat`) supports **Google Gemini**, **any OpenAI-compatible API**, and a **built-in deterministic triage engine** that always runs. The mode is chosen with `AI_PROVIDER`:

| `AI_PROVIDER` | Behaviour |
|---|---|
| `auto` (default) | Try Gemini if `GEMINI_API_KEY` is set; else try the OpenAI-compatible endpoint if `OPENAI_API_KEY` is set; else use the local triage engine. Also falls back to triage if a provider call fails. |
| `gemini` | Use Gemini only (falls back to triage when the key is missing or the call fails). |
| `openai` | Use the OpenAI-compatible endpoint only (falls back to triage on failure). |
| `local` | Never call an external AI provider; always use the CareSync triage engine. |

Every reply carries a `source` value (`gemini`, `openai`, or `caresync-triage`); the chat header shows which engine produced the conversation. The assistant always combines the model reply with CareSync's own triage match (department + verified specialists + emergency red-flag checks) — the model never diagnoses.

### Google Gemini

```env
AI_PROVIDER="auto"          # or "gemini"
GEMINI_API_KEY="your-google-ai-studio-key"
GEMINI_MODEL="gemini-2.0-flash"
```

Get a key at `https://aistudio.google.com/apikey`.

### OpenAI-compatible providers

Set `OPENAI_API_KEY` and point `API_BASE_URL` at the provider. `OPENAI_MODEL` is the model name that provider expects.

```env
AI_PROVIDER="openai"        # or "auto"
API_BASE_URL="https://api.openai.com/v1"
OPENAI_API_KEY="sk-..."
OPENAI_MODEL="gpt-4o-mini"
```

| Provider | `API_BASE_URL` | Example `OPENAI_MODEL` |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Together AI | `https://api.together.xyz/v1` | `meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo` |
| Ollama (local) | `http://localhost:11434/v1` | `llama3.2` |
| LM Studio (local) | `http://localhost:1234/v1` | the loaded model id |

> **No AI key?** Nothing breaks. Leave `GEMINI_API_KEY` / `OPENAI_API_KEY` empty (or set `AI_PROVIDER="local"`) and the assistant answers with the deterministic CareSync triage engine.

---

## Testing & Health Checks

### Health endpoint
`GET /api/health` is a no-secrets deployment probe reporting:

```json
{
  "status": "ok",
  "service": "caresync-client",
  "database": "connected",
  "paymentsMode": "sslcommerz",
  "sslczLive": false,
  "remoteMode": false,
  "uptimeSeconds": 42,
  "timestamp": "2026-12-23T03:15:22.704Z"
}
```

It returns `503` with `status: "degraded"` if MongoDB is unreachable. Check it locally (`http://localhost:3000/api/health`) or on the live deployment.

### API smoke test
`npm run test:api` runs a read-only smoke test against `http://localhost:3000` by default:
- health probe, departments list, doctor search + pagination
- anonymous session, demo patient login (`caresync_session` httpOnly cookie), `/api/auth/me`, role guard (`403` on operator analytics) and logout
- source scan ensuring no `alert()`, `confirm()` or `prompt()` calls exist

Point it at a deployment with `API_URL`:

```bash
API_URL=https://caresync-client-three.vercel.app npm run test:api
```

### Quality gates
- `npm run typecheck` — TypeScript strict check
- `npm run build` — production Next.js build
- GitHub Actions workflow (`.github/workflows/ci.yml`) runs typecheck + build on pushes and pull requests
- Rate limiting covers login, registration, avatar uploads, contact tickets and AI chat; security headers are configured in `next.config.ts`; `robots.txt` and `sitemap.xml` are generated from `NEXT_PUBLIC_APP_URL`.

---

## Optional Remote API Bridge

CareSync runs **standalone by default** — every API route lives in this Next.js app and is deployed together with the UI. Leave `NEXT_PUBLIC_API_BASE_URL` empty for that recommended setup.

If you want the UI to talk to a separate CareSync Express backend (for example `https://assinment10-server.vercel.app`), set `NEXT_PUBLIC_API_BASE_URL` at build time. The client then routes `/api/*` calls (except uploads) through the local `/api/remote/[...path]` adapter:

- `login`, `register`, `me`, `profile`, `logout` and the Google OAuth callback are bridged; the remote bearer token is stored in an `httpOnly` `caresync_remote_token` cookie and the local route-protection session in `caresync_session`.
- Other `/api/*` requests are forwarded with `Authorization: Bearer <remote token>` and query strings intact; sensitive paths are validated before proxying.
- Image uploads stay local (`/api/upload`, `/api/uploads/[id]`) so ImgBB/MongoDB storage keeps working.
- Response contracts of the external backend must match this client's API contract; the bundled standalone mode remains the recommended and fully verified deployment.

---

## Security & Production Notes

- Passwords are hashed with `bcryptjs`; `passwordHash` is excluded from queries by default (`select: false`).
- Sessions are stateless JWTs in `httpOnly`, `sameSite=lax` cookies (`secure` in production), 7-day expiry. Role/status changes are re-checked against the DB in `requireRole` so they take effect immediately.
- Operator actions derive the doctor identity from the session, never from request bodies.
- Admin endpoints forbid modifying your own role/active status.
- Payment callbacks validate the SSLCommerz `val_id` before marking an appointment as paid; the sandbox route only works when real SSLCommerz credentials are not configured.
- Bookings, reviews, prescriptions and cancellations verify ownership (patient, owning doctor, or admin).
- Rate limiting (`src/lib/rate-limit.ts`) protects login, registration, avatar upload, contact tickets and AI chat endpoints with `429` responses.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`) are sent by `next.config.ts`, and `x-powered-by` is disabled.
- Set a strong `JWT_SECRET`, use a dedicated MongoDB Atlas user, and keep all keys in environment variables for deployment.

### Deploying

1. Create a MongoDB Atlas cluster and allow your host’s IP (Vercel serverless functions use dynamic IPs, so allow `0.0.0.0/0` or use Atlas private networking); set `MONGODB_URI` and `MONGODB_DB`.
2. Deploy to Vercel (or any Node host) and add the environment variables from `.env.example` (leave `ALLOW_IN_MEMORY_DB` unset in real production). The live deployment uses the standalone Next.js mode (all API routes on Vercel + MongoDB Atlas) and auto-seeds the demo accounts when the database is empty (`AUTO_SEED=true`).
3. Set `NEXT_PUBLIC_APP_URL` to your live URL, and if using SSLCommerz set the callback URLs to your domain (they default to `{NEXT_PUBLIC_APP_URL}/api/payments/callback/...`).
4. Run `npm run seed` once against the production database if you want the demo accounts available (also happens automatically on first API call when `AUTO_SEED` is not `false`).
5. The Vercel project (`caresync-client`) has production env vars configured via CLI and deploys from the `main` branch. To redeploy manually: `vercel deploy --prod --yes`.
6. Verify the deployment with `GET https://caresync-client-three.vercel.app/api/health` (`status: "ok"`) and `API_URL=https://caresync-client-three.vercel.app npm run test:api`.

---

## Licence

Built for educational/demo purposes. The AI assistant provides general information only and is not a substitute for professional medical advice.
