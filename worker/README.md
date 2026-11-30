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

- 所有者通过本机的二维码工具给 Google Authenticator 登记，再用手机相机登记手机浏览器中的配对管理页。管理页面是 Worker 的 `/pair/manage`，手机登记后收藏该页。
- 由手机管理页或本机工具开启 5 分钟配对。新设备输入六位码，成功后自动关窗。全局限制每个窗口最多 5 次错误，已使用的 TOTP 时间步不能再用。管理凭据与设备同步凭据分离。
- 本机停用时立即停止本地同步并保留待同步编辑。联网时会同时撤销对应设备授权。手机的「设备遗失」可以撤销所有验证码配对的设备并关闭当前窗口。
- 暂停新增配对时可关闭窗口。移除配对开启所需的 Secret 可在维护期间暂停新登记，既有设备授权仍由 Durable Object 验证。恢复口令及数据加密密钥为独立配置。
- SQLite Durable Object 首次部署用 `wrangler deploy --config worker/wrangler.toml` 应用 `pairing-v1`。验证只用模拟数据与生产只读请求。生产设备绑定由所有者扫码完成。
