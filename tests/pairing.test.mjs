import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import worker from "../worker/worker.js";
import { PairingRegistry, totpForStep } from "../worker/device-pairing.js";

const ROOT = "https://pairing.example";
const ORIGIN = "https://widgets.example";
const admin = "pair-test-admin";
const recovery = "legacy-test-sync";
const seed = Buffer.from("12345678901234567890").toString("hex");

function fixture() {
  const pairs = new Map();
  const env = { ALLOWED_ORIGIN: ORIGIN, SYNC_SECRET: recovery, PAIR_ADMIN_SECRET: admin, PAIR_TOTP_SEED: seed };
  let beforeTransaction = null;
  const object = new PairingRegistry({
    storage: {
      transactionSync(callback) {
        const hook = beforeTransaction;
        beforeTransaction = null;
        if (hook) hook();
        return callback();
      },
      kv: {
        get: key => pairs.get(key),
        put: (key, value) => pairs.set(key, value),
        delete: key => pairs.delete(key),
        list: ({ prefix }) => [...pairs].filter(([key]) => key.startsWith(prefix)),
      },
    },
  }, env);
  env.PAIRING_REGISTRY = {
    getByName(name) {
      assert.equal(name, "owner");
      return { fetch: (url, init) => object.fetch(new Request(url, init)) };
    },
  };

  function call(path, method, authorization = "", origin = ORIGIN, source = "198.51.100.4", spoofed = "") {
    return worker.fetch(new Request(ROOT + path, {
      method,
      headers: {
        ...(origin && { Origin: origin }),
        ...(authorization && { Authorization: authorization }),
        ...(source && { "CF-Connecting-IP": source }),
        ...(spoofed && { "X-Pairing-Source": spoofed }),
      },
    }), env);
  }

  return {
    call, pairs, env,
    pair: (code, source, spoofed) => call("/pair", "POST", "OTP " + code, ORIGIN, source, spoofed),
    manage: (path, method = "POST", token = admin) => call(path, method, "Bearer " + token, ROOT),
    beforeNextTransaction: hook => { beforeTransaction = hook; },
    registry: (path, method) => object.fetch(new Request(ROOT + path, { method })),
  };
}

function codeForOffset(offset = 0) {
  const step = Math.floor(Date.now() / 30_000) + offset;
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", Buffer.from(seed, "hex")).update(counter).digest();
  return String((digest.readUInt32BE(digest.at(-1) & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

function wrongCode() {
  const valid = [-1, 0, 1, 2].map(codeForOffset);
  return ["000000", "000001", "000002", "000003", "000004"].find(code => !valid.includes(code));
}

test("TOTP matches RFC 6238 SHA-1 vectors", async () => {
  const key = await crypto.subtle.importKey("raw", Buffer.from(seed, "hex"), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  assert.equal(await totpForStep(key, 1, 8), "94287082");
  assert.equal(await totpForStep(key, Math.floor(1234567890 / 30), 8), "89005924");
});

test("new devices pair directly without a management page", async () => {
  const { call, pair, pairs } = fixture();
  assert.equal((await call("/pair/manage", "GET")).status, 404);
  assert.equal((await call("/pair/manage.js", "GET")).status, 404);
  assert.equal((await call("/pair/window", "POST")).status, 404);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset(), "https://other.example")).status, 403);

  const issued = await pair(codeForOffset());
  assert.equal(issued.status, 201);
  assert.match(issued.headers.get("cache-control"), /no-store/);
  const { token } = await issued.json();
  assert.match(token, /^td1_[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify([...pairs]).includes(token));
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 405);
});

test("a source cools down and cannot override its bucket with a client header", async () => {
  const { pair, pairs } = fixture();
  const source = "198.51.100.8";
  assert.equal((await pair(wrongCode(), source, "first")).status, 401);
  const cooldown = await pair(wrongCode(), source, "second");
  assert.equal(cooldown.status, 429);
  const result = await cooldown.json();
  assert.equal(result.error, "pairing_cooldown");
  assert.ok(result.retryAfter > 0 && result.retryAfter <= 10);
  assert.equal(pairs.get("directPairAttempts").failures, 1);
  assert.ok(!JSON.stringify([...pairs]).includes(source));
});

test("global lock is atomic across sources and only the owner can unlock", async () => {
  const { call, manage, pair, pairs } = fixture();
  const issued = await pair(codeForOffset(-1));
  const { token } = await issued.json();
  const invalid = wrongCode();
  const responses = await Promise.all(Array.from({ length: 8 }, (_, index) => pair(invalid, "198.51.100." + (10 + index))));
  assert.equal(responses.filter(item => item.status === 401).length, 4);
  assert.equal(responses.filter(item => item.status === 423).length, 4);
  assert.equal(pairs.get("directPairAttempts").failures, 5);
  assert.equal((await pair(codeForOffset())).status, 423);
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 405);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
  assert.equal((await manage("/pair/unlock", "POST", recovery)).status, 401);
  assert.equal((await manage("/pair/unlock", "POST", token)).status, 401);
  assert.equal((await call("/pair/unlock", "POST", "Bearer " + admin)).status, 403);
  assert.deepEqual(await (await manage("/pair/unlock")).json(), { locked: false });
  assert.equal((await pair(codeForOffset())).status, 201);
});

test("concurrent valid submissions issue one device and replay stays invalid after unlock", async () => {
  const { call, manage, pair } = fixture();
  const code = codeForOffset();
  const results = await Promise.all([pair(code), pair(code)]);
  assert.deepEqual(results.map(item => item.status).sort(), [201, 409]);
  const { token } = await results.find(item => item.status === 201).json();
  await manage("/pair/unlock");
  const replay = await pair(code);
  assert.equal(replay.status, 401);
  assert.equal((await replay.json()).error, "code_used");
  assert.equal((await call("/pair/device", "DELETE", "Bearer " + token)).status, 200);
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 401);
});

test("owner revoke-all locks new enrollment and preserves legacy access", async () => {
  const { call, manage, pair } = fixture();
  const { token } = await (await pair(codeForOffset(-1))).json();
  assert.equal((await manage("/pair/devices", "DELETE")).status, 200);
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 401);
  assert.equal((await pair(codeForOffset())).status, 423);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
});

test("a prior request cannot pair after owner revocation and immediate unlock", async () => {
  const { beforeNextTransaction, pair, registry } = fixture();
  beforeNextTransaction(() => {
    void registry("/devices", "DELETE");
    void registry("/attempts", "POST");
  });
  const disposed = await pair(codeForOffset());
  assert.equal(disposed.status, 409);
  assert.equal((await disposed.json()).error, "pairing_changed");
  assert.equal((await pair(codeForOffset())).status, 201);
});

test("a registry fault is transient and does not invalidate a stored device session", async () => {
  const { call, env } = fixture();
  env.PAIRING_REGISTRY = { getByName: () => ({ fetch: async () => new Response(null, { status: 500 }) }) };
  assert.equal((await call("/sync", "HEAD", "Bearer td1_" + "a".repeat(64))).status, 503);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
});
