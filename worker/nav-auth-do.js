/**
 * NavAuthStore (SQLite Durable Object)
 *
 * 为 nav.o-ous.com 提供强一致性的：
 * - 通行密钥（Passkey）公钥与元数据存储
 * - 一次性 WebAuthn Challenge（5 分钟过期，验证消费即删，彻底防重放）
 * - 登录密码防爆破限流（同一来源 5 分钟内连续错 5 次锁定 5 分钟）
 */

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_PASSKEYS = 20;
const MAX_LOGIN_FAILS = 5;
const MAX_GLOBAL_LOGIN_FAILS = 25;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_LOCK_MS = 5 * 60 * 1000;
const PASSKEY_RATE_LIMIT_MAX = 20;
const PASSKEY_RATE_WINDOW_MS = 60 * 1000;

/**
 * 归一化客户端 IP：IPv6 归并到 /64 前缀防换后缀绕过，IPv4 保持不变
 */
export function normaliseClientIp(rawIp) {
  const s = String(rawIp || "unknown").trim().toLowerCase().slice(0, 80);
  if (!s || s === "unknown" || !s.includes(":")) return s || "unknown";
  // 去掉方括号或端口号
  const cleaned = s.replace(/^\[|\]$/g, "").split("%")[0];
  const parts = cleaned.split("::");
  let groups = [];
  if (parts.length === 2) {
    const left = parts[0] ? parts[0].split(":").filter(Boolean) : [];
    const right = parts[1] ? parts[1].split(":").filter(Boolean) : [];
    const missing = Math.max(0, 8 - left.length - right.length);
    groups = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    groups = cleaned.split(":");
  }
  if (groups.length < 4) return cleaned;
  return groups.slice(0, 4).map(g => g.padStart(4, "0")).join(":") + "::/64";
}

export class NavAuthStore {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS passkeys (
        id TEXT PRIMARY KEY,
        alg INTEGER NOT NULL,
        public_key_jwk TEXT NOT NULL,
        sign_count INTEGER NOT NULL DEFAULT 0,
        aaguid TEXT NOT NULL DEFAULT '',
        provider TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        last_used_at TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS challenges (
        challenge TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS login_attempts (
        ip TEXT PRIMARY KEY,
        fail_count INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS session_meta (
        key TEXT PRIMARY KEY,
        value INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS rate_limits (
        bucket TEXT PRIMARY KEY,
        count INTEGER NOT NULL DEFAULT 0,
        window_start INTEGER NOT NULL DEFAULT 0
      );
      INSERT OR IGNORE INTO session_meta (key, value) VALUES ('epoch', 1);
    `);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const now = Date.now();

    try {
      // 1. 通行密钥数量（公开状态接口只查数量）
      if (path === "/passkeys/count" && method === "GET") {
        const row = this.sql.exec("SELECT COUNT(*) AS cnt FROM passkeys").one();
        return json({ count: Number(row?.cnt || 0) });
      }

      // 2. 通行密钥列表
      if (path === "/passkeys" && method === "GET") {
        const rows = this.sql.exec(
          "SELECT id, alg, public_key_jwk, sign_count, aaguid, provider, label, created_at, last_used_at FROM passkeys ORDER BY created_at ASC"
        ).toArray();
        return json({
          passkeys: rows.map(r => ({
            id: r.id,
            alg: Number(r.alg),
            publicKeyJwk: JSON.parse(r.public_key_jwk),
            signCount: Number(r.sign_count || 0),
            aaguid: r.aaguid || "",
            provider: r.provider || "",
            label: r.label || "",
            createdAt: r.created_at,
            lastUsedAt: r.last_used_at || ""
          }))
        });
      }

      // 3. 保存新通行密钥
      if (path === "/passkeys" && method === "POST") {
        const body = await request.json();
        const cntRow = this.sql.exec("SELECT COUNT(*) AS cnt FROM passkeys").one();
        if (Number(cntRow?.cnt || 0) >= MAX_PASSKEYS) {
          return json({ error: "最多支持绑定 20 枚通行密钥" }, 400);
        }
        const id = String(body.id || "").trim();
        if (!id) return json({ error: "缺少通行密钥 ID" }, 400);
        const nowIso = new Date(now).toISOString();
        const label = String(body.label || body.provider || "通行密钥").trim().slice(0, 48);
        this.sql.exec(
          `INSERT OR REPLACE INTO passkeys
            (id, alg, public_key_jwk, sign_count, aaguid, provider, label, created_at, last_used_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          Number(body.alg),
          JSON.stringify(body.publicKeyJwk),
          Number(body.signCount || 0),
          String(body.aaguid || ""),
          String(body.provider || ""),
          label,
          nowIso,
          ""
        );
        return json({
          ok: true,
          passkey: {
            id,
            provider: String(body.provider || ""),
            label,
            createdAt: nowIso,
            lastUsedAt: ""
          }
        }, 201);
      }

      // 4. 查询/更新/删除单枚通行密钥
      if (path.startsWith("/passkeys/")) {
        const id = decodeURIComponent(path.slice("/passkeys/".length)).trim();
        if (!id) return json({ error: "无效 ID" }, 400);

        if (method === "GET") {
          const rows = this.sql.exec(
            "SELECT id, alg, public_key_jwk, sign_count, aaguid, provider, label, created_at, last_used_at FROM passkeys WHERE id = ?",
            id
          ).toArray();
          if (rows.length === 0) return json({ error: "未找到该通行密钥" }, 404);
          const r = rows[0];
          return json({
            passkey: {
              id: r.id,
              alg: Number(r.alg),
              publicKeyJwk: JSON.parse(r.public_key_jwk),
              signCount: Number(r.sign_count || 0),
              aaguid: r.aaguid || "",
              provider: r.provider || "",
              label: r.label || "",
              createdAt: r.created_at,
              lastUsedAt: r.last_used_at || ""
            }
          });
        }

        if (method === "PATCH") {
          const body = await request.json();
          const exists = this.sql.exec("SELECT id FROM passkeys WHERE id = ?", id).toArray();
          if (exists.length === 0) return json({ error: "未找到该通行密钥" }, 404);

          if (typeof body.label === "string") {
            const label = body.label.trim().slice(0, 48);
            if (!label) return json({ error: "备注名称不能为空" }, 400);
            this.sql.exec("UPDATE passkeys SET label = ? WHERE id = ?", label, id);
          }
          if (Number.isFinite(Number(body.signCount))) {
            this.sql.exec(
              "UPDATE passkeys SET sign_count = ?, last_used_at = ? WHERE id = ?",
              Number(body.signCount),
              new Date(now).toISOString(),
              id
            );
          }
          return json({ ok: true });
        }

        if (method === "DELETE") {
          const exists = this.sql.exec("SELECT id FROM passkeys WHERE id = ?", id).toArray();
          if (exists.length === 0) return json({ error: "未找到该通行密钥" }, 404);
          this.sql.exec("DELETE FROM passkeys WHERE id = ?", id);
          return json({ ok: true });
        }
      }

      // 5. 创建一次性 challenge
      if (path === "/challenges" && method === "POST") {
        this.sql.exec("DELETE FROM challenges WHERE expires_at <= ?", now);
        const body = await request.json();
        const challenge = String(body.challenge || "").trim();
        const kind = body.kind === "register" ? "register" : "login";
        if (!challenge) return json({ error: "缺少 challenge" }, 400);
        this.sql.exec(
          "INSERT OR REPLACE INTO challenges (challenge, kind, expires_at) VALUES (?, ?, ?)",
          challenge,
          kind,
          now + CHALLENGE_TTL_MS
        );
        return json({ ok: true }, 201);
      }

      // 5b. 原子合并：一次往返同时读取通行密钥列表并写入 challenge（省去 1 次 DO RTT）
      if (path === "/challenges/with-passkeys" && method === "POST") {
        this.sql.exec("DELETE FROM challenges WHERE expires_at <= ?", now);
        const body = await request.json();
        const challenge = String(body.challenge || "").trim();
        const kind = body.kind === "register" ? "register" : "login";
        const requirePasskeys = Boolean(body.requirePasskeys);
        if (!challenge) return json({ error: "缺少 challenge" }, 400);

        const rows = this.sql.exec(
          "SELECT id, alg, public_key_jwk, sign_count, aaguid, provider, label, created_at, last_used_at FROM passkeys ORDER BY created_at ASC"
        ).toArray();
        const passkeys = rows.map(r => ({
          id: r.id,
          alg: Number(r.alg),
          publicKeyJwk: JSON.parse(r.public_key_jwk),
          signCount: Number(r.sign_count || 0),
          aaguid: r.aaguid || "",
          provider: r.provider || "",
          label: r.label || "",
          createdAt: r.created_at,
          lastUsedAt: r.last_used_at || ""
        }));

        if (requirePasskeys && passkeys.length === 0) {
          return json({ ok: false, passkeys: [] }, 200);
        }

        this.sql.exec(
          "INSERT OR REPLACE INTO challenges (challenge, kind, expires_at) VALUES (?, ?, ?)",
          challenge,
          kind,
          now + CHALLENGE_TTL_MS
        );
        return json({ ok: true, passkeys }, 201);
      }

      // 6. 原子消费 challenge（验证即删）
      if (path === "/challenges/consume" && method === "POST") {
        this.sql.exec("DELETE FROM challenges WHERE expires_at <= ?", now);
        const body = await request.json();
        const challenge = String(body.challenge || "").trim();
        const kind = body.kind === "register" ? "register" : "login";
        const rows = this.sql.exec(
          "SELECT challenge FROM challenges WHERE challenge = ? AND kind = ? AND expires_at > ?",
          challenge,
          kind,
          now
        ).toArray();
        if (rows.length === 0) {
          return json({ valid: false }, 200);
        }
        this.sql.exec("DELETE FROM challenges WHERE challenge = ?", challenge);
        return json({ valid: true }, 200);
      }

      // 6b. 原子合并：一次往返消费 login challenge 并读取目标通行密钥（省去 1 次 DO RTT）
      if (path === "/challenges/consume-with-passkey" && method === "POST") {
        this.sql.exec("DELETE FROM challenges WHERE expires_at <= ?", now);
        const body = await request.json();
        const challenge = String(body.challenge || "").trim();
        const kind = body.kind === "register" ? "register" : "login";
        const credId = String(body.credId || "").trim();
        const cRows = this.sql.exec(
          "SELECT challenge FROM challenges WHERE challenge = ? AND kind = ? AND expires_at > ?",
          challenge,
          kind,
          now
        ).toArray();
        if (cRows.length === 0) {
          return json({ valid: false, passkey: null }, 200);
        }
        this.sql.exec("DELETE FROM challenges WHERE challenge = ?", challenge);
        if (!credId) {
          return json({ valid: true, passkey: null }, 200);
        }
        const pRows = this.sql.exec(
          "SELECT id, alg, public_key_jwk, sign_count, aaguid, provider, label, created_at, last_used_at FROM passkeys WHERE id = ?",
          credId
        ).toArray();
        if (pRows.length === 0) {
          return json({ valid: true, passkey: null }, 200);
        }
        const r = pRows[0];
        return json({
          valid: true,
          passkey: {
            id: r.id,
            alg: Number(r.alg),
            publicKeyJwk: JSON.parse(r.public_key_jwk),
            signCount: Number(r.sign_count || 0),
            aaguid: r.aaguid || "",
            provider: r.provider || "",
            label: r.label || "",
            createdAt: r.created_at,
            lastUsedAt: r.last_used_at || ""
          }
        }, 200);
      }

      // 7. 密码登录防爆破检查与记录（支持 IPv6 /64 归并 + 全站兜底限流 + 自动清理过期记录）
      if (path === "/login-attempts/check" && method === "POST") {
        const body = await request.json();
        const ip = normaliseClientIp(body.ip);
        this.sql.exec(
          "DELETE FROM login_attempts WHERE locked_until <= ? AND updated_at < ?",
          now,
          now - LOGIN_WINDOW_MS * 12
        );
        const rows = this.sql.exec(
          "SELECT ip, fail_count, locked_until, updated_at FROM login_attempts WHERE ip IN (?, '__global__')",
          ip
        ).toArray();
        let ipFail = 0;
        let maxRetry = 0;
        for (const row of rows) {
          if (row.ip === ip) ipFail = Number(row.fail_count || 0);
          if (Number(row.locked_until) > now) {
            maxRetry = Math.max(maxRetry, Math.ceil((Number(row.locked_until) - now) / 1000));
          }
        }
        if (maxRetry > 0) {
          return json({ locked: true, retryAfter: maxRetry, failCount: ipFail });
        }
        return json({ locked: false, retryAfter: 0, failCount: ipFail });
      }

      if (path === "/login-attempts/fail" && method === "POST") {
        const body = await request.json();
        const ip = normaliseClientIp(body.ip);
        const recordFail = (bucket, threshold) => {
          const rows = this.sql.exec(
            "SELECT fail_count, updated_at FROM login_attempts WHERE ip = ?",
            bucket
          ).toArray();
          let nextFails = 1;
          if (rows.length > 0 && now - Number(rows[0].updated_at || 0) <= LOGIN_WINDOW_MS) {
            nextFails = Number(rows[0].fail_count || 0) + 1;
          }
          const lockedUntil = nextFails >= threshold ? now + LOGIN_LOCK_MS : 0;
          this.sql.exec(
            `INSERT OR REPLACE INTO login_attempts (ip, fail_count, locked_until, updated_at)
             VALUES (?, ?, ?, ?)`,
            bucket,
            nextFails,
            lockedUntil,
            now
          );
          return { nextFails, lockedUntil };
        };
        const ipRes = recordFail(ip, MAX_LOGIN_FAILS);
        const globalRes = recordFail("__global__", MAX_GLOBAL_LOGIN_FAILS);
        const lockedUntil = Math.max(ipRes.lockedUntil, globalRes.lockedUntil);
        return json({
          failCount: ipRes.nextFails,
          locked: lockedUntil > now,
          retryAfter: lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0
        });
      }

      if (path === "/login-attempts/clear" && method === "POST") {
        const body = await request.json();
        const ip = normaliseClientIp(body.ip);
        this.sql.exec("DELETE FROM login_attempts WHERE ip = ?", ip);
        return json({ ok: true });
      }

      // 8. 会话全局纪元（支持一键退出所有设备）
      if (path === "/session-epoch" && method === "GET") {
        const row = this.sql.exec("SELECT value FROM session_meta WHERE key = 'epoch'").one();
        return json({ epoch: Number(row?.value || 1) });
      }

      if (path === "/session-epoch/bump" && method === "POST") {
        this.sql.exec("INSERT OR IGNORE INTO session_meta (key, value) VALUES ('epoch', 1)");
        this.sql.exec("UPDATE session_meta SET value = value + 1 WHERE key = 'epoch'");
        const row = this.sql.exec("SELECT value FROM session_meta WHERE key = 'epoch'").one();
        return json({ ok: true, epoch: Number(row?.value || 2) });
      }

      // 9. Passkey 接口轻量限流（单 IP 前缀每分钟最多 20 次）
      if (path === "/rate-limit/check" && method === "POST") {
        const body = await request.json();
        const ip = normaliseClientIp(body.ip);
        const scope = String(body.scope || "passkey").slice(0, 32);
        const bucket = `${scope}:${ip}`;
        const limit = Number(body.limit) || PASSKEY_RATE_LIMIT_MAX;
        const windowMs = Number(body.windowMs) || PASSKEY_RATE_WINDOW_MS;
        this.sql.exec("DELETE FROM rate_limits WHERE window_start < ?", now - windowMs * 5);
        const rows = this.sql.exec(
          "SELECT count, window_start FROM rate_limits WHERE bucket = ?",
          bucket
        ).toArray();
        let count = 1;
        let windowStart = now;
        if (rows.length > 0 && now - Number(rows[0].window_start || 0) < windowMs) {
          count = Number(rows[0].count || 0) + 1;
          windowStart = Number(rows[0].window_start);
        }
        this.sql.exec(
          "INSERT OR REPLACE INTO rate_limits (bucket, count, window_start) VALUES (?, ?, ?)",
          bucket,
          count,
          windowStart
        );
        if (count > limit) {
          const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
          return json({ limited: true, retryAfter }, 200);
        }
        return json({ limited: false, retryAfter: 0 }, 200);
      }

      return json({ error: "not_found" }, 404);
    } catch (err) {
      console.error("NavAuthStore error:", err);
      return json({ error: "store_error" }, 500);
    }
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}
