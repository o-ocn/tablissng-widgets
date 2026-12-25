/**
 * 浮屿导航（nav.o-ous.com）私密门禁登录页
 * 对齐 o-ous.com 宣纸 / 深黛双主题（fuyu_long_scroll_theme）
 */

export function renderNavLoginHtml({ passkeyCount = 0 } = {}) {
  const hasPasskey = Number(passkeyCount) > 0;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f8ecd9">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<title>浮屿 · 书签导航 · 验证进入</title>
<link rel="preconnect" href="https://icons.o-ous.com" crossorigin>
<link rel="preconnect" href="https://monitor.o-ous.com" crossorigin>
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="https://icons.o-ous.com/icons/bonjourr/fuyu-home.png">
<link rel="icon" type="image/png" href="https://icons.o-ous.com/icons/bonjourr/fuyu-home.png">
<script>
(function(){
  var saved = "";
  try { saved = localStorage.getItem("fuyu_long_scroll_theme") || ""; } catch {}
  var theme = (saved === "light" || saved === "dark")
    ? saved
    : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = theme;
})();
</script>
<style>
  :root {
    --bg: #f8ecd9;
    --bg-glow: rgba(196, 152, 92, 0.16);
    --card: rgba(255, 250, 242, 0.86);
    --card-border: rgba(45, 76, 68, 0.14);
    --ink: #1e312c;
    --ink-soft: #4e665f;
    --ink-faint: #788f88;
    --accent: #1d4a40;
    --accent-hover: #14372f;
    --accent-ink: #fdf7ec;
    --input-bg: rgba(255, 255, 255, 0.78);
    --input-border: rgba(45, 76, 68, 0.2);
    --danger: #b43c32;
    --danger-bg: rgba(180, 60, 50, 0.09);
    --shadow: 0 24px 64px rgba(30, 49, 44, 0.12), 0 2px 8px rgba(30, 49, 44, 0.06);
  }
  :root[data-theme="dark"] {
    --bg: #102421;
    --bg-glow: rgba(114, 184, 162, 0.12);
    --card: rgba(21, 44, 40, 0.86);
    --card-border: rgba(235, 219, 192, 0.14);
    --ink: #f3e8d6;
    --ink-soft: #b8cbbe;
    --ink-faint: #849f96;
    --accent: #d7b47c;
    --accent-hover: #e5c693;
    --accent-ink: #132521;
    --input-bg: rgba(14, 30, 27, 0.72);
    --input-border: rgba(235, 219, 192, 0.18);
    --danger: #f08a7e;
    --danger-bg: rgba(240, 138, 126, 0.12);
    --shadow: 0 28px 72px rgba(0, 0, 0, 0.42), 0 2px 10px rgba(0, 0, 0, 0.25);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background:
      radial-gradient(640px 420px at 18% 12%, var(--bg-glow), transparent 70%),
      radial-gradient(560px 380px at 85% 88%, var(--bg-glow), transparent 72%),
      var(--bg);
    color: var(--ink);
    font-family: "PingFang SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .gate-card {
    width: 100%;
    max-width: 400px;
    background: var(--card);
    border: 1px solid var(--card-border);
    border-radius: 22px;
    padding: 32px 28px 26px;
    box-shadow: var(--shadow);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }
  .spin {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-top-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: gate-spin 0.7s linear infinite;
    flex-shrink: 0;
  }
  @keyframes gate-spin {
    to { transform: rotate(360deg); }
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
  }
  .brand-icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(196, 152, 92, 0.14);
    border: 1px solid var(--card-border);
    flex-shrink: 0;
  }
  .brand-icon img { width: 30px; height: 30px; object-fit: contain; }
  .brand-title { font-size: 19px; font-weight: 700; letter-spacing: 0.04em; }
  .brand-sub { font-size: 12.5px; color: var(--ink-faint); margin-top: 2px; }
  .notice {
    font-size: 13px;
    line-height: 1.6;
    color: var(--ink-soft);
    margin-bottom: 18px;
  }
  .btn-primary {
    width: 100%;
    border: none;
    border-radius: 12px;
    padding: 13px 16px;
    font-size: 14.5px;
    font-weight: 600;
    cursor: pointer;
    background: var(--accent);
    color: var(--accent-ink);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: transform 0.14s ease, background 0.16s ease, opacity 0.16s ease;
  }
  .btn-primary:hover { background: var(--accent-hover); }
  .btn-primary:active { transform: scale(0.985); }
  .btn-primary:disabled { opacity: 0.58; cursor: not-allowed; }
  .btn-secondary {
    width: 100%;
    border: 1px solid var(--input-border);
    border-radius: 12px;
    padding: 11px 14px;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    background: transparent;
    color: var(--ink);
    transition: background 0.16s ease, border-color 0.16s ease;
  }
  .btn-secondary:hover { background: rgba(128, 128, 128, 0.08); }
  .divider {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 18px 0 14px;
    color: var(--ink-faint);
    font-size: 12px;
  }
  .divider::before, .divider::after {
    content: "";
    flex: 1;
    height: 1px;
    background: var(--card-border);
  }
  .field { display: flex; flex-direction: column; gap: 7px; margin-bottom: 14px; }
  .field label { font-size: 12.5px; color: var(--ink-soft); font-weight: 500; }
  .field input {
    width: 100%;
    padding: 11px 13px;
    border-radius: 11px;
    border: 1px solid var(--input-border);
    background: var(--input-bg);
    color: var(--ink);
    font-size: 14px;
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .field input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px rgba(196, 152, 92, 0.22);
  }
  details.pw-drawer { margin-top: 16px; }
  details.pw-drawer summary {
    list-style: none;
    cursor: pointer;
    text-align: center;
    font-size: 12.5px;
    color: var(--ink-faint);
    padding: 6px 0;
    user-select: none;
  }
  details.pw-drawer summary::-webkit-details-marker { display: none; }
  details.pw-drawer summary:hover { color: var(--ink-soft); }
  details.pw-drawer[open] summary { margin-bottom: 12px; }
  .error-box {
    margin-top: 14px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--danger-bg);
    color: var(--danger);
    font-size: 12.5px;
    line-height: 1.5;
  }
  .hint-foot {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px solid var(--card-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12px;
    color: var(--ink-faint);
  }
  .theme-btn {
    border: 1px solid var(--card-border);
    background: transparent;
    color: var(--ink-soft);
    border-radius: 999px;
    padding: 4px 10px;
    font-size: 11.5px;
    cursor: pointer;
  }
  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); border: 0;
  }
</style>
</head>
<body>
  <main class="gate-card">
    <div class="brand">
      <div class="brand-icon">
        <img src="https://icons.o-ous.com/icons/bonjourr/fuyu-home.png" width="30" height="30" decoding="async" alt="" draggable="false">
      </div>
      <div>
        <div class="brand-title">浮屿 · 书签导航</div>
        <div class="brand-sub">nav.o-ous.com · 私人访问门禁</div>
      </div>
    </div>

    <p class="notice" id="gateNotice">
      ${hasPasskey
        ? "已启用通行密钥保护。点击下方按钮，使用 1Password、Windows Hello 指纹或面容 ID 一键进入，所有书签修改自动同步云端。"
        : "私人书签导航站已开启访问门禁。请先用管理员密码解锁进入，之后可在右上角绑定 1Password / 指纹通行密钥，免密一键登录。"}
    </p>

    <div id="passkeySection" ${hasPasskey ? "" : "hidden"}>
      <button type="button" class="btn-primary" id="passkeyLoginBtn">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Z"/>
          <circle cx="12" cy="16" r="1.5"/>
        </svg>
        <span>使用通行密钥一键登录</span>
      </button>
    </div>

    <details class="pw-drawer" id="passwordDrawer" ${hasPasskey ? "" : "open"}>
      <summary id="passwordDrawerSummary">${hasPasskey ? "改用备用管理密码登录 ▾" : "管理员密码登录"}</summary>
      <form id="passwordLoginForm" autocomplete="on">
        <input class="sr-only" type="text" name="username" value="fuyu-nav" autocomplete="${hasPasskey ? "username webauthn" : "username"}" tabindex="-1" aria-hidden="true">
        <div class="field">
          <label for="adminPasswordInput">管理员密码</label>
          <input id="adminPasswordInput" name="password" type="password" autocomplete="current-password" placeholder="请输入管理密码" required>
        </div>
        <button type="submit" class="${hasPasskey ? "btn-secondary" : "btn-primary"}" id="passwordLoginBtn">解锁进入导航</button>
      </form>
    </details>

    <div class="error-box" id="errorBox" hidden></div>

    <div class="hint-foot">
      <span>一次登录 · 90 天免重登</span>
      <button type="button" class="theme-btn" id="themeToggleBtn">切换昼夜</button>
    </div>
  </main>

<script>
(function(){
  var hasPasskey = ${hasPasskey ? "true" : "false"};
  var errorBox = document.getElementById("errorBox");
  var passkeyBtn = document.getElementById("passkeyLoginBtn");
  var pwForm = document.getElementById("passwordLoginForm");
  var pwInput = document.getElementById("adminPasswordInput");
  var pwBtn = document.getElementById("passwordLoginBtn");
  var themeBtn = document.getElementById("themeToggleBtn");

  function showError(msg) {
    errorBox.textContent = msg || "验证失败，请重试";
    errorBox.hidden = false;
  }
  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function b64uToBuf(b64u) {
    var norm = String(b64u || "").replace(/-/g, "+").replace(/_/g, "/");
    var pad = (4 - (norm.length % 4)) % 4;
    var bin = atob(norm + "=".repeat(pad));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  function bufToB64u(buf) {
    var bytes = new Uint8Array(buf);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
  }

  themeBtn.addEventListener("click", function() {
    var saved = "";
    try { saved = localStorage.getItem("fuyu_long_scroll_theme") || ""; } catch {}
    var nextMode = saved === "light" ? "dark" : (saved === "dark" ? "" : "light");
    try {
      if (nextMode) localStorage.setItem("fuyu_long_scroll_theme", nextMode);
      else localStorage.removeItem("fuyu_long_scroll_theme");
    } catch {}
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = nextMode || (prefersDark ? "dark" : "light");
    themeBtn.textContent = nextMode === "light" ? "白昼宣纸" : (nextMode === "dark" ? "夜色深黛" : "跟随系统");
  });
  (function initThemeLabel() {
    var saved = "";
    try { saved = localStorage.getItem("fuyu_long_scroll_theme") || ""; } catch {}
    themeBtn.textContent = saved === "light" ? "白昼宣纸" : (saved === "dark" ? "夜色深黛" : "跟随系统");
  })();

  var passkeyIdleHtml = passkeyBtn ? passkeyBtn.innerHTML : "";
  var pwIdleText = pwBtn ? pwBtn.textContent : "解锁进入导航";

  function setBtnBusy(btn, text) {
    if (!btn) return;
    btn.disabled = true;
    btn.innerHTML = '<span class="spin" aria-hidden="true"></span><span>' + text + '</span>';
  }

  async function submitAssertion(cred) {
    setBtnBusy(passkeyBtn, "正在验证身份…");
    var resp = await fetch("/api/auth/passkeys/login/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: cred.id,
        rawId: bufToB64u(cred.rawId),
        response: {
          clientDataJSON: bufToB64u(cred.response.clientDataJSON),
          authenticatorData: bufToB64u(cred.response.authenticatorData),
          signature: bufToB64u(cred.response.signature)
        }
      })
    });
    var data = await resp.json().catch(function() { return {}; });
    if (!resp.ok) throw new Error(data.error || "通行密钥验证失败");
    setBtnBusy(passkeyBtn, "验证通过，正在进入…");
    location.replace("/");
    return true;
  }

  async function loginWithPasskey() {
    clearError();
    if (!window.PublicKeyCredential) {
      showError("当前浏览器不支持通行密钥，请使用管理密码登录");
      return;
    }
    var navigated = false;
    setBtnBusy(passkeyBtn, "正在唤起通行密钥…");
    try {
      var optResp = await fetch("/api/auth/passkeys/login/options", { method: "POST" });
      var opts = await optResp.json().catch(function() { return {}; });
      if (!optResp.ok) throw new Error(opts.error || "无法发起通行密钥登录");
      var pubKey = {
        challenge: b64uToBuf(opts.challenge),
        rpId: opts.rpId,
        timeout: opts.timeout || 60000,
        userVerification: opts.userVerification || "preferred",
        allowCredentials: (opts.allowCredentials || []).map(function(c) {
          return { type: "public-key", id: b64uToBuf(c.id) };
        })
      };
      var cred = await navigator.credentials.get({ publicKey: pubKey });
      if (!cred) throw new Error("未获取到通行密钥响应");
      navigated = await submitAssertion(cred);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (err && err.name === "NotAllowedError") {
        showError("已取消通行密钥验证，可再次点击或改用管理密码");
      } else {
        showError(err && err.message ? err.message : "通行密钥登录失败");
      }
    } finally {
      if (!navigated && passkeyBtn) {
        passkeyBtn.disabled = false;
        passkeyBtn.innerHTML = passkeyIdleHtml;
      }
    }
  }

  if (passkeyBtn) {
    passkeyBtn.addEventListener("click", loginWithPasskey);
  }

  pwForm.addEventListener("submit", async function(e) {
    e.preventDefault();
    clearError();
    var password = pwInput.value;
    if (!password) return;
    var navigated = false;
    setBtnBusy(pwBtn, "正在验证密码…");
    try {
      var resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password })
      });
      var data = await resp.json().catch(function() { return {}; });
      if (!resp.ok) throw new Error(data.error || "密码不正确，请重试");
      setBtnBusy(pwBtn, "验证通过，正在进入…");
      navigated = true;
      location.replace("/");
    } catch (err) {
      showError(err && err.message ? err.message : "登录失败");
      pwInput.select();
    } finally {
      if (!navigated && pwBtn) {
        pwBtn.disabled = false;
        pwBtn.textContent = pwIdleText;
      }
    }
  });

  if (!hasPasskey && pwInput) {
    pwInput.focus();
  }
})();
</script>
</body>
</html>`;
}
