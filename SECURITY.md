# Security Policy

## Supported versions

只维护 `main` 分支上最新代码（预发布阶段 `0.x` / `5.x`，无 LTS 分支）。

## Reporting a vulnerability

- **首选**：在本仓库的 **Security → Report a vulnerability**（GitHub Private Vulnerability Reporting）私下提交；
  若该入口未开启，请通过维护者 GitHub 个人主页所列联系方式私下联系。
- **请不要**为安全问题开公开 issue。
- 尽力在 48 小时内确认收到；修复后会在 CHANGELOG / release notes 里致谢（如你愿意）。

## 威胁面与现状（如实说明）

本工具是**本地运行的离线优先流水线**（读本地 Markdown / JSON → 调本地 ffmpeg / Remotion），没有常驻服务、没有自建后端。已知的边界：

- **不可信的稿件 / 数据**：`scripts/compile.mjs` 解析 Markdown DSL 与 `data.json`，`{{占位符}}` 只是字符串替换（无 eval）；`ChartECharts` 的 `option` 直接来自 `data.json` 并交给 ECharts 渲染。**只编译你自己信任的稿件与数据**。
- **LLM 外发**：`scripts/auto_compile.mjs` 会把你的口播稿发给**你配置的** OpenAI 兼容端点（`LLM_BASE_URL`），请勿投喂敏感内容；不配置 key 不会调用（`--selftest` / `--mock` 完全离线）。
- **密钥**：仓库不含任何密钥；`auto_compile.mjs` 只读环境变量 `LLM_API_KEY` / `OPENAI_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`。请不要把 key 写进脚本或稿件。
- **浏览器**：渲染用 Remotion + Chromium Headless（或 `--browser` 指定的本机 Edge/Chrome），跟随 Remotion 官方安全更新。
- **第三方依赖**：`npm audit` / Dependabot 可自行开启；依赖许可见 [NOTICE.md](NOTICE.md)。

## Out of scope

- 样例占位素材（AI 生成图 / edge-tts 旁白）的版权或使用范围问题 —— 请开普通 issue，见 [NOTICE.md](NOTICE.md)。
- 你自己机器上代理 / 网络配置导致的问题。
- 渲染性能与 OOM（见 `docs/ARCHITECTURE.md`「内存」一节）。
