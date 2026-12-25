/**
 * fuyu-nav (nav.o-ous.com) 私密书签导航门禁与托管同步 Worker
 *
 * - 未登录：仅开放锁屏登录页与登录接口；静态导航页与 /api/sync 全部拦截（外人完全进不来）
 * - 已登录：签发 90 天 HttpOnly + Secure + SameSite=Lax 签名会话（支持滑动续期）
 * - 支持通行密钥（WebAuthn：1Password / Windows Hello / Apple 密码）优先 + 管理密码兜底
 * - 代理 /api/sync 直连 tablissng-sync Service Binding，前端彻底免 2FA、零令牌暴露
 */

import { NavAuthStore } from "./nav-auth-do.js";
import { renderNavLoginHtml } from "./nav-login-html.js";
import {
  base64UrlToBytes,
  bytesEqual,
  bytesToBase64Url,
  randomBase64Url,
  sha256Bytes,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from "./passkey-crypto.js";

export { NavAuthStore };

const LEGACY_SESSION_COOKIE = "fuyu_nav_session";
const HOST_SESSION_COOKIE = "__Host-fuyu_nav_session";
const SESSION_TTL_SEC = 90 * 24 * 60 * 60; // 90 天
const SESSION_RENEW_THRESHOLD_SEC = 60 * 24 * 60 * 60; // 剩余不足 60 天自动续期
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const MANIFEST_JSON = JSON.stringify({
  name: "浮屿 · 书签导航",
  short_name: "浮屿导航",
  description: "个人私密书签与本地服务导航",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#f8ecd9",
  theme_color: "#183f36",
  icons: [
    {
      src: "https://icons.o-ous.com/icons/bonjourr/fuyu-home.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any"
    }
  ]
});

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const isHttps = url.protocol === "https:";

    try {
      // 1. 基础健康检查、robots.txt 与轻量 PWA 清单（均不含任何私人信息）
      if (path === "/health" && method === "GET") {
        return json({ ok: true, service: "fuyu-nav" }, 200);
      }

      if (path === "/robots.txt" && (method === "GET" || method === "HEAD")) {
        return new Response(method === "HEAD" ? null : "User-agent: *\nDisallow: /\n", {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
            ...securityHeaders(isHttps)
          }
        });
      }

      if (path === "/manifest.webmanifest" && method === "GET") {
        return new Response(MANIFEST_JSON, {
          status: 200,
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            ...securityHeaders(isHttps)
          }
        });
      }

      // 2. 校验同源 CSRF 防护（所有状态变更请求：必须显式提供合法 Origin 或 Sec-Fetch-Site: same-origin）
      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!isSameOriginRequest(request, url)) {
          return json({ error: "非法跨站请求已拦截" }, 403, {}, isHttps);
        }
      }

      const session = await verifySessionCookie(request, env, isHttps);

      // 3. 认证与通行密钥公开接口（未登录时仅暴露是否启用，不暴露具体数量）
      if (path === "/api/auth/status" && method === "GET") {
        const count = await getPasskeyCount(env);
        const body = {
          authenticated: Boolean(session),
          passkeyEnabled: count > 0,
          rpId: url.hostname
        };
        if (session) {
          body.passkeyCount = count;
        }
        return json(body, 200, {}, isHttps);
      }

      if (path === "/api/auth/login" && method === "POST") {
        return handlePasswordLogin(request, env, isHttps, ctx);
      }

      if (path === "/api/auth/logout" && method === "POST") {
        return json({ ok: true }, 200, buildClearCookieHeaders(isHttps), isHttps);
      }

      if (path === "/api/auth/passkeys/login/options" && method === "POST") {
        return handlePasskeyLoginOptions(request, url, env, isHttps);
      }

      if (path === "/api/auth/passkeys/login/verify" && method === "POST") {
        return handlePasskeyLoginVerify(request, url, env, isHttps);
      }

      // 4. 以下所有路径必须已登录
      if (!session) {
        if (path.startsWith("/api/")) {
          return json({ error: "请先登录验证" }, 401, {}, isHttps);
        }
        if (path === "/" || path === "/login" || path === "/index.html" || path === "/apps.html") {
          const count = await getPasskeyCount(env);
          return html(renderNavLoginHtml({ passkeyCount: count }), 200, {}, isHttps);
        }
        return new Response(null, {
          status: 302,
          headers: {
            Location: "/",
            "Cache-Control": "private, no-store",
            ...securityHeaders(isHttps)
          }
        });
      }

      // 若已登录访问 /login，直接回主页
      if (path === "/login" && method === "GET") {
        return new Response(null, {
          status: 302,
          headers: {
            Location: "/",
            "Cache-Control": "private, no-store",
            ...securityHeaders(isHttps)
          }
        });
      }

      const extraHeaders = {};
      if (session.shouldRenew) {
        const renewed = await createSessionCookie(env, isHttps, session.epoch);
        extraHeaders["Set-Cookie"] = renewed;
      }

      // 一键退出所有设备（提升 session_epoch，所有旧 Cookie 立即作废）
      if (path === "/api/auth/logout-all" && method === "POST") {
        await authStore(env).fetch("https://auth-store/session-epoch/bump", { method: "POST" });
        return json({ ok: true }, 200, buildClearCookieHeaders(isHttps), isHttps);
      }

      // 5. 已登录通行密钥管理接口
      if (path === "/api/auth/passkeys" && method === "GET") {
        const list = await getPasskeys(env);
        return json({
          passkeys: list.map(p => ({
            id: p.id,
            label: p.label,
            provider: p.provider,
            createdAt: p.createdAt,
            lastUsedAt: p.lastUsedAt
          }))
        }, 200, extraHeaders);
      }

      if (path === "/api/auth/passkeys/register/options" && method === "POST") {
        return handlePasskeyRegisterOptions(url, env, extraHeaders);
      }

      if (path === "/api/auth/passkeys/register/verify" && method === "POST") {
        return handlePasskeyRegisterVerify(request, url, env, extraHeaders);
      }

      if (path.startsWith("/api/auth/passkeys/") && (method === "PATCH" || method === "DELETE")) {
        const id = decodeURIComponent(path.slice("/api/auth/passkeys/".length)).trim();
        if (!id) return json({ error: "无效通行密钥 ID" }, 400, extraHeaders);
        const store = authStore(env);
        if (method === "PATCH") {
          const body = await request.json().catch(() => ({}));
          const res = await store.fetch(`https://auth-store/passkeys/${encodeURIComponent(id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ label: body.label })
          });
          const data = await res.json().catch(() => ({}));
          return json(data, res.status, extraHeaders);
        }
        const res = await store.fetch(`https://auth-store/passkeys/${encodeURIComponent(id)}`, {
          method: "DELETE"
        });
        const data = await res.json().catch(() => ({}));
        return json(data, res.status, extraHeaders);
      }

      // 6. 已登录云端书签读写代理（零前端令牌、直连 tablissng-sync）
      if (path === "/api/sync" && (method === "GET" || method === "PUT")) {
        return proxySyncRequest(request, url, env, extraHeaders);
      }

      // 6.5 已登录订阅管家近 7 天待续角标（仅汇总计数，经内部 Service Binding 鉴权拉取）
      if (path === "/api/sub-badge" && method === "GET") {
        return fetchSubBadgeSummary(env, extraHeaders, isHttps);
      }

      if (path.startsWith("/api/")) {
        return json({ error: "接口不存在" }, 404, extraHeaders);
      }

      // 7. 已登录放行静态页面与脚本：
      // - /sync-model.js（纯逻辑脚本）允许 1 小时私有缓存
      // - 主页面 HTML 强制每次回源验 Cookie（private, no-cache）并配合 ETag 返回 304，
      //   避免每次刷新重复传输 44KB 正文；退出登录时由 Clear-Site-Data 立即清空浏览器缓存
      if (!env.ASSETS) {
        return json({ error: "静态资产未绑定" }, 500, extraHeaders);
      }
      const assetRes = await env.ASSETS.fetch(request);
      const outHeaders = new Headers(assetRes.headers);
      if (path === "/sync-model.js") {
        outHeaders.set("Cache-Control", "private, max-age=3600");
        outHeaders.set("Vary", "Cookie");
      } else {
        outHeaders.set("Cache-Control", "private, no-cache");
        outHeaders.set("Vary", "Cookie");
      }
      for (const [k, v] of Object.entries(securityHeaders(isHttps))) {
        outHeaders.set(k, v);
      }
      for (const [k, v] of Object.entries(extraHeaders)) {
        outHeaders.set(k, v);
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers: outHeaders
      });
    } catch (err) {
      console.error("fuyu-nav error:", err);
      return json({ error: "服务暂时不可用，请稍后重试" }, 500, {}, isHttps);
    }
  }
};

function authStore(env) {
  return env.NAV_AUTH_STORE.getByName("owner");
}

async function fetchSubBadgeSummary(env, extraHeaders, isHttps) {
  const token = typeof env?.INTERNAL_NAV_TOKEN === "string" ? env.INTERNAL_NAV_TOKEN.trim() : "";
  if (!env?.SUBSCRIPTION_MANAGER || !token) {
    return json({ ok: false, configured: false, totalAttention: 0 }, 200, extraHeaders, isHttps);
  }
  try {
    const res = await env.SUBSCRIPTION_MANAGER.fetch("https://sub-internal/internal/due-summary", {
      method: "GET",
      headers: {
        "X-Internal-Service-Token": token,
        "X-Internal-Caller": "fuyu-nav"
      }
    });
    if (!res.ok) {
      return json({ ok: false, totalAttention: 0 }, 200, extraHeaders, isHttps);
    }
    const data = await res.json().catch(() => null);
    const overdueCount = Number.isFinite(Number(data?.overdueCount)) ? Math.max(0, Math.trunc(Number(data.overdueCount))) : 0;
    const dueSoonCount = Number.isFinite(Number(data?.dueSoonCount)) ? Math.max(0, Math.trunc(Number(data.dueSoonCount))) : 0;
    return json(
      {
        ok: true,
        overdueCount,
        dueSoonCount,
        totalAttention: overdueCount + dueSoonCount
      },
      200,
      extraHeaders,
      isHttps
    );
  } catch {
    return json({ ok: false, totalAttention: 0 }, 200, extraHeaders, isHttps);
  }
}

function securityHeaders(isHttps = true) {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'"
  };
  if (isHttps) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }
  return headers;
}

function applyHeaders(base, extra = {}) {
  const h = new Headers(base);
  if (extra instanceof Headers) {
    extra.forEach((v, k) => {
      if (k.toLowerCase() === "set-cookie") h.append(k, v);
      else h.set(k, v);
    });
  } else if (extra && typeof extra === "object") {
    for (const [k, v] of Object.entries(extra)) {
      if (Array.isArray(v)) {
        v.forEach(item => h.append(k, item));
      } else if (v !== undefined) {
        h.set(k, v);
      }
    }
  }
  return h;
}

function json(body, status = 200, extraHeaders = {}, isHttps = true) {
  return new Response(JSON.stringify(body), {
    status,
    headers: applyHeaders({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...securityHeaders(isHttps)
    }, extraHeaders)
  });
}

function html(content, status = 200, extraHeaders = {}, isHttps = true) {
  return new Response(content, {
    status,
    headers: applyHeaders({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...securityHeaders(isHttps)
    }, extraHeaders)
  });
}

function isSameOriginRequest(request, url) {
  const origin = request.headers.get("Origin");
  if (origin) {
    return origin.replace(/\/$/, "") === url.origin;
  }
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (fetchSite) {
    return fetchSite === "same-origin";
  }
  return false;
}

async function getSessionEpoch(env) {
  try {
    const res = await authStore(env).fetch("https://auth-store/session-epoch");
    if (!res.ok) return 1;
    const data = await res.json().catch(() => ({ epoch: 1 }));
    return Number(data.epoch || 1);
  } catch {
    return 1;
  }
}

async function checkPasskeyRateLimit(request, env, scope) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  try {
    const res = await authStore(env).fetch("https://auth-store/rate-limit/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip, scope })
    });
    if (!res.ok) return { limited: false, retryAfter: 0 };
    return await res.json().catch(() => ({ limited: false, retryAfter: 0 }));
  } catch {
    return { limited: false, retryAfter: 0 };
  }
}

async function getPasskeyCount(env) {
  const res = await authStore(env).fetch("https://auth-store/passkeys/count");
  const data = await res.json().catch(() => ({ count: 0 }));
  return Number(data.count || 0);
}

async function getPasskeys(env) {
  const res = await authStore(env).fetch("https://auth-store/passkeys");
  const data = await res.json().catch(() => ({ passkeys: [] }));
  return Array.isArray(data.passkeys) ? data.passkeys : [];
}

/**
 * PBKDF2-SHA256 密码哈希校验：格式 pbkdf2$sha256$<iterations>$<salt_b64u>$<hash_b64u>
 */
export async function verifyPasswordHash(password, storedHash) {
  if (!password || !storedHash) return false;
  const parts = String(storedHash).trim().split("$");
  if (parts.length !== 5 || parts[0] !== "pbkdf2" || parts[1] !== "sha256") {
    return false;
  }
  const iterations = Number(parts[2]);
  if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    return false;
  }
  const salt = base64UrlToBytes(parts[3]);
  const expected = base64UrlToBytes(parts[4]);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    baseKey,
    expected.length * 8
  ));
  return bytesEqual(derived, expected);
}

export async function hashPasswordPbkdf2(password, iterations = 100000) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    baseKey,
    256
  ));
  return `pbkdf2$sha256$${iterations}$${bytesToBase64Url(salt)}$${bytesToBase64Url(derived)}`;
}

async function passwordVersionTag(env) {
  if (!env.ADMIN_PASSWORD_HASH) return "";
  const digest = await sha256Bytes(encoder.encode("pwv:" + env.ADMIN_PASSWORD_HASH));
  return bytesToBase64Url(digest).slice(0, 12);
}

async function signHmac(message, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToBase64Url(sig);
}

async function createSessionCookie(env, isHttps, knownEpoch = null) {
  const nowSec = Math.floor(Date.now() / 1000);
  const epoch = Number.isInteger(knownEpoch) ? knownEpoch : await getSessionEpoch(env);
  const payload = {
    sub: "owner",
    pwv: await passwordVersionTag(env),
    ep: epoch,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SEC
  };
  const payloadPart = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigPart = await signHmac(payloadPart, env.SESSION_SECRET);
  const token = `${payloadPart}.${sigPart}`;
  const cookieName = isHttps ? HOST_SESSION_COOKIE : LEGACY_SESSION_COOKIE;
  const attrs = [
    `${cookieName}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_TTL_SEC}`
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

function buildClearCookie(name, isHttps) {
  const attrs = [
    `${name}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0"
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

function buildClearCookieHeaders(isHttps) {
  const cookies = isHttps
    ? [buildClearCookie(HOST_SESSION_COOKIE, true), buildClearCookie(LEGACY_SESSION_COOKIE, true)]
    : [buildClearCookie(LEGACY_SESSION_COOKIE, false)];
  return {
    "Set-Cookie": cookies,
    "Clear-Site-Data": "\"cache\""
  };
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return part.slice(idx + 1).trim();
  }
  return "";
}

async function verifySessionCookie(request, env, isHttps = true) {
  if (!env.SESSION_SECRET) return null;
  let usedLegacy = false;
  let raw = isHttps ? readCookie(request, HOST_SESSION_COOKIE) : "";
  if (!raw) {
    raw = readCookie(request, LEGACY_SESSION_COOKIE);
    if (raw && isHttps) usedLegacy = true;
  }
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot <= 0) return null;
  const payloadPart = raw.slice(0, dot);
  const sigPart = raw.slice(dot + 1);
  if (!payloadPart || !sigPart) return null;

  const expectedSig = await signHmac(payloadPart, env.SESSION_SECRET);
  if (!bytesEqual(encoder.encode(sigPart), encoder.encode(expectedSig))) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(decoder.decode(base64UrlToBytes(payloadPart)));
  } catch {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload || payload.sub !== "owner" || Number(payload.exp) <= nowSec) {
    return null;
  }

  const expectedPwv = await passwordVersionTag(env);
  if (expectedPwv && payload.pwv !== expectedPwv) {
    return null;
  }

  const currentEpoch = await getSessionEpoch(env);
  const tokenEpoch = Number.isInteger(payload.ep) ? payload.ep : 1;
  if (tokenEpoch !== currentEpoch) {
    return null;
  }

  return {
    sub: payload.sub,
    exp: Number(payload.exp),
    epoch: currentEpoch,
    shouldRenew: usedLegacy || (Number(payload.exp) - nowSec < SESSION_RENEW_THRESHOLD_SEC)
  };
}

async function handlePasswordLogin(request, env, isHttps, ctx) {
  if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) {
    return json({ error: "登录服务尚未完成初始化" }, 503, {}, isHttps);
  }
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const store = authStore(env);

  let check;
  try {
    const checkRes = await store.fetch("https://auth-store/login-attempts/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip })
    });
    if (!checkRes.ok) {
      return json({ error: "认证服务暂时繁忙，请稍后重试" }, 503, {}, isHttps);
    }
    check = await checkRes.json();
  } catch {
    return json({ error: "认证服务暂时不可用，请稍后重试" }, 503, {}, isHttps);
  }
  if (check.locked) {
    return json({ error: `尝试次数过多，请 ${check.retryAfter || 300} 秒后再试` }, 429, {}, isHttps);
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  const ok = await verifyPasswordHash(password, env.ADMIN_PASSWORD_HASH);
  if (!ok) {
    const failRes = await store.fetch("https://auth-store/login-attempts/fail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip })
    });
    const fail = await failRes.json().catch(() => ({}));
    if (fail.locked) {
      return json({ error: "连续输错多次，已暂时锁定 5 分钟" }, 429, {}, isHttps);
    }
    return json({ error: "管理员密码不正确" }, 401, {}, isHttps);
  }

  if (Number(check.failCount || 0) > 0) {
    const clearPromise = store.fetch("https://auth-store/login-attempts/clear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip })
    });
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(clearPromise);
    } else {
      await clearPromise;
    }
  }

  const cookie = await createSessionCookie(env, isHttps);
  return json({ ok: true }, 200, { "Set-Cookie": cookie }, isHttps);
}

async function handlePasskeyLoginOptions(request, url, env, isHttps) {
  const rl = await checkPasskeyRateLimit(request, env, "pk-opt");
  if (rl.limited) {
    return json({ error: `请求过于频繁，请 ${rl.retryAfter} 秒后再试` }, 429, {}, isHttps);
  }
  const challenge = randomBase64Url(32);
  const res = await authStore(env).fetch("https://auth-store/challenges/with-passkeys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challenge, kind: "login", requirePasskeys: true })
  });
  const data = await res.json().catch(() => ({ ok: false, passkeys: [] }));
  const passkeys = Array.isArray(data.passkeys) ? data.passkeys : [];
  if (!data.ok || passkeys.length === 0) {
    return json({ error: "尚未绑定任何通行密钥，请先用管理密码登录" }, 400, {}, isHttps);
  }
  return json({
    challenge,
    rpId: url.hostname,
    timeout: 60000,
    userVerification: "preferred",
    allowCredentials: passkeys.map(p => ({ id: p.id, type: "public-key" }))
  }, 200, {}, isHttps);
}

async function handlePasskeyLoginVerify(request, url, env, isHttps) {
  if (!env.SESSION_SECRET) {
    return json({ error: "登录服务未就绪" }, 503, {}, isHttps);
  }
  const rl = await checkPasskeyRateLimit(request, env, "pk-verify");
  if (rl.limited) {
    return json({ error: `验证过于频繁，请 ${rl.retryAfter} 秒后再试` }, 429, {}, isHttps);
  }
  const body = await request.json().catch(() => ({}));
  const credId = String(body.rawId || body.id || "").trim();
  const resp = body.response || {};
  if (!credId || !resp.clientDataJSON || !resp.authenticatorData || !resp.signature) {
    return json({ error: "通行密钥登录参数不完整" }, 400, {}, isHttps);
  }

  let challenge = "";
  try {
    const clientData = JSON.parse(decoder.decode(base64UrlToBytes(resp.clientDataJSON)));
    challenge = String(clientData.challenge || "");
  } catch {
    return json({ error: "无效的 clientDataJSON" }, 400, {}, isHttps);
  }

  const store = authStore(env);
  const combinedRes = await store.fetch("https://auth-store/challenges/consume-with-passkey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challenge, kind: "login", credId })
  });
  const combined = await combinedRes.json().catch(() => ({ valid: false, passkey: null }));
  if (!combined.valid) {
    return json({ error: "登录请求已过期或重复提交，请重试" }, 400, {}, isHttps);
  }
  if (!combined.passkey) {
    return json({ error: "未识别的通行密钥" }, 401, {}, isHttps);
  }
  const passkey = combined.passkey;

  try {
    const verified = await verifyAuthenticationResponse({
      clientDataJSON: resp.clientDataJSON,
      authenticatorData: resp.authenticatorData,
      signature: resp.signature,
      expectedChallenge: challenge,
      expectedOrigin: url.origin,
      expectedRpId: url.hostname,
      storedCredential: passkey
    });

    await store.fetch(`https://auth-store/passkeys/${encodeURIComponent(credId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signCount: verified.newSignCount })
    });
  } catch (err) {
    return json({ error: err?.message || "通行密钥校验失败" }, 401, {}, isHttps);
  }

  const cookie = await createSessionCookie(env, isHttps);
  return json({ ok: true }, 200, { "Set-Cookie": cookie }, isHttps);
}

async function handlePasskeyRegisterOptions(url, env, extraHeaders) {
  const challenge = randomBase64Url(32);
  const res = await authStore(env).fetch("https://auth-store/challenges/with-passkeys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challenge, kind: "register" })
  });
  const data = await res.json().catch(() => ({ passkeys: [] }));
  const passkeys = Array.isArray(data.passkeys) ? data.passkeys : [];
  // 每次绑定生成独立 user.id，避免同设备平台认证器覆盖旧密钥
  const uniqueUserId = randomBase64Url(32);
  return json({
    challenge,
    rp: { name: "浮屿书签导航", id: url.hostname },
    user: {
      id: uniqueUserId,
      name: "o-ous@nav",
      displayName: "浮屿导航"
    },
    pubKeyCredParams: [
      { type: "public-key", alg: -7 },
      { type: "public-key", alg: -257 }
    ],
    timeout: 60000,
    attestation: "none",
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred"
    },
    excludeCredentials: passkeys.map(p => ({ id: p.id, type: "public-key" }))
  }, 200, extraHeaders);
}

async function handlePasskeyRegisterVerify(request, url, env, extraHeaders) {
  const body = await request.json().catch(() => ({}));
  const resp = body.response || {};
  if (!resp.clientDataJSON || !resp.attestationObject) {
    return json({ error: "通行密钥注册参数不完整" }, 400, extraHeaders);
  }

  let challenge = "";
  try {
    const clientData = JSON.parse(decoder.decode(base64UrlToBytes(resp.clientDataJSON)));
    challenge = String(clientData.challenge || "");
  } catch {
    return json({ error: "无效的 clientDataJSON" }, 400, extraHeaders);
  }

  const store = authStore(env);
  const consumeRes = await store.fetch("https://auth-store/challenges/consume", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challenge, kind: "register" })
  });
  const consumed = await consumeRes.json().catch(() => ({ valid: false }));
  if (!consumed.valid) {
    return json({ error: "绑定请求已过期，请重新点击绑定" }, 400, extraHeaders);
  }

  let verified;
  try {
    verified = await verifyRegistrationResponse({
      clientDataJSON: resp.clientDataJSON,
      attestationObject: resp.attestationObject,
      expectedChallenge: challenge,
      expectedOrigin: url.origin,
      expectedRpId: url.hostname
    });
  } catch (err) {
    return json({ error: err?.message || "通行密钥注册校验失败" }, 400, extraHeaders);
  }

  const customLabel = typeof body.label === "string" ? body.label.trim().slice(0, 48) : "";
  const saveRes = await store.fetch("https://auth-store/passkeys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: verified.credentialId,
      alg: verified.alg,
      publicKeyJwk: verified.publicKeyJwk,
      signCount: verified.signCount,
      aaguid: verified.aaguid,
      provider: verified.provider,
      label: customLabel || verified.provider || "通行密钥"
    })
  });
  const saved = await saveRes.json().catch(() => ({}));
  return json(saved, saveRes.status, extraHeaders);
}

async function proxySyncRequest(request, url, env, extraHeaders) {
  if (!env.SYNC_SECRET) {
    return json({ error: "云端同步凭据未配置" }, 503, extraHeaders);
  }
  const headers = new Headers({
    Authorization: `Bearer ${env.SYNC_SECRET}`,
    Origin: url.origin
  });
  let bodyText;
  if (request.method === "PUT") {
    headers.set("Content-Type", "application/json");
    bodyText = await request.text();
  }

  const targetReq = new Request("https://tablissng-sync.o-ous.workers.dev/sync", {
    method: request.method,
    headers,
    body: bodyText
  });

  const upstream = env.SYNC_SERVICE
    ? await env.SYNC_SERVICE.fetch(targetReq)
    : await fetch(targetReq);

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...securityHeaders(),
      ...extraHeaders
    }
  });
}
