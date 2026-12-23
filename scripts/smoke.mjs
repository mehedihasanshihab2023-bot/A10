#!/usr/bin/env node
/**
 * CareSync API smoke test (read-only).
 *
 * Usage:
 *   node scripts/smoke.mjs
 *   API_URL=https://caresync-client-three.vercel.app npm run test:api
 *
 * Optional overrides: SMOKE_EMAIL / SMOKE_PASSWORD (defaults to the seeded patient account).
 */
import fs from "node:fs";
import path from "node:path";

const base = (process.env.API_URL || process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const email = process.env.SMOKE_EMAIL || "patient@caresync.health";
const password = process.env.SMOKE_PASSWORD || "Patient@123";

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function call(pathname, options = {}) {
  const res = await fetch(`${base}${pathname}`, { ...options, signal: AbortSignal.timeout(30000) });
  let json = null;
  const text = await res.text();
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON response */
  }
  return { res, json, text };
}

function cookieFrom(res, name) {
  const raw = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie") || ""];
  const found = raw.map((c) => c.split(";")[0]).find((c) => c.startsWith(`${name}=`));
  return found || "";
}

console.log(`\nCareSync API smoke test → ${base}\n`);

// 1) Health probe
try {
  const health = await call("/api/health");
  check("GET /api/health returns 200", health.res.status === 200, `status ${health.res.status}`);
  check("health.status is ok", health.json?.status === "ok", JSON.stringify(health.json));
  check("health.database is connected", health.json?.database === "connected", String(health.json?.database));
  check("health.paymentsMode is reported", ["sandbox", "sslcommerz"].includes(health.json?.paymentsMode), String(health.json?.paymentsMode));
} catch (error) {
  check("GET /api/health request", false, error.message);
}

// 2) Public catalog endpoints
try {
  const dep = await call("/api/departments");
  check("GET /api/departments returns 200", dep.res.status === 200, `status ${dep.res.status}`);
  check("departments is a non-empty list", Array.isArray(dep.json?.departments) && dep.json.departments.length > 0);
} catch (error) {
  check("GET /api/departments request", false, error.message);
}

try {
  const docs = await call("/api/doctors?limit=2&page=1");
  check("GET /api/doctors returns 200", docs.res.status === 200, `status ${docs.res.status}`);
  check("doctors pagination metadata present", Array.isArray(docs.json?.doctors) && typeof docs.json?.total === "number" && typeof docs.json?.pages === "number");
  const search = await call("/api/doctors?search=cardio&limit=3");
  check("compound doctor search responds 200", search.res.status === 200 && Array.isArray(search.json?.doctors));
} catch (error) {
  check("GET /api/doctors request", false, error.message);
}

// 3) Auth cookie + role guard flow
try {
  const anon = await call("/api/auth/me");
  check("anonymous /api/auth/me has no user", anon.res.status === 200 && anon.json?.user === null);

  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const sessionCookie = cookieFrom(login.res, "caresync_session");
  check("demo login returns 200", login.res.status === 200, `status ${login.res.status} ${login.json?.error || ""}`);
  check("login sets httpOnly session cookie", Boolean(sessionCookie), "missing Set-Cookie");
  check("login user has patient role", login.json?.user?.role === "patient", String(login.json?.user?.role));

  if (sessionCookie) {
    const me = await call("/api/auth/me", { headers: { Cookie: sessionCookie } });
    check("authenticated /api/auth/me resolves user", me.res.status === 200 && me.json?.user?.email === email);
    check("session user exposes image field", typeof me.json?.user?.image === "string");
    const guard = await call("/api/analytics/operator", { headers: { Cookie: sessionCookie } });
    check("role guard blocks patient from operator analytics", guard.res.status === 403, `status ${guard.res.status}`);
    const logout = await call("/api/auth/logout", { method: "POST", headers: { Cookie: sessionCookie } });
    check("logout succeeds", logout.res.status === 200);
  }
} catch (error) {
  check("auth flow request", false, error.message);
}

// 4) Forbidden native dialogs (assignment requirement)
try {
  const srcRoot = path.resolve(process.cwd(), "src");
  const offenders = [];
  const exts = new Set([".ts", ".tsx", ".js", ".jsx"]);
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.has(path.extname(entry.name))) {
        const lines = fs.readFileSync(full, "utf8").split(/\r?\n/);
        lines.forEach((line, index) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
          if (/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(line)) {
            offenders.push(`${path.relative(process.cwd(), full)}:${index + 1}`);
          }
        });
      }
    }
  };
  if (fs.existsSync(srcRoot)) walk(srcRoot);
  check("no alert/confirm/prompt calls in src", offenders.length === 0, offenders.slice(0, 5).join(", "));
} catch (error) {
  check("forbidden dialogs scan", false, error.message);
}

console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
