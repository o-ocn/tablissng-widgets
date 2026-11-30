const STEP_SECONDS = 30;
const WINDOW_MS = 5 * 60_000;
const MAX_FAILURES = 5;
const DEVICE_PREFIX = "device:";
const WINDOW_KEY = "window";
const LAST_STEP_KEY = "lastStep";

export const DEVICE_TOKEN = /^td1_[a-f0-9]{64}$/;
export const OTP_HEADER = /^OTP ([0-9]{6})$/;

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function deviceKey(token) {
  return DEVICE_PREFIX + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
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

function response(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function closed() {
  return response({ error: "pairing_closed" }, 409);
}

export class PairingRegistry {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
  }

  async fetch(request) {
    const path = new URL(request.url).pathname;
    const kv = this.storage.kv;
    const now = Date.now();

    if (path === "/window") {
      if (request.method === "DELETE") {
        kv.delete(WINDOW_KEY);
        return response({ open: false });
      }
      let window = kv.get(WINDOW_KEY);
      if (request.method === "POST" && (!window || window.until <= now || window.failures >= MAX_FAILURES)) {
        window = { id: crypto.randomUUID(), until: now + WINDOW_MS, failures: 0 };
        kv.put(WINDOW_KEY, window);
      }
      const open = Boolean(window && window.until > now && window.failures < MAX_FAILURES);
      return response({ open, expiresAt: open ? window.until : null });
    }

    if (path === "/devices" && request.method === "DELETE") {
      this.storage.transactionSync(() => {
        kv.delete(WINDOW_KEY);
        for (const [key] of Array.from(kv.list({ prefix: DEVICE_PREFIX }))) kv.delete(key);
      });
      return response({ revoked: true });
    }

    if (path === "/pair" && request.method === "POST") {
      const code = request.headers.get("Authorization")?.match(OTP_HEADER)?.[1];
      if (!code) return response({ error: "invalid_code" }, 400);
      const window = kv.get(WINDOW_KEY);
      if (!window || window.until <= now) return closed();
      if (window.failures >= MAX_FAILURES) return response({ error: "too_many_attempts" }, 429);

      const matches = await matchingSteps(this.env.PAIR_TOTP_SEED, code, now);
      const token = "td1_" + hex(crypto.getRandomValues(new Uint8Array(32)));
      const key = await deviceKey(token);

      return this.storage.transactionSync(() => {
        const active = kv.get(WINDOW_KEY);
        if (active?.id !== window.id || active.until <= Date.now()) return closed();
        if (active.failures >= MAX_FAILURES) return response({ error: "too_many_attempts" }, 429);
        const lastStep = kv.get(LAST_STEP_KEY) ?? -1;
        if (matches.some(step => step <= lastStep)) {
          return response({ error: "code_used" }, 401);
        }
        const acceptedStep = matches.at(-1);
        if (acceptedStep === undefined) {
          kv.put(WINDOW_KEY, { ...active, failures: active.failures + 1 });
          return response({ error: "invalid_code" }, 401);
        }
        kv.put(LAST_STEP_KEY, acceptedStep);
        kv.delete(WINDOW_KEY);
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

