# Contributing

欢迎提 issue / PR。这个仓库是「文本驱动 → 分镜 JSON → Remotion 逐帧渲染」的视频流水线（Remotion + ECharts + ffmpeg），
所有校验都尽量离线可跑。下面是最小要求，照着做 PR 就不会翻车。

## 环境

- Node.js ≥ 18（开发时实测 v24）
- Python ≥ 3.9（音频 / 素材脚本）
- ffmpeg 在 PATH 里（解码 / 拼接 / 响度 / 体检）
- `npm install` 装依赖

## 起手式

```bash
npm run typecheck                                   # tsc --noEmit
node scripts/compile.mjs script/v3-showcase.md out/x.json --check   # 应 0 错 0 警
node scripts/build-catalog.mjs --check              # styles/README.md 目录表与 style.json 一致
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft.mp4 --draft --no-loudnorm   # 草稿（可选，慢）
node scripts/film.mjs script/v3-showcase.md --draft --poster --webp   # 或一命令成片：compile → render → QA → 封面 / 动图
```

## PR 最小验证（每个 PR 必过）

1. `node scripts/compile.mjs <改过的稿>.md out/x.json --check` → 0 错 0 警
2. `npx tsc --noEmit`（= `npm run typecheck`）→ 通过
3. 改了画面 / 稿子：渲草稿（`--draft --no-loudnorm`）抽帧或拼图目检 + 跑 `python scripts/frame_qa.py <草稿.mp4>`（或渲时加 `--qa`）→ PASS（空白帧 / 冻结帧体检，退出码 0）；改了音频链路：给出现象/数值对照（`ffprobe` / `ebur128` / 差分脚本输出任选）。动到 `styles/` 的 `style.json` / `STYLE.md` / `reference.jpg`：跑 `node scripts/build-catalog.mjs --write` 并提交 `styles/README.md` 的更新。

CI 会跑（ubuntu）：`npm ci` → `npm run typecheck` → 三条自带稿的 `--check`（`script/v3-showcase.md` + `templates/data-lesson` + `templates/compare-lesson`）→ `node scripts/build-catalog.mjs --check` → `python -m py_compile scripts/*.py`。**CI 不跑渲染**（太慢），渲染验证请在 PR 里附结果。

Windows 本地可另跑 `node scripts/auto_compile.mjs --selftest`（离线自测：内置短稿 + 2 条 canned 回复，会真实跑一遍 `make_sample.py` 的 SAPI 配音后自动还原 `public/audio` 与 storyboard）——它依赖 Windows 中文语音，不在 CI 里。

## 回归基线

- **golden 稿**：`script/v3-showcase.md` 重新编译后 `scenes` 必须与当前一致；规范态 `public/storyboard.json` md5 应为 `94c92ca6245f13440c406634908be222`（`meta.style="default"`）。若你的改动有意改变它，PR 描述里说明并附新旧 md5。
- **改 `src/**` 会让增量段缓存（`out/_segcache`）全部失效**（key 含 srcHash），属预期行为；PR 里提一句即可。
- `compile` / TTS 会改写 `public/storyboard.json` 与 `public/audio/*`：本地试验请先备份，跑完还原后再提交。

## 代码约定

- **颜色**：组件里不写死 hex，一律走风格包 token（`styles/<id>/style.json` → `useTheme()`）；ECharts 走 `ChartECharts` 的 `themeOption()` 兜底。
- **三画幅**：版面用 `useLayout()`（`portrait / square / narrow / k`）自适应，不按像素写死 1920×1080 的坐标（overlay 组件的 `x,y` 是 0~1 屏幕比例）。
- **新组件流程**：issue 里先讲清 DSL 语法 → 改 `src/schema.ts`（zod 4）→ 在 `scripts/compile.mjs` 的 `--check` 里补校验 → 加样张脚本 → 草稿实渲 + 拼图目检。
- **动画**：必须是帧纯函数（`useCurrentFrame()`），不依赖真实时间 / 随机数（除非带固定 seed）。
- **素材**：视频先过 `scripts/normalize_clip.py --check`（h264 / yuv420p / 30fps CFR / 1s GOP / 无音轨 / faststart）→ 进 `public/` → 在 `public/ASSETS.md` 登记来源 / 授权 / 是否占位。
- **音效**：只收 CC0 或自制；统一放 `public/audio/sfx/lib/` 并在 `public/ASSETS.md` §1.1 登记。
- **文档**：改了命令或 DSL 语法，同步改 `docs/CLI.md` / `docs/DSL.md`；版本记录写进 `CHANGELOG.md`。

## 不要提交

- 任何密钥、token、`.env*`、个人邮箱/内网地址（密钥一律走环境变量：`LLM_API_KEY` / `OPENAI_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`）
- 非授权素材（网图、商业字体、影视片段）
- 绕过网络限制的脚本
- `node_modules/`、`out/`、日志、`public/audio/_variants/`（已在 `.gitignore`）

## 提交与 PR

- commit 建议 [Conventional Commits](https://www.conventionalcommits.org/)：`feat:` / `fix:` / `docs:` / `chore:` / `refactor:`
- 一题一 PR；用 PR 模板填：改了什么、怎么验证的（`--check` 输出 / tsc / 抽帧或拼图 / 音频对照）、是否动到 `src/**` 或 `public/`、文档是否同步。
- 讨论请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)；安全问题按 [SECURITY.md](SECURITY.md) 私下报，不要开公开 issue。
