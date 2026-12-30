#!/usr/bin/env node
/**
 * render.mjs —— 渲染编排（草稿 / 场景级增量 / 响度归一）
 *
 * 用法:
 *   node scripts/render.mjs --comp ExplainerVideo16x9 --out out/video_16x9.mp4 [options]
 *
 * 选项:
 *   --comp <id>          必填: ExplainerVideo16x9 | ExplainerVideo9x16 | ExplainerVideo1x1
 *   --out <file>         必填: 最终成片路径
 *   --draft              草稿模式: --scale=0.5 --crf=30 --x264-preset=veryfast (审片用, 不能当正片)
 *   --incremental        场景级增量渲染: 按场景切帧段, 未改动场景命中 out/_segcache 缓存, 只重渲改动段,
 *                        再把各段视频流 -c:v copy 拼接 + PCM 音频拼接后重编 AAC
 *   --plan               只打印渲染计划 (各段帧区间 / 缓存命中 / key), 不渲染
 *   --no-bundle          跳过 remotion bundle (默认每次先 bundle, 保证 public/ 改动生效);
 *                        仅当 public/ 自上次 bundle 后未变时才可用 —— 改过 storyboard/音频/图片后
 *                        再用它, 会拿旧 bundle 渲染并按新 key 写进段缓存 (缓存写脏, 须删这批段重跑)
 *   --no-loudnorm        跳过最终响度归一 (默认两遍 loudnorm → --target LUFS / --tp dBTP)
 *   --qa                 渲完自动跑成片抽帧 QA (scripts/frame_qa.py: 空白帧 / 冻结帧; 不合格 → 退出码 1)
 *   --target <LUFS>      响度目标, 默认 -14
 *   --tp <dBTP>          真峰上限, 默认 -1
 *   --concurrency <n>    Remotion 并发, 默认 3 (本机 12 线程 / 16GB, 不要更高)
 *   --browser <path>     Chromium/Edge 可执行文件; 默认取 REMOTION_BROWSER 或本机 Edge
 *   --bundle-dir <dir>   bundle 目录, 默认 out/bundle
 *   --cache-dir <dir>    增量缓存目录, 默认 out/_segcache
 *
 * 典型用法:
 *   审片:  node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft_16x9.mp4 --draft --incremental
 *   正片:  node scripts/render.mjs --comp ExplainerVideo16x9 --out out/v4_16x9.mp4 --incremental
 *   改了 1 场后重出: 直接重跑上面同一条命令 (其余场景 HIT, 只重渲改动段)
 *
 * 一稿多版（v5.2）:
 *   node scripts/compile.mjs script/xxx.md out/v52/xxx.json --variants   → 主版 + xxx.short.json
 *   渲染某一份时先备份 public/storyboard.json，把目标 json 拷成 public/storyboard.json，
 *   换 --comp（16x9 / 9x16 / 1x1）各渲一次，渲完还原规范态。短版 JSON 自带切片音频/词时间戳，
 *   与主版的 meta.narration/words 哈希不同 → 段缓存 key 自然区分，不会互相污染。
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.chdir(ROOT);

const sha1 = (buf) => crypto.createHash("sha1").update(buf).digest("hex");
const sha1File = (fp) => sha1(fs.readFileSync(fp));
const fwd = (p) => path.resolve(p).replace(/\\/g, "/");
const q = (s) => (/[\s()]/.test(s) ? `"${s}"` : s);

function parseArgs(argv) {
  const a = {
    comp: "",
    out: "",
    draft: false,
    incremental: false,
    plan: false,
    noBundle: false,
    noLoudnorm: false,
    qa: false,
    target: -14,
    tp: -1,
    concurrency: 3,
    browser: process.env.REMOTION_BROWSER || "",
    bundleDir: "out/bundle",
    cacheDir: "out/_segcache",
  };
  const VALUE_KEYS = new Set(["comp", "out", "target", "tp", "concurrency", "browser", "bundle-dir", "cache-dir"]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const m = arg.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m) continue;
    const k = m[1];
    let v = m[2];
    if (v === undefined && VALUE_KEYS.has(k)) {
      v = argv[i + 1];
      i++;
    }
    switch (k) {
      case "comp": a.comp = v ?? ""; break;
      case "out": a.out = v ?? ""; break;
      case "draft": a.draft = v === undefined || v !== "false"; break;
      case "incremental": a.incremental = v === undefined || v !== "false"; break;
      case "plan": a.plan = true; break;
      case "no-bundle": a.noBundle = true; break;
      case "no-loudnorm": a.noLoudnorm = true; break;
      case "qa": a.qa = v === undefined || v !== "false"; break;
      case "target": a.target = Number(v); break;
      case "tp": a.tp = Number(v); break;
      case "concurrency": a.concurrency = Number(v) || 3; break;
      case "browser": a.browser = v ?? ""; break;
      case "bundle-dir": a.bundleDir = v ?? a.bundleDir; break;
      case "cache-dir": a.cacheDir = v ?? a.cacheDir; break;
      default: break;
    }
  }
  return a;
}

function runStep(cmd, args, { capture = false } = {}) {
  const full = [cmd, ...args].map(q).join(" ");
  const r = spawnSync(full, {
    shell: true,
    cwd: ROOT,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) {
    const tail = capture ? String(r.stderr || r.stdout || "").slice(-1500) : "";
    throw new Error(`命令失败 (exit ${r.status}): ${full}\n${tail}`);
  }
  return r;
}

function defaultBrowser(a) {
  if (a.browser) return a.browser;
  for (const p of [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ]) {
    if (fs.existsSync(p)) return p;
  }
  return "";
}

const t0 = Date.now();
const elapsed = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;

function hashDir(dir) {
  const files = [];
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const fp = path.join(d, ent.name);
      if (ent.isDirectory()) walk(fp);
      else if (/\.(tsx?|css|json)$/.test(ent.name)) files.push(fp);
    }
  };
  walk(path.join(ROOT, dir));
  files.sort();
  const h = crypto.createHash("sha1");
  for (const fp of files) {
    h.update(path.relative(ROOT, fp).replace(/\\/g, "/"));
    h.update("\0");
    h.update(fs.readFileSync(fp));
    h.update("\0");
  }
  return h.digest("hex");
}

function publicFileHash(rel) {
  const fp = path.join(ROOT, "public", String(rel).replace(/^\.?\//, ""));
  if (!fs.existsSync(fp)) return "MISSING";
  return sha1File(fp);
}

function loudnorm(a, src, dst) {
  const r = runStep("python", [
    "scripts/loudnorm.py", src, dst,
    `--target=${a.target}`, `--tp=${a.tp}`,
  ], { capture: true });
  process.stdout.write(r.stdout);
}

function frameQa(out) {
  const tb = Date.now();
  console.log(`[qa] 成片抽帧 QA (空白帧 / 冻结帧): scripts/frame_qa.py ${out}`);
  runStep("python", ["scripts/frame_qa.py", fwd(out)]);
  console.log(`[qa] ✓ 抽帧 QA 通过 (${((Date.now() - tb) / 1000).toFixed(1)}s)`);
}

function remotionCommon(a, browser) {
  const args = [`--concurrency=${a.concurrency}`, "--log=info"];
  if (browser) args.push(`--browser-executable=${browser}`);
  if (a.draft) args.push("--scale=0.5", "--crf=30", "--x264-preset=veryfast");
  return args;
}

function bundle(a) {
  const tb = Date.now();
  process.stdout.write(`[bundle] remotion bundle src/index.ts → ${a.bundleDir} … `);
  runStep("npx", ["remotion", "bundle", "src/index.ts", `--out-dir=${a.bundleDir}`, "--log=error"], { capture: true });
  console.log(`ok (${((Date.now() - tb) / 1000).toFixed(1)}s)`);
}

function loadBoard() {
  const board = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "storyboard.json"), "utf8"));
  const fps = board.meta.fps;
  const totalFrames = Math.max(
    1,
    Math.ceil(Math.max(...board.scenes.map((s) => s.start + s.dur)) * fps)
  );
  return { board, fps, totalFrames };
}

/** 场景级帧段 + 依赖 key */
function planSegments(a) {
  const { board, fps, totalFrames } = loadBoard();
  const scenes = board.scenes;
  const starts = scenes.map((s) => Math.round(s.start * fps));
  const srcHash = hashDir("src");
  const meta = board.meta;
  const baseFiles = {
    narration: publicFileHash(meta.narration || ""),
    bgm: publicFileHash(meta.bgm || ""),
    words: publicFileHash(meta.words || ""),
  };
  const sub = a.comp + (a.draft ? "_draft" : "");
  const cacheDir = path.join(a.cacheDir, sub);
  const segs = [];
  for (let i = 0; i < scenes.length; i++) {
    // 第 1 段从第 0 帧起（含片头 lead-in 静帧），与整条直渲的帧号完全对齐
    const f0 = i === 0 ? 0 : starts[i];
    const f1 = (i + 1 < scenes.length ? starts[i + 1] : totalFrames) - 1;
    if (f1 < f0) continue;
    const idxs = [i - 1, i].filter((k) => k >= 0);
    const sfx = {};
    idxs.forEach((k) =>
      scenes[k].sfx.forEach((x) => {
        sfx[x.file] = publicFileHash(x.file);
      })
    );
    const dep = {
      v: 2,
      comp: a.comp,
      draft: a.draft,
      fps,
      range: [f0, f1],
      srcHash,
      meta,
      // v5.3: 风格包 token 参与缓存 key（换风格 = 必然重渲）
      style: board.style ?? null,
      scenes: idxs.map((k) => scenes[k]),
      nextEnter: scenes[i + 1]?.transition ?? null,
      files: { ...baseFiles, ...sfx },
    };
    const key = sha1(JSON.stringify(dep)).slice(0, 20);
    const cachePath = path.join(cacheDir, key + ".mp4");
    segs.push({
      i,
      id: scenes[i].id,
      f0,
      f1,
      key,
      cachePath,
      hit: fs.existsSync(cachePath),
    });
  }
  return { segs, cacheDir, fps, totalFrames };
}

function concatSegments(a, segs, cacheDir, rawOut, fps) {
  const work = path.join(cacheDir, "_join");
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const vList = [];
  const aList = [];
  segs.forEach((s, k) => {
    vList.push(`file '${fwd(s.cachePath)}'`);
    const wav = path.join(work, `a${k}.wav`);
    try {
      runStep("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-i", fwd(s.cachePath), "-vn", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", fwd(wav)], { capture: true });
    } catch (e) {
      // 该段没有音轨（v5.2 series 片尾题卡落在旁白/BGM 之外时 Remotion 会输出无音轨的段）→ 用等长静音补齐
      const dur = (s.f1 - s.f0 + 1) / (fps || 30);
      runStep("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", dur.toFixed(3), "-c:a", "pcm_s16le", fwd(wav)], { capture: true });
      console.log(`  [concat] 段 ${s.id} 无音轨 → 静音 ${dur.toFixed(2)}s 补齐`);
    }
    aList.push(`file '${fwd(wav)}'`);
  });
  const vTxt = path.join(work, "v.txt");
  const aTxt = path.join(work, "a.txt");
  fs.writeFileSync(vTxt, vList.join("\n") + "\n");
  fs.writeFileSync(aTxt, aList.join("\n") + "\n");

  const vOnly = path.join(work, "video.mp4");
  runStep("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", fwd(vTxt), "-c:v", "copy", "-an", fwd(vOnly)], { capture: true });

  const aWav = path.join(work, "audio.wav");
  runStep("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", fwd(aTxt), "-c:a", "pcm_s16le", fwd(aWav)], { capture: true });

  runStep("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-i", fwd(vOnly), "-i", fwd(aWav),
    "-map", "0:v:0", "-map", "1:a:0",
    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
    "-movflags", "+faststart", fwd(rawOut),
  ], { capture: true });
  fs.rmSync(work, { recursive: true, force: true });
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  if (!a.comp || !a.out) {
    console.error("用法: node scripts/render.mjs --comp ExplainerVideo16x9|9x16|1x1 --out out/x.mp4 [--draft] [--incremental] [--plan] [--qa]");
    process.exit(2);
  }
  if (a.noBundle && !a.plan) {
    console.log("[warn] --no-bundle: 仅当 public/ 自上次 bundle 后未变时才安全; 改过 storyboard/音频/图片请去掉 --no-bundle 重新 bundle, 否则会用旧 bundle 渲染并写入新 key 的段缓存");
  }
  const browser = defaultBrowser(a);
  const common = remotionCommon(a, browser);

  if (a.incremental) {
    const { segs, cacheDir, totalFrames, fps } = planSegments(a);
    const hits = segs.filter((s) => s.hit).length;
    console.log(`[plan] ${a.comp}${a.draft ? " (draft)" : ""}  frames=${totalFrames}  segments=${segs.length}  cache hit=${hits}  miss=${segs.length - hits}`);
    for (const s of segs) {
      console.log(`  [${s.i}] ${s.id}  frames ${s.f0}–${s.f1}  (${((s.f1 - s.f0 + 1) / fps).toFixed(2)}s)  ${s.hit ? "HIT " : "MISS"}  ${s.key}`);
    }
    if (a.plan) return;

    if (!a.noBundle) bundle(a);
    fs.mkdirSync(cacheDir, { recursive: true });
    const todo = segs.filter((s) => !s.hit);
    let k = 0;
    for (const s of segs) {
      if (s.hit) continue;
      k++;
      const ts = Date.now();
      console.log(`[render ${k}/${todo.length}] [${s.i}] ${s.id} frames ${s.f0}–${s.f1} …`);
      const tmp = s.cachePath.replace(/\.mp4$/, `.tmp${process.pid}.mp4`);
      runStep("npx", ["remotion", "render", a.bundleDir, a.comp, fwd(tmp), `--frames=${s.f0}-${s.f1}`, ...common], { capture: false });
      if (!fs.existsSync(tmp) || fs.statSync(tmp).size === 0) throw new Error(`段渲染无输出: ${s.id}`);
      fs.renameSync(tmp, s.cachePath);
      console.log(`  ✓ [${s.i}] ${s.id} 完成 (${((Date.now() - ts) / 1000).toFixed(1)}s)`);
    }
    const rawOut = a.out.replace(/\.mp4$/, ".raw.mp4");
    const tc = Date.now();
    concatSegments(a, segs, cacheDir, rawOut, fps);
    console.log(`[concat] ${segs.length} 段 → ${rawOut} (${((Date.now() - tc) / 1000).toFixed(1)}s)`);
    if (a.noLoudnorm) {
      fs.renameSync(rawOut, a.out);
    } else {
      loudnorm(a, rawOut, a.out);
      fs.rmSync(rawOut, { force: true });
    }
    if (a.qa) frameQa(a.out);
    console.log(`✓ 输出 ${a.out}  (总耗时 ${elapsed()})`);
    return;
  }

  // —— 整条直渲 ——
  const { totalFrames } = loadBoard();
  console.log(`[plan] ${a.comp}${a.draft ? " (draft)" : ""}  frames=${totalFrames}  直渲${a.draft ? " (草稿)" : ""}`);
  if (a.plan) return;
  if (!a.noBundle) bundle(a);
  const rawOut = a.out.replace(/\.mp4$/, ".raw.mp4");
  const tr = Date.now();
  console.log(`[render] ${a.comp} → ${rawOut} …`);
  runStep("npx", ["remotion", "render", a.bundleDir, a.comp, fwd(rawOut), ...common], { capture: false });
  console.log(`  ✓ 渲染完成 (${((Date.now() - tr) / 1000).toFixed(1)}s)`);
  if (a.noLoudnorm) {
    fs.renameSync(rawOut, a.out);
  } else {
    loudnorm(a, rawOut, a.out);
    fs.rmSync(rawOut, { force: true });
  }
  if (a.qa) frameQa(a.out);
  console.log(`✓ 输出 ${a.out}  (总耗时 ${elapsed()})`);
}

main();
