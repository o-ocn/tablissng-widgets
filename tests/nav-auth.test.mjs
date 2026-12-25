import test from "node:test";
import assert from "node:assert/strict";
import navWorker, { hashPasswordPbkdf2, verifyPasswordHash } from "../worker/nav-worker.js";
import { normaliseClientIp } from "../worker/nav-auth-do.js";
import { bytesToBase64Url, sha256Bytes } from "../worker/passkey-crypto.js";
import TablissSyncModel from "../sync-model.js";

/**
 * 内存版 NavAuthStore 模拟（与 SQLite DO 接口完全一致，便于零外网单测验证）
 */
function createMemoryAuthStore() {
  const passkeys = new Map();
  const challenges = new Map();
  const attempts = new Map();
  const rateLimits = new Map();
  let sessionEpoch = 1;

  return {
    async fetch(urlStr, init = {}) {
      const url = new URL(urlStr);
      const path = url.pathname;
      const method = init.method || "GET";
      const now = Date.now();
      const body = init.body ? JSON.parse(init.body) : {};
      const json = (obj, status = 200) =>
        new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

      if (path === "/session-epoch" && method === "GET") {
        return json({ epoch: sessionEpoch });
      }
      if (path === "/session-epoch/bump" && method === "POST") {
        sessionEpoch += 1;
        return json({ epoch: sessionEpoch });
      }
      if (path === "/rate-limit/check" && method === "POST") {
        const key = `${String(body.bucket || "default")}:${normaliseClientIp(body.ip)}`;
        const limit = Number(body.limit) || 20;
        const windowMs = Number(body.windowMs) || 60000;
        const prev = rateLimits.get(key);
        if (!prev || prev.resetAt <= now) {
          rateLimits.set(key, { count: 1, resetAt: now + windowMs });
          return json({ allowed: true, count: 1, retryAfter: 0 });
        }
        const nextCount = prev.count + 1;
        prev.count = nextCount;
        if (nextCount > limit) {
          return json({ allowed: false, count: nextCount, retryAfter: Math.max(1, Math.ceil((prev.resetAt - now) / 1000)) });
        }
        return json({ allowed: true, count: nextCount, retryAfter: 0 });
      }
      if (path === "/passkeys/count" && method === "GET") {
        return json({ count: passkeys.size });
      }
      if (path === "/passkeys" && method === "GET") {
        return json({ passkeys: [...passkeys.values()] });
      }
      if (path === "/passkeys" && method === "POST") {
        const rec = {
          id: body.id,
          alg: body.alg,
          publicKeyJwk: body.publicKeyJwk,
          signCount: body.signCount || 0,
          aaguid: body.aaguid || "",
          provider: body.provider || "",
          label: body.label || body.provider || "通行密钥",
          createdAt: new Date(now).toISOString(),
          lastUsedAt: ""
        };
        passkeys.set(rec.id, rec);
        return json({ ok: true, passkey: rec }, 201);
      }
      if (path.startsWith("/passkeys/")) {
        const id = decodeURIComponent(path.slice("/passkeys/".length));
        const rec = passkeys.get(id);
        if (!rec) return json({ error: "not_found" }, 404);
        if (method === "GET") return json({ passkey: rec });
        if (method === "PATCH") {
          if (typeof body.label === "string") rec.label = body.label.trim();
          if (Number.isFinite(Number(body.signCount))) {
            rec.signCount = Number(body.signCount);
            rec.lastUsedAt = new Date(now).toISOString();
          }
          return json({ ok: true });
        }
        if (method === "DELETE") {
          passkeys.delete(id);
          return json({ ok: true });
        }
      }
      if (path === "/challenges" && method === "POST") {
        challenges.set(body.challenge, { kind: body.kind, expiresAt: now + 300000 });
        return json({ ok: true }, 201);
      }
      if (path === "/challenges/with-passkeys" && method === "POST") {
        const list = [...passkeys.values()];
        if (body.requirePasskeys && list.length === 0) {
          return json({ ok: false, passkeys: [] }, 200);
        }
        challenges.set(body.challenge, { kind: body.kind, expiresAt: now + 300000 });
        return json({ ok: true, passkeys: list }, 201);
      }
      if (path === "/challenges/consume" && method === "POST") {
        const item = challenges.get(body.challenge);
        if (!item || item.kind !== body.kind || item.expiresAt <= now) {
          return json({ valid: false });
        }
        challenges.delete(body.challenge);
        return json({ valid: true });
      }
      if (path === "/challenges/consume-with-passkey" && method === "POST") {
        const item = challenges.get(body.challenge);
        if (!item || item.kind !== body.kind || item.expiresAt <= now) {
          return json({ valid: false, passkey: null });
        }
        challenges.delete(body.challenge);
        return json({ valid: true, passkey: passkeys.get(body.credId) || null });
      }
      if (path === "/login-attempts/check" && method === "POST") {
        const ip = normaliseClientIp(body.ip);
        const item = attempts.get(ip);
        if (item && item.lockedUntil > now) {
          return json({ locked: true, retryAfter: Math.ceil((item.lockedUntil - now) / 1000), failCount: item.failCount || 0 });
        }
        return json({ locked: false, retryAfter: 0, failCount: item ? (item.failCount || 0) : 0 });
      }
      if (path === "/login-attempts/fail" && method === "POST") {
        const ip = normaliseClientIp(body.ip);
        const prev = attempts.get(ip) || { failCount: 0, lockedUntil: 0 };
        const failCount = prev.failCount + 1;
        const lockedUntil = failCount >= 5 ? now + 300000 : 0;
        attempts.set(ip, { failCount, lockedUntil });
        return json({ failCount, locked: lockedUntil > now, retryAfter: lockedUntil > now ? 300 : 0 });
      }
      if (path === "/login-attempts/clear" && method === "POST") {
        attempts.delete(normaliseClientIp(body.ip));
        return json({ ok: true });
      }
      return json({ error: "not_found" }, 404);
    }
  };
}

function encodeCborUint(major, n) {
  const prefix = major << 5;
  if (n < 24) return Uint8Array.of(prefix | n);
  if (n < 256) return Uint8Array.of(prefix | 24, n);
  return Uint8Array.of(prefix | 25, (n >> 8) & 0xff, n & 0xff);
}
function encodeCborBytes(bytes) {
  const head = encodeCborUint(2, bytes.length);
  const out = new Uint8Array(head.length + bytes.length);
  out.set(head, 0);
  out.set(bytes, head.length);
  return out;
}
function encodeCborText(str) {
  const bytes = new TextEncoder().encode(str);
  const head = encodeCborUint(3, bytes.length);
  const out = new Uint8Array(head.length + bytes.length);
  out.set(head, 0);
  out.set(bytes, head.length);
  return out;
}
function encodeCborInt(n) {
  if (n >= 0) return encodeCborUint(0, n);
  return encodeCborUint(1, -1 - n);
}
function concatBytes(...parts) {
  const len = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(len);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function createTestEnv(password = "TestPass#2026!") {
  const pwHash = await hashPasswordPbkdf2(password, 10000);
  const store = createMemoryAuthStore();
  let lastSyncPayload = {
    version: 3,
    customSites: [{ key: "local-1", label: "酒馆", url: "http://127.0.0.1:8000/", groupId: "local", icon: "", updatedAt: "2026-12-24T15:00:00.000Z" }],
    groups: [{ id: "local", label: "本地服务", updatedAt: "2026-12-24T15:00:00.000Z" }],
    groupsUpdatedAt: "2026-12-24T15:00:00.000Z",
    iconOverrides: {},
    groupOrder: { local: { items: ["local-1"], updatedAt: "2026-12-24T15:00:00.000Z" } },
    trash: [],
    revision: "rev-init-1"
  };

  return {
    ADMIN_PASSWORD_HASH: pwHash,
    SESSION_SECRET: "unit-test-session-secret-32bytes-minimum!!",
    SYNC_SECRET: "unit-test-sync-secret",
    NAV_AUTH_STORE: { getByName: () => store },
    ASSETS: {
      async fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === "/manifest.webmanifest") {
          return new Response(JSON.stringify({ name: "浮屿导航", start_url: "/", display: "standalone" }), {
            status: 200,
            headers: { "Content-Type": "application/manifest+json; charset=utf-8" }
          });
        }
        return new Response(`<html><body>PRIVATE_APP:${u.pathname}</body></html>`, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });
      }
    },
    SYNC_SERVICE: {
      async fetch(req) {
        assert.equal(req.headers.get("Authorization"), "Bearer unit-test-sync-secret");
        if (req.method === "GET") {
          return new Response(JSON.stringify(lastSyncPayload), {
            status: 200,
            headers: { "Content-Type": "application/json" }
          });
        }
        if (req.method === "PUT") {
          const incoming = await req.json();
          lastSyncPayload = { ...incoming, revision: "rev-next-2" };
          return new Response(JSON.stringify({ ok: true, revision: "rev-next-2" }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
          });
        }
        return new Response("Method Not Allowed", { status: 405 });
      }
    }
  };
}

function extractCookie(res) {
  const raw = res.headers.get("Set-Cookie") || "";
  return raw.split(";")[0];
}

test("PBKDF2 密码哈希生成与校验正确工作", async () => {
  const hash = await hashPasswordPbkdf2("MyStrongPass123", 10000);
  assert.ok(hash.startsWith("pbkdf2$sha256$10000$"));
  assert.equal(await verifyPasswordHash("MyStrongPass123", hash), true);
  assert.equal(await verifyPasswordHash("WrongPass", hash), false);
});

test("未登录访问 nav.o-ous.com 被彻底拦截，登录一次后免 2FA 直接读写云端并支持退登", async () => {
  const env = await createTestEnv("Secret#Pass99");

  // 1. 未登录访问首页 -> 返回锁屏登录页，不泄露 PRIVATE_APP
  const gateRes = await navWorker.fetch(new Request("https://nav.o-ous.com/"), env);
  assert.equal(gateRes.status, 200);
  const gateHtml = await gateRes.text();
  assert.ok(gateHtml.includes("私人访问门禁"));
  assert.ok(!gateHtml.includes("PRIVATE_APP"));

  // 2. 未登录访问 /api/sync 与 /sync-model.js -> 分别返回 401 与 302
  const syncDenied = await navWorker.fetch(new Request("https://nav.o-ous.com/api/sync"), env);
  assert.equal(syncDenied.status, 401);
  const jsDenied = await navWorker.fetch(new Request("https://nav.o-ous.com/sync-model.js"), env);
  assert.equal(jsDenied.status, 302);

  // 3. 跨站 CSRF POST 拦截
  const csrfRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { Origin: "https://evil.example.com", "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Secret#Pass99" })
  }), env);
  assert.equal(csrfRes.status, 403);

  // 4. 正确密码登录 -> 签发 HttpOnly Secure Cookie
  const loginRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Secret#Pass99" })
  }), env);
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get("Set-Cookie") || "";
  assert.ok(setCookie.includes("HttpOnly"));
  assert.ok(setCookie.includes("Secure"));
  assert.ok(setCookie.includes("SameSite=Lax"));
  const cookieHeader = extractCookie(loginRes);

  // 5. 带 Cookie 访问首页 -> 放行真实书签导航页，强制每次回源验 Cookie（private, no-cache + Vary: Cookie）；/sync-model.js 允许私有短缓存提速
  const appRes = await navWorker.fetch(new Request("https://nav.o-ous.com/", {
    headers: { Cookie: cookieHeader }
  }), env);
  assert.equal(appRes.status, 200);
  assert.equal(appRes.headers.get("Cache-Control"), "private, no-cache");
  assert.equal(appRes.headers.get("Vary"), "Cookie");
  assert.ok((await appRes.text()).includes("PRIVATE_APP:/"));

  const jsAuthed = await navWorker.fetch(new Request("https://nav.o-ous.com/sync-model.js", {
    headers: { Cookie: cookieHeader }
  }), env);
  assert.equal(jsAuthed.status, 200);
  assert.equal(jsAuthed.headers.get("Cache-Control"), "private, max-age=3600");
  assert.equal(jsAuthed.headers.get("Vary"), "Cookie");

  // /manifest.webmanifest 未登录也公开返回且不泄露私密数据
  const manifestRes = await navWorker.fetch(new Request("https://nav.o-ous.com/manifest.webmanifest"), env);
  assert.equal(manifestRes.status, 200);
  assert.ok((await manifestRes.text()).includes("浮屿导航"));

  // 6. 带 Cookie 免 2FA 直接 GET/PUT /api/sync
  const syncGet = await navWorker.fetch(new Request("https://nav.o-ous.com/api/sync", {
    headers: { Cookie: cookieHeader }
  }), env);
  assert.equal(syncGet.status, 200);
  const syncDoc = await syncGet.json();
  assert.equal(syncDoc.customSites.length, 1);
  assert.equal(syncDoc.groups[0].label, "本地服务");

  const syncPut = await navWorker.fetch(new Request("https://nav.o-ous.com/api/sync", {
    method: "PUT",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ ...syncDoc, expectedRevision: syncDoc.revision })
  }), env);
  assert.equal(syncPut.status, 200);
  assert.equal((await syncPut.json()).revision, "rev-next-2");

  // 7. 退出登录清空 Cookie 并通知浏览器清理私有缓存
  const logoutRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/logout", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env);
  assert.equal(logoutRes.status, 200);
  assert.ok((logoutRes.headers.get("Set-Cookie") || "").includes("Max-Age=0"));
  assert.equal(logoutRes.headers.get("Clear-Site-Data"), "\"cache\"");
});

test("连续输错 5 次管理密码触发 429 锁定", async () => {
  const env = await createTestEnv("RightPass#1");
  for (let i = 1; i <= 5; i++) {
    const res = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://nav.o-ous.com",
        "CF-Connecting-IP": "203.0.113.10",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password: "wrong-" + i })
    }), env);
    assert.equal(res.status, i < 5 ? 401 : 429);
  }
  const lockedRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: {
      Origin: "https://nav.o-ous.com",
      "CF-Connecting-IP": "203.0.113.10",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ password: "RightPass#1" })
  }), env);
  assert.equal(lockedRes.status, 429);
});

test("WebAuthn Passkey (ES256) 注册、识别 1Password、一键登录、防重放、改名与解绑闭环", async () => {
  const env = await createTestEnv("Admin#2026");

  // 先密码登录拿到会话
  const loginRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Admin#2026" })
  }), env);
  const cookieHeader = extractCookie(loginRes);

  // 1. 请求注册 options
  const regOptRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/register/options", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env);
  assert.equal(regOptRes.status, 200);
  const regOpts = await regOptRes.json();

  // 用 Web Crypto 生成真实 P-256 (ES256) 密钥对构造 WebAuthn attestationObject
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"]
  );
  const pubJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const xBytes = Buffer.from(pubJwk.x, "base64url");
  const yBytes = Buffer.from(pubJwk.y, "base64url");

  // COSE Map: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
  const coseKey = concatBytes(
    encodeCborUint(5, 5),
    encodeCborInt(1), encodeCborInt(2),
    encodeCborInt(3), encodeCborInt(-7),
    encodeCborInt(-1), encodeCborInt(1),
    encodeCborInt(-2), encodeCborBytes(new Uint8Array(xBytes)),
    encodeCborInt(-3), encodeCborBytes(new Uint8Array(yBytes))
  );

  // 1Password AAGUID: bada5566-a7aa-401f-bd96-45619a55120d
  const aaguid = Uint8Array.from(Buffer.from("bada5566a7aa401fbd9645619a55120d", "hex"));
  const credId = Uint8Array.from([11, 22, 33, 44, 55, 66, 77, 88, 99, 101, 102, 103, 104, 105, 106, 107]);
  const rpIdHash = await sha256Bytes(new TextEncoder().encode("nav.o-ous.com"));
  const flags = Uint8Array.of(0x45); // UP | UV | AT
  const signCount = Uint8Array.of(0, 0, 0, 1);
  const credIdLen = Uint8Array.of(0, credId.length);
  const regAuthData = concatBytes(rpIdHash, flags, signCount, aaguid, credIdLen, credId, coseKey);

  // attestationObject CBOR Map: {"fmt": "none", "authData": regAuthData}
  const attestationObject = concatBytes(
    encodeCborUint(5, 2),
    encodeCborText("fmt"), encodeCborText("none"),
    encodeCborText("authData"), encodeCborBytes(regAuthData)
  );
  const regClientData = bytesToBase64Url(new TextEncoder().encode(JSON.stringify({
    type: "webauthn.create",
    challenge: regOpts.challenge,
    origin: "https://nav.o-ous.com"
  })));

  // 2. 提交注册验证
  const regVerifyRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/register/verify", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({
      response: {
        clientDataJSON: regClientData,
        attestationObject: bytesToBase64Url(attestationObject)
      }
    })
  }), env);
  assert.equal(regVerifyRes.status, 201);
  const regSaved = await regVerifyRes.json();
  assert.equal(regSaved.passkey.provider, "1Password");
  assert.equal(regSaved.passkey.label, "1Password");
  const savedId = regSaved.passkey.id;

  // 3. 公开状态接口可见已启用 Passkey，但未登录时不暴露精确 passkeyCount；已登录时返回精确 passkeyCount
  const statusRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/status"), env);
  const st = await statusRes.json();
  assert.equal(st.passkeyEnabled, true);
  assert.equal("passkeyCount" in st, false);

  const authedStatusRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/status", {
    headers: { Cookie: cookieHeader }
  }), env);
  const authedSt = await authedStatusRes.json();
  assert.equal(authedSt.authenticated, true);
  assert.equal(authedSt.passkeyCount, 1);

  // 4. 发起 Passkey 登录并签名验证
  const loginOptRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/login/options", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com" }
  }), env);
  assert.equal(loginOptRes.status, 200);
  const loginOpts = await loginOptRes.json();

  const authClientBytes = new TextEncoder().encode(JSON.stringify({
    type: "webauthn.get",
    challenge: loginOpts.challenge,
    origin: "https://nav.o-ous.com"
  }));
  const assertAuthData = concatBytes(rpIdHash, Uint8Array.of(0x05), Uint8Array.of(0, 0, 0, 2));
  const clientHash = await sha256Bytes(authClientBytes);
  const signedBytes = concatBytes(assertAuthData, clientHash);
  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keyPair.privateKey,
    signedBytes
  );

  const verifyPayload = JSON.stringify({
    id: savedId,
    rawId: savedId,
    response: {
      clientDataJSON: bytesToBase64Url(authClientBytes),
      authenticatorData: bytesToBase64Url(assertAuthData),
      signature: bytesToBase64Url(new Uint8Array(sigBuf))
    }
  });

  const pkLoginRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/login/verify", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: verifyPayload
  }), env);
  assert.equal(pkLoginRes.status, 200);
  assert.ok((pkLoginRes.headers.get("Set-Cookie") || "").includes("fuyu_nav_session="));

  // 5. 同一个 challenge 重放必须失败（400）
  const replayRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/login/verify", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: verifyPayload
  }), env);
  assert.equal(replayRes.status, 400);

  // 6. 改名与解绑
  const renameRes = await navWorker.fetch(new Request(`https://nav.o-ous.com/api/auth/passkeys/${encodeURIComponent(savedId)}`, {
    method: "PATCH",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ label: "主力电脑 1Password" })
  }), env);
  assert.equal(renameRes.status, 200);

  const listRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys", {
    headers: { Cookie: cookieHeader }
  }), env);
  const listData = await listRes.json();
  assert.equal(listData.passkeys[0].label, "主力电脑 1Password");

  const delRes = await navWorker.fetch(new Request(`https://nav.o-ous.com/api/auth/passkeys/${encodeURIComponent(savedId)}`, {
    method: "DELETE",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env);
  assert.equal(delRes.status, 200);
});

test("TablissSyncModel 支持分组中文名与顺序合并，并保持旧版无 groups 文档兼容", () => {
  const localDoc = {
    version: 3,
    updatedAt: "2026-12-24T16:10:00.000Z",
    customSites: [
      { key: "s1", label: "A", url: "https://a.example.com/", groupId: "g_custom", icon: "", updatedAt: "2026-12-24T16:00:00.000Z" },
      { key: "s2", label: "B", url: "https://b.example.com/", groupId: "local", icon: "", updatedAt: "2026-12-24T16:00:00.000Z" }
    ],
    groups: [
      { id: "local", label: "本地服务", en: "Local & LAN", updatedAt: "2026-12-24T16:05:00.000Z" },
      { id: "g_custom", label: "网络代理", en: "Network & Proxy", updatedAt: "2026-12-24T16:10:00.000Z" }
    ],
    groupsUpdatedAt: "2026-12-24T16:10:00.000Z",
    iconOverrides: {},
    groupOrder: {},
    trash: []
  };

  const cloudDoc = {
    version: 3,
    updatedAt: "2026-12-24T16:05:00.000Z",
    customSites: localDoc.customSites,
    groups: [
      { id: "g_custom", label: "旧名字", updatedAt: "2026-12-24T16:00:00.000Z" },
      { id: "local", label: "本地服务", updatedAt: "2026-12-24T16:05:00.000Z" }
    ],
    groupsUpdatedAt: "2026-12-24T16:05:00.000Z",
    iconOverrides: {},
    groupOrder: {},
    trash: []
  };

  const merged = TablissSyncModel.mergeSyncDocuments(localDoc, cloudDoc);
  assert.deepEqual(merged.document.groups.map(g => g.id), ["local", "g_custom"]);
  assert.equal(merged.document.groups.find(g => g.id === "g_custom").label, "网络代理");
  assert.equal(merged.document.groups.find(g => g.id === "g_custom").en, "Network & Proxy");

  // 双方均无 groups 时不注入 groups 字段（完全兼容旧版单测与客户端）
  const legacyMerged = TablissSyncModel.mergeSyncDocuments(
    { version: 3, customSites: [], iconOverrides: {}, groupOrder: {}, trash: [] },
    { version: 3, customSites: [], iconOverrides: {}, groupOrder: {}, trash: [] }
  );
  assert.equal("groups" in legacyMerged.document, false);
});

test("v8 门禁加固：严格 CSRF、__Host- Cookie、全端下线、IPv6 /64 限流、随机 user.id 与故障闭锁", async () => {
  const env = await createTestEnv("Hardened#2026");

  // 1. 既无 Origin 又无 Sec-Fetch-Site: same-origin 的 POST 必须 403 拦截
  const missingOriginRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Hardened#2026" })
  }), env);
  assert.equal(missingOriginRes.status, 403);

  // 2. 登录签发 __Host-fuyu_nav_session 且携带 HSTS / Permissions-Policy 安全头
  const loginRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Hardened#2026" })
  }), env);
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get("Set-Cookie") || "";
  assert.ok(setCookie.startsWith("__Host-fuyu_nav_session="));
  assert.ok(loginRes.headers.get("Strict-Transport-Security")?.includes("max-age="));
  assert.ok(loginRes.headers.get("Permissions-Policy")?.includes("camera=()"));
  const cookieHeader = extractCookie(loginRes);

  // 旧版 fuyu_nav_session Cookie 名向后兼容，可平滑读取
  const legacyCookieHeader = cookieHeader.replace("__Host-fuyu_nav_session=", "fuyu_nav_session=");
  const legacyCheck = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/status", {
    headers: { Cookie: legacyCookieHeader }
  }), env);
  assert.equal((await legacyCheck.json()).authenticated, true);

  // 3. 连续两次 Passkey 注册选项应生成不同随机 user.id
  const opt1 = await (await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/register/options", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env)).json();
  const opt2 = await (await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/passkeys/register/options", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env)).json();
  assert.notEqual(opt1.user.id, opt2.user.id);

  // 4. POST /api/auth/logout-all 递增 session_epoch，旧 Cookie 立刻失效
  const logoutAllRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/logout-all", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", Cookie: cookieHeader }
  }), env);
  assert.equal(logoutAllRes.status, 200);
  const revokedRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/sync", {
    headers: { Cookie: cookieHeader }
  }), env);
  assert.equal(revokedRes.status, 401);

  // 5. IPv6 同一 /64 前缀不同后缀归一到同一桶，连续 5 次错误照样 429 锁定
  assert.equal(normaliseClientIp("2001:db8:abcd:12::1"), normaliseClientIp("2001:db8:abcd:12::beef"));
  assert.notEqual(normaliseClientIp("2001:db8:abcd:12::1"), normaliseClientIp("2001:db8:abcd:13::1"));
  for (let i = 1; i <= 5; i++) {
    const r = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://nav.o-ous.com",
        "CF-Connecting-IP": `2001:db8:abcd:99::${i}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password: "bad-" + i })
    }), env);
    assert.equal(r.status, i < 5 ? 401 : 429);
  }

  // 6. DO 故障时登录限流闭锁返回 503，避免绕过暴力防护
  const brokenEnv = {
    ...env,
    NAV_AUTH_STORE: {
      getByName: () => ({
        async fetch() { throw new Error("DO offline"); }
      })
    }
  };
  const failClosedRes = await navWorker.fetch(new Request("https://nav.o-ous.com/api/auth/login", {
    method: "POST",
    headers: { Origin: "https://nav.o-ous.com", "Content-Type": "application/json" },
    body: JSON.stringify({ password: "Hardened#2026" })
  }), brokenEnv);
  assert.equal(failClosedRes.status, 503);
});
