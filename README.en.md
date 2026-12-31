# explainer-video

**A text-driven explainer-video pipeline** — compile an annotated Markdown script (DSL v2) into a storyboard JSON, then let Remotion render it frame by frame into 16:9 / 9:16 / 1:1 videos.

[简体中文](README.md) · [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%E2%89%A518-339933)](package.json)
[![Remotion](https://img.shields.io/badge/Remotion-4.0.550-0b84f3)](https://www.remotion.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> Compile annotated Markdown scripts (DSL v2) into 16:9 / 9:16 / 1:1 explainer videos — Remotion + ECharts + TTS + ffmpeg.

![Compare-lesson template · three aspect ratios](docs/assets/preview-compare-lesson.png)

## What it is

```
script/*.md (DSL v2)  ──compile.mjs──▶  storyboard.json  ──Remotion──▶  h264+aac video
     │                  (templates / check)  │                  │
     │                                       │                  └─ loudnorm −14 LUFS / −1 dBTP
     └─ TTS（edge-tts / SAPI / cloud）→ narration.wav + words.json（word-level timestamps）+ timings.json
```

- **One script, many cuts**: a single `series: {...}` front-matter line adds series packaging (intro bug / corner badge / chapter bar / progress bar / end card); `short: N` / `--variants` auto-cuts a short version (sliced narration + re-timed word timestamps).
- **Three aspect ratios**: `ExplainerVideo16x9` / `ExplainerVideo9x16` / `ExplainerVideo1x1` read the same storyboard; components adapt via `useLayout()`.
- **18 visual components**: title card / stat pop / definition card / line chart / ECharts / compare card / polaroid / host PiP / callout ring / spotlight / keyword stamp / number hit / magnifier / web-shot window / B-roll clip …
- **Show templates**: `templates/data-lesson` (data lesson) and `templates/compare-lesson` (comparison lesson) — swap one `data.json` to produce a new episode.
- **Style packs, three-piece set**: `styles/<id>/` = `style.json` (single source of truth for tokens) + `STYLE.md` (art brief: palette table / type scale / layout density / camera tone / best-fit topics) + `reference.jpg` (same-frame reference still). Four packs ship: Midnight Tech / Flat Vector / Hand-drawn Paper / a learned-demo pack. One front-matter line `style:` switches the whole pack; `scripts/style_learn.py` can learn a draft pack offline from a reference video; `scripts/build-catalog.mjs` generates the catalog table in `styles/README.md` from `style.json` (CI runs `--check`).
- **Compile-time static check** `--check` (missing assets / unmatched `on=` word anchors / out-of-bounds / estimated overlay occlusion / chart option JSON…) plus `--suggest-cuts` and `--auto-cuts`.
- **Render orchestration** `render.mjs`: draft vs final, scene-level incremental cache (re-render only the edited scene + its neighbour), concat, loudness normalisation; `--qa` runs the frame-sampling QA automatically after rendering.
- **One-command film** `scripts/film.mjs`: `node scripts/film.mjs script/x.md [--draft|--final] [--aspect 16:9|9:16|1:1|all] [--poster] [--webp]` chains compile --check → (optional `--tts`) → render → frame_qa → poster PNG / animated WebP; `--aspect all` renders all three ratios in one go.
- **3D cutaway / exploded view (standalone entry)**: `src/car3d/` builds procedural geometry with three.js (`@remotion/three` ThreeCanvas); the `CarCutaway3D` example is a 15s 3D cutaway of an EV skateboard chassis (`npx remotion render src/car3d/index.ts CarCutaway3D out/car3d.mp4 --gl=angle`); it does not go through the storyboard pipeline.
- **Sound**: edge-tts neural voices (real WordBoundary word timestamps) / offline SAPI fallback / `tts.py` multi-engine entry; BGM auto-ducking with 4 switchable beds (editorial / minimal / cyber / warm, `scripts/make_bgm.py`); a CC0 recorded SFX library of 18 sounds (including v5.6 foley: keyboard / data / blip / swipe / scroll / stamp).
- **MCP shim** (optional): `mcp/server.mjs`, a zero-dependency stdio server exposing `compile_check` / `render_plan` / `list_templates` / `list_styles` to coding agents (see [mcp/README.md](mcp/README.md)).
- **LLM loop** (optional): `scripts/auto_compile.mjs` turns a plain narration draft → DSL → TTS → feeds `--check` failures back for retries (`--selftest` works offline).

| Compare-lesson template (49.4s · 16:9) | Short cut (19.2s · three ratios) | Style-pack trio |
|---|---|---|
| ![](docs/assets/preview-compare-lesson.png) | ![](docs/assets/preview-compare-lesson-short.png) | ![](docs/assets/preview-style-swatch.png) |

> More previews: `docs/assets/preview-styles-series.png` (light packs × series packaging / square) and `docs/assets/preview-style-learn.png` (style-learning comparison);
> static gallery page: [docs/index.html](docs/index.html) (GitHub Pages: contact sheets + style-pack reference stills + links to draft videos).
> Full draft videos (compare lesson 16:9 / 9:16 / 1:1 + three short cuts) live in GitHub Releases.

## Sample scripts shipped in the repo

- `script/v3-showcase.md` — "How ASIL is rated", ~37s, 4 scenes, all five v3 components on screen (**the script `public/storyboard.json` is currently built from**, edge neural voice)
- `script/auto-safety.md` — "Functional safety in brief", ~57s one-minute demo, 5 scenes
- `script/sample.md` — "Why trusts shrank", 46s, almost all 13 v2 components
- `script/why-safety.md` — episode 04 "Why automotive functional safety", 6 scenes 57s, `series:` packaging + end card
- `script/style-swatch.md` / `script/swatch-series.md` — style-pack trio / multi-cut swatch

> Both show templates ship with example data (compare-lesson ep. 01 / data-lesson ep. 03) that passes `--check` as-is; the rendered examples were produced by copying `templates/<template>/` to `script/<column>/` and editing `vars.json`, so no second copy is stored in the repo (see [docs/TEMPLATES.md](docs/TEMPLATES.md)).

After `npm install` you can reproduce or rewrite any of them for the next episode; the repo ships sample audio for v3-showcase (`public/audio/*`) —
⚠️ re-running TTS or compiling into `public/storyboard.json` overwrites it, so back it up or write to `out/` first.

## Quick start

Requirements: Node.js ≥ 18 (tested on v24), Python ≥ 3.9, ffmpeg (optional for pure rendering; needed for audio / concat / loudness / asset checks).

```bash
npm install

# 0) One-command film: compile --check → render → frame QA → poster PNG + animated WebP
#    (--aspect all renders all three ratios; --tts edge re-voices first; --final for the final cut)
node scripts/film.mjs script/v3-showcase.md --draft --poster --webp

# 1) Compile DSL → storyboard (--check runs the static checks; proceed at 0 errors / 0 warnings)
node scripts/compile.mjs script/v3-showcase.md out/x.json --check

# 2) Render a draft (960×540, for review)
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft_16x9.mp4 --draft --no-loudnorm

# 2b) Frame-sampling QA on the output: blank frames / frozen frames (or attach --qa to render.mjs)
python scripts/frame_qa.py out/draft_16x9.mp4

# 3) Final cut (1080p + scene-level incremental cache + loudness normalisation)
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/video_16x9.mp4 --incremental

# 4) Re-voice after editing (optional: edge-tts neural voices, needs network + pip install edge-tts)
python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/v3-showcase.md public/storyboard.json --check

# 5) Live timeline preview in the browser
npm run studio
```

Starting a new episode (template): copy `templates/compare-lesson/` to `script/<column>/` → edit `data.json` / `vars.json` → `--check` → voice → draft → final. Details in [docs/TEMPLATES.md](docs/TEMPLATES.md) (Chinese).

Template self-check (does not write to `public/`, run freely):

```bash
node scripts/compile.mjs templates/data-lesson/script.template.md out/_tpl/storyboard.json --check        # data-lesson template
node scripts/compile.mjs templates/compare-lesson/script.template.md out/_tpl2/storyboard.json --check   # compare-lesson template (est. 8 scenes, 59.56s)
```

## Repository layout

```
explainer-video/
├─ script/            sample & production scripts (DSL v2 Markdown; subdirs = template instances / swatches)
├─ src/               Remotion project: 3 compositions, 18 components, theme / layout / camera / transitions; car3d/ = standalone three.js 3D cutaway entry
├─ scripts/           compile.mjs · render.mjs · film.mjs (one-command film) · bgm_synth.py / make_bgm.py (BGM beds) · build-catalog.mjs (style catalog) · audio / loudness / assets / style-learn / frame-QA scripts
├─ public/            storyboard.json, assets (images / clips / host / audio) + ASSETS.md licence register
├─ styles/            style packs (default / flat-vector / hand-drawn / learned-flat; each = style.json + STYLE.md + reference.jpg) + README
├─ templates/         show templates: data-lesson / compare-lesson
├─ mcp/               MCP shim: zero-dependency stdio server (compile_check / render_plan / list_templates / list_styles)
├─ prompts/           system prompt for LLMs writing DSL (compile.md)
├─ docs/              DSL / CLI / templates / audio / architecture / verification / roadmap + assets previews + index.html (Pages gallery)
├─ .github/           issue / PR templates, CI (typecheck + compile --check + catalog --check)
├─ README · LICENSE (MIT) · NOTICE.md · CONTRIBUTING.md · CODE_OF_CONDUCT.md · SECURITY.md · CHANGELOG.md
└─ package.json · tsconfig.json · remotion.config.ts
```

## Documentation

Most docs are in Chinese; commands, paths and code are language-neutral.

| Doc | Contents |
|---|---|
| [docs/DSL.md](docs/DSL.md) | DSL v2 syntax: front matter, scenes, cam/punch/enter, `on=word`, `%% sfx`, template layer (vars/data/each), series/short variants, parameter tables for all 18 components |
| [docs/CLI.md](docs/CLI.md) | Full command reference: compile / render / one-command `film.mjs` / audio (incl. BGM beds) / templates / style catalog / style learning / clip normalisation / frame QA / `auto_compile` / MCP / browser notes |
| [docs/TEMPLATES.md](docs/TEMPLATES.md) | How to use the show templates, how to start a new episode, how to build your own template (see also `templates/*/README.md`) |
| [docs/AUDIO.md](docs/AUDIO.md) | Sound chain: edge-tts, the `--polish` mix chain, BGM ducking + 4 beds, loudness normalisation, SFX, SAPI fallback, `tts.py` |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Data flow, layer order, incremental cache keys, theme tokens / three ratios, source & script layout, trade-offs and memory notes |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | Verification methods (`--check` / golden md5 / differential checks / PSNR / contact-sheet review / frame QA) + v5.1→v5.6 render-verification log |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Roadmap (offline-doable / needs external services / non-goals) |
| [CHANGELOG.md](CHANGELOG.md) | Release notes (Keep a Changelog) |
| [styles/README.md](styles/README.md) | Style-pack catalog (generated by `build-catalog.mjs`), field reference, how to add a pack (three-piece set), how components consume tokens |
| [mcp/README.md](mcp/README.md) | MCP shim: the 4 tools, client config (Claude Code / Cursor / Codex), manual smoke test |
| [public/ASSETS.md](public/ASSETS.md) | Asset register: **source / licence / placeholder status** for every file (incl. the 18-item CC0 SFX library in §1.1) |

## Licence & compliance (read this first)

- Own code is **MIT** (see [LICENSE](LICENSE)).
- ⚠️ **Remotion is not MIT**: under its licence, individuals / companies with ≤ 3 employees / non-profits / evaluation use are free (commercial use included); other companies need a **Company License**; you may not rename and redistribute Remotion itself. See [NOTICE.md](NOTICE.md).
- Sample assets: the AI placeholder images in `public/images`, the placeholder host illustration in `public/host` and the edge-tts narration are **for demo only** (marked ⚠️ in `public/ASSETS.md`) — replace them before publishing; `sfx/lib/*.ogg` is CC0 1.0; `bgm.wav` / `hara-table.jpg` / synthetic sfx are self-made; fonts are not bundled (fallback lists only).
- Figures in the sample scripts are illustrative and do not represent real statistics.

## Acknowledgments

- Rendering engine [Remotion](https://www.remotion.dev/) · charts [Apache ECharts](https://echarts.apache.org/) · speech [edge-tts](https://github.com/rany2/edge-tts) · SFX library [Barty-Bart/motion-graphics](https://github.com/Barty-Bart/motion-graphics) (CC0 1.0).
- Visual and editing ideas borrow from the "narration backbone + high-frequency info layer + beat-synced accents" style of knowledge / finance talking-head videos; the `learned-flat` style pack is bootstrapped from this repo's own swatch.
