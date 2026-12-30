## 改了什么

<!-- 一句话说明改动目的；关联 issue 用 "Fixes #123" -->

## 验证（必填）

- [ ] `node scripts/compile.mjs <改过的稿>.md out/x.json --check` → 0 错 0 警（贴结尾几行）
- [ ] `npm run typecheck`（`tsc --noEmit`）通过
- [ ] 画面 / 稿子改动：草稿抽帧或拼图目检（列出看了哪几帧 / 哪个画幅）
- [ ] 音频链路改动：给出数值对照（ffprobe / ebur128 / 差分脚本输出）
- [ ] 文档同步：改了 DSL / 命令 → 改 `docs/DSL.md` / `docs/CLI.md`；版本记录 → `CHANGELOG.md`

## 是否触碰这些（勾选 / 说明）

- [ ] 改了 `src/**`（→ 段缓存 `out/_segcache` 会全部失效，属预期）
- [ ] 改了 `public/**` 素材（→ 已在 `public/ASSETS.md` 登记来源 / 授权 / 是否占位）
- [ ] 新增音效 / 素材：仅 CC0 或自制
- [ ] 无密钥、无 `.env`、无内网地址、无非授权素材

<!-- 备注 / 截图 -->
