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
  const object = new PairingRegistry({
    storage: {
      transactionSync: callback => callback(),
      kv: {
        get: key => pairs.get(key),
        put: (key, value) => pairs.set(key, value),
        delete: key => pairs.delete(key),
        list: ({ prefix }) => new Map([...pairs].filter(([key]) => key.startsWith(prefix))),
      },
    },
  }, env);
  env.PAIRING_REGISTRY = {
    getByName: name => {
      assert.equal(name, "owner");
      return { fetch: (url, init) => object.fetch(new Request(url, init)) };
    },
  };

  function call(path, method, authorization = "", origin = ORIGIN) {
    return worker.fetch(new Request(ROOT + path, {
      method, headers: { ...(origin && { Origin: origin }), ...(authorization && { Authorization: authorization }) },
    }), env);
  }

  const manage = (path, method = "POST", token = admin) => call(path, method, "Bearer " + token, ROOT);
  return { call, manage, pairs, env };
}

function codeForOffset(offset = 0) {
  const step = Math.floor(Date.now() / 30_000) + offset;
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", Buffer.from(seed, "hex")).update(counter).digest();
  const position = digest.at(-1) & 15;
  return String((digest.readUInt32BE(position) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

test("TOTP matches RFC 6238's SHA-1 test vectors", async () => {
  const key = await crypto.subtle.importKey("raw", Buffer.from(seed, "hex"), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  assert.equal(await totpForStep(key, 1, 8), "94287082");
  assert.equal(await totpForStep(key, Math.floor(1234567890 / 30), 8), "89005924");
});

test("pairing is closed by default and only the separate owner key can open it", async () => {
  const { call, manage } = fixture();
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset())).status, 409);
  assert.equal((await manage("/pair/window", "POST", recovery)).status, 401);
  assert.equal((await call("/pair/window", "POST", "Bearer " + admin)).status, 403);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset(), "https://other.example")).status, 403);
  const opened = await manage("/pair/window");
  assert.equal(opened.status, 200);
  assert.equal((await opened.json()).open, true);
  const status = await manage("/pair/window", "DELETE");
  assert.equal((await status.json()).open, false);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset())).status, 409);
});

test("a single use window limits wrong codes across concurrent attempts", async () => {
  const { call, manage } = fixture();
  await manage("/pair/window");
  const plausible = [-1, 0, 1].map(codeForOffset);
  const incorrect = ["000000", "000001", "000002", "000003"].find(code => !plausible.includes(code));
  const results = await Promise.all(Array.from({ length: 8 }, () => call("/pair", "POST", "OTP " + incorrect)));
  assert.equal(results.filter(item => item.status === 401).length, 5);
  assert.equal(results.filter(item => item.status === 429).length, 3);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset())).status, 429);
  assert.equal((await manage("/pair/window")).status, 200);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset())).status, 201);
});

test("pairing issues one hash-backed device session, rejects reuse, and revokes immediately", async () => {
  const { call, manage, pairs } = fixture();
  await manage("/pair/window");
  const code = codeForOffset();
  const results = await Promise.all([call("/pair", "POST", "OTP " + code), call("/pair", "POST", "OTP " + code)]);
  assert.deepEqual(results.map(item => item.status).sort(), [201, 409]);
  const issued = results.find(item => item.status === 201);
  assert.match(issued.headers.get("cache-control"), /no-store/);
  const { token } = await issued.json();
  assert.match(token, /^td1_[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify([...pairs]).includes(token));

  // HEAD is authenticated before the method check and never uses GitHub.
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 405);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
  assert.equal((await manage("/pair/window", "POST", token)).status, 401);
  await manage("/pair/window");
  const replay = await call("/pair", "POST", "OTP " + code);
  assert.equal(replay.status, 401);
  assert.equal((await replay.json()).error, "code_used");
  assert.equal((await call("/pair/device", "DELETE", "Bearer " + token)).status, 200);
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 401);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
});

test("management page is isolated and never returns either configured credential", async () => {
  const { call } = fixture();
  const response = await call("/pair/manage", "GET", "", "");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.doesNotMatch(await response.text(), new RegExp(admin + "|" + seed));
  const script = await call("/pair/manage.js", "GET", "", "");
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.doesNotMatch(await script.text(), new RegExp(admin + "|" + seed));
});


test("owner revocation closes enrollment and leaves legacy access intact", async () => {
  const { call, manage } = fixture();
  await manage("/pair/window");
  const issued = await call("/pair", "POST", "OTP " + codeForOffset());
  const { token } = await issued.json();
  await manage("/pair/window");
  assert.equal((await manage("/pair/devices", "DELETE")).status, 200);
  assert.equal((await call("/sync", "HEAD", "Bearer " + token)).status, 401);
  assert.equal((await call("/pair", "POST", "OTP " + codeForOffset())).status, 409);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
});

test("a registry fault is transient and cannot invalidate a stored device session", async () => {
  const { call, env } = fixture();
  env.PAIRING_REGISTRY = { getByName: () => ({ fetch: async () => new Response(null, { status: 500 }) }) };
  assert.equal((await call("/sync", "HEAD", "Bearer td1_" + "a".repeat(64))).status, 503);
  assert.equal((await call("/sync", "HEAD", "Bearer " + recovery)).status, 405);
});
