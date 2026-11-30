const STEP_SECONDS = 30;
const MAX_FAILURES = 5;
const SOURCE_COOLDOWN_MS = 10_000;
const DEVICE_PREFIX = "device:";
const ATTEMPTS_KEY = "directPairAttempts";
const OLD_WINDOW_KEY = "window";
const LAST_STEP_KEY = "lastStep";
const encoder = new TextEncoder();

export const DEVICE_TOKEN = /^td1_[a-f0-9]{64}$/;
export const OTP_HEADER = /^OTP ([0-9]{6})$/;

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function deviceKey(token) {
  return DEVICE_PREFIX + hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

export async function totpForStep(key, step, digits = 6) {
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(step));
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter.buffer));
  const offset = digest[digest.length - 1] & 15;
  const value = new DataView(digest.buffer).getUint32(offset) & 0x7fffffff;
  return String(value % (10 ** digits)).padStart(digits, "0");
}

async function matchingSteps(seed, code, now) {
  if (!/^[a-f0-9]{40}$/i.test(seed || "")) throw new Error("TOTP seed is unavailable");
  const bytes = Uint8Array.from(seed.match(/../g), part => Number.parseInt(part, 16));
  const key = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const current = Math.floor(now / (STEP_SECONDS * 1000));
  const steps = [current - 1, current, current + 1];
  const candidates = await Promise.all(steps.map(step => totpForStep(key, step)));
  return steps.filter((_, index) => candidates[index] === code);
}

async function sourceKey(secret, address) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(address)));
}

function response(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function readAttempts(kv) {
  return kv.get(ATTEMPTS_KEY) || { generation: "initial", failures: 0, sources: {} };
}

function resetAttempts(kv, failures = 0) {
  kv.put(ATTEMPTS_KEY, { generation: crypto.randomUUID(), failures, sources: {} });
  kv.delete(OLD_WINDOW_KEY);
}

function locked() {
  return response({ error: "pairing_locked" }, 423);
}

function failureCooldown(attempts, source, now) {
  const previous = attempts.sources[source];
  if (previous === undefined) return null;
  const remaining = SOURCE_COOLDOWN_MS - (now - previous);
  return remaining > 0
    ? response({ error: "pairing_cooldown", retryAfter: Math.ceil(remaining / 1000) }, 429)
    : null;
}

export class PairingRegistry {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    const kv = this.storage.kv;

    if (path === "/attempts" && (request.method === "GET" || request.method === "POST")) {
      if (request.method === "POST") this.storage.transactionSync(() => resetAttempts(kv));
      const attempts = readAttempts(kv);
      return response({ locked: attempts.failures >= MAX_FAILURES });
    }

    if (path === "/devices" && request.method === "DELETE") {
      this.storage.transactionSync(() => {
        resetAttempts(kv, MAX_FAILURES);
        for (const [key] of Array.from(kv.list({ prefix: DEVICE_PREFIX }))) kv.delete(key);
      });
      return response({ revoked: true, locked: true });
    }

    if (path === "/pair" && request.method === "POST") {
      const code = request.headers.get("Authorization")?.match(OTP_HEADER)?.[1];
      if (!code) return response({ error: "invalid_code" }, 400);
      const attempts = readAttempts(kv);
      if (attempts.failures >= MAX_FAILURES) return locked();

      const source = await sourceKey(this.env.PAIR_ADMIN_SECRET, request.headers.get("X-Pairing-Source") || "");
      const now = Date.now();
      const cooldown = failureCooldown(attempts, source, now);
      if (cooldown) return cooldown;
      const matches = await matchingSteps(this.env.PAIR_TOTP_SEED, code, now);
      const token = "td1_" + hex(crypto.getRandomValues(new Uint8Array(32)));
      const key = await deviceKey(token);

      return this.storage.transactionSync(() => {
        const active = readAttempts(kv);
        if (active.failures >= MAX_FAILURES) return locked();
        if (active.generation !== attempts.generation) return response({ error: "pairing_changed" }, 409);
        const stateCooldown = failureCooldown(active, source, Date.now());
        if (stateCooldown) return stateCooldown;
        const lastStep = kv.get(LAST_STEP_KEY) ?? -1;
        if (matches.some(step => step <= lastStep)) {
          return response({ error: "code_used" }, 401);
        }
        const acceptedStep = matches.at(-1);
        if (acceptedStep === undefined) {
          const failures = active.failures + 1;
          kv.put(ATTEMPTS_KEY, { ...active, failures, sources: { ...active.sources, [source]: Date.now() } });
          return failures >= MAX_FAILURES ? locked() : response({ error: "invalid_code" }, 401);
        }
        kv.put(LAST_STEP_KEY, acceptedStep);
        resetAttempts(kv);
        kv.put(key, true);
        return response({ token }, 201);
      });
    }

    if (path === "/device") {
      const token = request.headers.get("Authorization")?.match(/^Bearer (td1_[a-f0-9]{64})$/)?.[1];
      if (!token) return response({ error: "unauthorised" }, 401);
      const key = await deviceKey(token);
      if (request.method === "DELETE") {
        kv.delete(key);
        return response({ revoked: true });
      }
      return kv.get(key) === true
        ? new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } })
        : response({ error: "unauthorised" }, 401);
    }

    return response({ error: "not_found" }, 404);
  }
}
