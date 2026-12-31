# Roadmap

> 对外可见的路线（不含具体排期）。欢迎开 issue 认领。

## 离线可做（不需要额外服务 / key）

- **长版分章节**：把 `series.chapters` 从「场次标签」升级为多段/多章节结构（章节封面、跨章节的进度条、分 P 渲染）。
- **短版选场约束**：`--short` / `--variants` 目前是「首场必留 + 按权重贪心」——可加章节 / 主题约束（必须含 verdict、必须覆盖某些 label 等）。
- **更多栏目模板**：现有 `data-lesson`（数据课）与 `compare-lesson`（对比课）；欢迎新结构（时间线 / 步骤拆解 / 术语轰炸…）。
- **其余样张脚本换 CC0 音效库并重渲**：`style-swatch` / `swatch-series` / `tpl-demo` 脚本层已补 `%% sfx` 但仍指向合成三件 `audio/sfx/*.wav`，换 `lib/` 重渲。
- **更多风格包 / 拉片精修**：`styles/` 目前 default / flat-vector / hand-drawn / learned-flat；`style_learn.py` 未推断字段（fontFamily / radius / border / shadow / transition）靠人工或 VLM 精修。
- **MCP 工具扩展**：`mcp/server.mjs` 目前 4 个只读工具（compile_check / render_plan / list_templates / list_styles）；可加 `film`（跑成片并回报进度）或 `frame_qa` 之类的工具。
- **测试与 CI 增强**：`--check` 已有，但 `src/` 组件级自动化视觉回归（固定帧金标准图）还没有。

## 需要外部依赖（key / 服务 / 素材）

- **LLM 实弹**：`auto_compile.mjs` 只用 `--selftest` / `--mock` 离线验证过，真实 OpenAI 兼容端点未实测（配 `LLM_API_KEY` 即可试）。
- **云 TTS 引擎**：`tts.py` 的 `azure / volc / cosyvoice` 引擎位已预留、未接入（按「引擎契约」写 `scripts/make_audio_<engine>.py`）。
- **VLM `--refine`**：`style_learn.py` 的自动精修（把抽帧对照交给视觉模型补未推断字段）未脚本化；待配 key。
- **WhisperX 对齐**：`scripts/align.py` 为可选路径（替换近似词级时间戳），未纳入默认流程。
- **真素材替换**：`public/images/*` AI 占位图、`public/host/*` 占位插画、edge-tts 演示旁白——正式发布前替换为自有素材。
- **长版 / 正片实渲**：目前仓库内验证都基于 60s 以内的样片（草稿模式）；1080p 正片 + loudnorm 全链路在本机验证过 36.89s / 49.41s / 56.81s 三支。

## 非目标

- 不做在线服务 / 托管渲染（本地离线优先）。
- 不内置模型 API key，不替用户做 TTS 付费接入。
- 不把 Remotion 源码或改名的衍生版本打包分发（见 [NOTICE.md](../NOTICE.md)）。
