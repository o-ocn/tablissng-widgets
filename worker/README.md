# TablissNG 安全同步 Worker

这个 Worker 为快捷方式页面提供跨浏览器同步：

1. 浏览器使用配对后获得的设备令牌访问 Worker。旧设备可继续使用既有恢复口令。
2. Worker 使用 AES-256-GCM 加密快捷方式和自定义图标。
3. Worker 通过仅授权本仓库的 GitHub App，把密文写入 `data/sync.enc.json`。
4. GitHub App 私钥与加密材料由 Cloudflare Secrets 托管。设备配对信息保存在 SQLite Durable Object，存储设备令牌的哈希。

公开仓库中只能看到加密后的数据，不能直接读取快捷方式内容。

## Cloudflare 普通变量

- `ALLOWED_ORIGIN=https://o-ocn.github.io`
- `GITHUB_OWNER=o-ocn`
- `GITHUB_REPO=tablissng-widgets`
- `GITHUB_BRANCH=main`
- `GITHUB_DATA_PATH=data/sync.enc.json`

## Cloudflare 加密变量

- `SYNC_SECRET`
- `DATA_ENCRYPTION_KEY`（32 字节随机值的 Base64）
- `GITHUB_APP_ID`
- `GITHUB_INSTALLATION_ID`
- `GITHUB_PRIVATE_KEY`
- `PAIR_TOTP_SEED`（20 字节随机值，十六进制）
- `PAIR_ADMIN_SECRET`（32 字节随机值，十六进制）

不要把这些加密变量的值提交到 GitHub。

## 验证器配对

- 使用本机二维码工具向 Google Authenticator 登记一次。新设备在标签页直接输入六位码。
- 全局连续 5 次错误后锁住新增配对。单一来源出错后有 10 秒冷却，来源仅在 Durable Object 中保存为限频指纹。成功配对或所有者解锁后清除失败计数，已用时间步仍不可重放。
- 所有者使用 Windows 配对工具调用 /pair/unlock。管理凭据与设备令牌、恢复口令分离。锁定期间，既有设备可继续同步。
- 本机停用会立即停止同步并保留待同步编辑，联网时同时撤销本机设备授权。所有者的 /pair/devices 撤销所有验证码配对的设备时也会锁住新配对。
- 首次部署 SQLite Durable Object 时用 wrangler deploy --config worker/wrangler.toml 应用 pairing-v1。验证使用拟真数据与生产只读请求，生产设备配对由所有者输入验证码完成。
