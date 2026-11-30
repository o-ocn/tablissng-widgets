export function managementPage() {
  return new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>TablissNG 配对管理</title><style>' +
    'body{margin:2rem auto;padding:0 1.2rem;max-width:32rem;font:1rem/1.6 system-ui;color:#182033}' +
    'button{padding:.55rem .85rem;font:inherit;margin-right:.5rem}' +
    '</style><main><h1>TablissNG 配对管理</h1>' +
    '<p>给新设备开启一次配对窗口。然后在新设备输入 Google Authenticator 上的六位码。</p>' +
    '<p id="status" role="status">正在读取配对状态…</p>' +
    '<button id="open" type="button" disabled>开启 5 分钟配对</button>' +
    '<button id="close" type="button" disabled>关闭窗口</button>' +
    '<details><summary>设备遗失</summary><p>让所有通过六位码配对的设备退出。设备中的书签仍保留。</p><button id="revoke" type="button" disabled>撤销所有设备授权</button></details></main>' +
    '<script src="/pair/manage.js" defer></script></html>',
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export function managementScript() {
  const script = function () {
    const key = "tablissng-pair-admin";
    const status = document.getElementById("status");
    const open = document.getElementById("open");
    const close = document.getElementById("close");
    const revoke = document.getElementById("revoke");
    const setup = location.hash.slice(1);
    if (setup) history.replaceState(null, "", location.pathname);
    let token = setup || localStorage.getItem(key) || "";
    let expiresAt = null;
    let registered = !setup;

    async function windowState(method = "GET", notice = "") {
      open.disabled = close.disabled = revoke.disabled = true;
      if (!/^[a-f0-9]{64}$/.test(token)) {
        status.textContent = "此手机还未登记。请用本机配对工具上的管理二维码登记。";
        return;
      }
      try {
        const reply = await fetch("/pair/window", {
          method, headers: { Authorization: "Bearer " + token }, cache: "no-store",
        });
        if (reply.status === 401) {
          if (localStorage.getItem(key) === token) localStorage.removeItem(key);
          token = "";
          status.textContent = "管理授权已失效。请重新扫描管理二维码。";
          return;
        }
        if (!reply.ok) throw new Error("Request failed");
        if (!registered) {
          localStorage.setItem(key, token);
          registered = true;
        }
        open.textContent = "开启 5 分钟配对";
        const state = await reply.json();
        expiresAt = state.expiresAt;
        status.textContent = state.open
          ? "配对窗口已开启，到 " + new Date(expiresAt).toLocaleTimeString() + "，成功配对一次后关闭。"
          : notice || "配对窗口已关闭。";
        open.disabled = false;
        close.disabled = !state.open;
        revoke.disabled = false;
      } catch {
        status.textContent = "暂时无法连接。请在此页重试。";
        open.textContent = "重试";
        open.disabled = false;
      }
    }

    open.onclick = () => windowState(open.textContent === "重试" ? "GET" : "POST");
    close.onclick = () => windowState("DELETE");
    revoke.onclick = async () => {
      if (!confirm("撤销所有验证码配对设备的授权？这些设备需要重新配对。")) return;
      open.disabled = close.disabled = revoke.disabled = true;
      try {
        const reply = await fetch("/pair/devices", {
          method: "DELETE", headers: { Authorization: "Bearer " + token }, cache: "no-store",
        });
        if (!reply.ok) throw new Error("Request failed");
        await windowState("GET", "设备授权已撤销，配对窗口已关闭。");
      } catch {
        status.textContent = "暂时无法撤销，请重试。";
        open.disabled = revoke.disabled = false;
        close.disabled = !expiresAt;
      }
    };
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && expiresAt) windowState();
    });
    windowState();
  };
  return new Response("(" + script.toString() + ")();", {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

