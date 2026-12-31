#!/usr/bin/env node
/**
 * film.mjs —— 一条命令成片（v5.6）
 *
 * 用法:
 *   node scripts/film.mjs <script.md> [options]
 *
 * 把「编译 → 配音 → 渲染 → 抽帧 QA → 封面 / 动图」串成一条命令:
 *   1. compile --check   → public/storyboard.json（静态检查不过立即中止）
 *   2. --tts edge|sapi   → 先配音，再重新 compile 一次（可选）
 *   3. render.mjs        → 每个画幅渲一条 mp4（草稿 = --draft --no-loudnorm；正片 = 默认响度归一）
 *   4. frame_qa.py       → 成片抽帧 QA（空白帧 / 冻结帧），报告落 <out-dir>/<slug>.qa.json
 *   5. --poster / --webp → 封面 PNG（首场 t≈1.6s，或 --poster-at 指定）+ 5s 动图 WebP 预览
 *   6. --copy-to <dir>   → 把产物再复制一份到别处
 *
 * 结束时自动把 public/storyboard.json 还原成编译前的内容（渲染时它已被 bundle 进产物），
 * 保持工作区干净；全部产物都落在 --out-dir（默认 out/film/<slug>/）。
 *
 * 选项:
 *   --draft | --final            草稿（默认）| 正片（默认跑 loudnorm）
 *   --aspect 16:9|9:16|1:1|all   画幅，默认 16:9；all = 三画幅各一条（首条之后复用同一份 bundle）
 *   --out-dir <dir>              产物目录，默认 out/film/<slug>
 *   --slug <name>                产物文件名前缀，默认 = 稿件文件名（去 .md）
 *   --tts [edge|sapi]            先跑 scripts/tts.py --engine <engine>（默认 edge）再重新 compile
 *   --voice <name> --rate <+4%> --pitch <+0Hz> --polish --proxy <url>   透传给 tts.py（edge）
 *   --incremental                渲染走场景级增量（out/_segcache）
 *   --poster [--poster-at <秒>]  从第一画幅导出封面 PNG
 *   --webp                       从第一画幅导出 5s 无声动图预览 WebP（480 宽 / 12fps / 0.5s 起）
 *   --copy-to <dir>              产物另拷一份到 <dir>
 *   --no-qa                      跳过成片抽帧 QA
 *   --concurrency <n>            透传给 render.mjs（默认 3）
 *   --dry-run                    只打印将执行的命令，不跑
 *
 * 例:
 *   node scripts/film.mjs script/v3-showcase.md --draft --poster --webp
 *   node scripts/film.mjs script/cmp-demo/cmp-demo.md --final --aspect all --poster
 *   node scripts/film.mjs script/v3-showcase.md --tts edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish --final
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.chdir(ROOT);

const ASPECTS = {
  "16:9": { comp: "ExplainerVideo16x9", tag: "16x9" },
  "9:16": { comp: "ExplainerVideo9x16", tag: "9x16" },
  "1:1": { comp: "ExplainerVideo1x1", tag: "1x1" },
};
const BOARD = path.join(ROOT, "public", "storyboard.json");

const fwd = (p) => path.resolve(p).replace(/\\/g, "/");
const q = (s) => (/[\s()]/.test(s) ? `"${s}"` : s);
const md5 = (buf) => crypto.createHash("md5").update(buf).digest("hex");
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, "/") || ".";
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

let DRY = false;

function usage() {
  console.log(`用法: node scripts/film.mjs <script.md> [--draft|--final] [--aspect 16:9|9:16|1:1|all]
                              [--out-dir out/film/<slug>] [--tts [edge|sapi]] [--incremental]
                              [--poster [--poster-at 秒]] [--webp] [--copy-to 目录]
                              [--no-qa] [--dry-run]
  → 一命令: compile --check →（可选）tts → render → frame_qa → poster / webp → copy-to
  详见文件头注释或 docs/CLI.md`);
}

function parseArgs(argv) {
  const a = {
    script: "",
    help: false,
    draft: true,
    aspect: "16:9",
    outDir: "",
    slug: "",
    tts: "",
    voice: "",
    rate: "",
    pitch: "",
    proxy: "",
    polish: false,
    incremental: false,
    poster: false,
    posterAt: null,
    webp: false,
    copyTo: "",
    qa: true,
    concurrency: 0,
    dryRun: false,
  };
  const VALUE = new Set(["aspect", "out-dir", "slug", "voice", "rate", "pitch", "proxy", "poster-at", "copy-to", "concurrency"]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      if (!a.script) a.script = arg;
      continue;
    }
    const m = arg.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m) continue;
    const k = m[1];
    let v = m[2];
    if (v === undefined && VALUE.has(k)) v = argv[++i];
    switch (k) {
      case "help": a.help = true; break;
      case "draft": a.draft = true; break;
      case "final": a.draft = false; break;
      case "aspect": a.aspect = String(v || "").toLowerCase().replace(/x/g, ":"); break;
      case "out-dir": a.outDir = v || ""; break;
      case "slug": a.slug = v || ""; break;
      case "tts": {
        if (v === undefined) {
          const nx = argv[i + 1];
          if (nx && ["edge", "sapi"].includes(nx)) { v = nx; i++; } else v = "edge";
        }
        a.tts = String(v).toLowerCase();
        break;
      }
      case "voice": a.voice = v || ""; break;
      case "rate": a.rate = v || ""; break;
      case "pitch": a.pitch = v || ""; break;
      case "proxy": a.proxy = v || ""; break;
      case "polish": a.polish = true; break;
      case "incremental": a.incremental = true; break;
      case "poster": a.poster = true; break;
      case "poster-at": a.posterAt = Number(v); break;
      case "webp": a.webp = true; break;
      case "copy-to": a.copyTo = v || ""; break;
      case "no-qa": a.qa = false; break;
      case "concurrency": a.concurrency = Number(v) || 0; break;
      case "dry-run": a.dryRun = true; break;
      default: break;
    }
  }
  return a;
}

/** 运行一条命令（打印命令；--dry-run 时只打印不执行）。失败抛错。 */
function run(cmd, args, { capture = false } = {}) {
  const full = [cmd, ...args].map(q).join(" ");
  console.log(`$ ${full}`);
  if (DRY) return { status: 0, stdout: "", stderr: "" };
  const r = spawnSync(full, {
    shell: true,
    cwd: ROOT,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0) {
    const tail = capture ? String(r.stderr || r.stdout || "").slice(-1500) : "";
    const err = new Error(`命令失败 (exit ${r.status}): ${full}${tail ? "\n" + tail : ""}`);
    err.exitCode = r.status;
    throw err;
  }
  return r;
}

function compileStep(scriptAbs, label) {
  console.log(`\n[film] ① 编译 + 静态检查${label ? `（${label}）` : ""}`);
  run("node", ["scripts/compile.mjs", fwd(scriptAbs), fwd(BOARD), "--check"]);
  if (DRY) return null;
  const buf = fs.readFileSync(BOARD);
  let info = "";
  try {
    const b = JSON.parse(buf.toString("utf8"));
    const dur = Math.max(...b.scenes.map((s) => s.start + s.dur));
    info = ` · ${b.scenes.length} 场 / ${dur.toFixed(2)}s`;
  } catch {}
  console.log(`[film] ✓ storyboard md5 ${md5(buf)}${info}`);
  return buf;
}

function ttsStep(a, scriptAbs) {
  console.log(`\n[film] ② 配音（${a.tts}）`);
  const args = ["scripts/tts.py", "--engine", a.tts];
  if (a.tts === "sapi") {
    args.push(fwd(scriptAbs));
  } else {
    if (a.voice) args.push("--voice", a.voice);
    if (a.rate) args.push("--rate", a.rate);
    if (a.pitch) args.push("--pitch", a.pitch);
    if (a.polish) args.push("--polish");
    if (a.proxy) args.push("--proxy", a.proxy);
  }
  run("python", args);
}

function posterTime(board, at) {
  if (at != null && Number.isFinite(at) && at >= 0) return at;
  const scenes = (board && board.scenes) || [];
  const s = scenes.find((x) => !/endcard/i.test(String(x.id || ""))) || scenes[0] || { start: 0, dur: 2 };
  const d = Number(s.dur) || 2;
  return +(Number(s.start || 0) + Math.min(1.6, d * 0.5)).toFixed(3);
}

function readBoardSafe() {
  try {
    return JSON.parse(fs.readFileSync(BOARD, "utf8"));
  } catch {
    return null;
  }
}

function webpStep(mp4, outWebp) {
  // 5s 无声动图：480 宽 / 12fps，从 0.5s 起（片头淡入后）
  run("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-ss", "0.5", "-t", "5", "-i", fwd(mp4), "-an",
    "-vf", "fps=12,scale=480:-2:flags=lanczos",
    "-c:v", "libwebp_anim", "-loop", "0", "-quality", "60",
    fwd(outWebp),
  ]);
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.help) { usage(); return 0; }
  if (!a.script) { usage(); return 2; }
  DRY = a.dryRun;

  const scriptAbs = path.resolve(ROOT, a.script);
  if (!fs.existsSync(scriptAbs)) {
    console.error(`✗ 找不到稿件: ${a.script}`);
    return 2;
  }
  if (!["16:9", "9:16", "1:1", "all"].includes(a.aspect)) {
    console.error(`✗ --aspect 只能是 16:9 | 9:16 | 1:1 | all（收到 ${a.aspect}）`);
    return 2;
  }
  if (a.tts && !["edge", "sapi"].includes(a.tts)) {
    console.error(`✗ --tts 只能是 edge | sapi（收到 ${a.tts}）`);
    return 2;
  }
  const slug = a.slug || path.basename(scriptAbs).replace(/\.md$/i, "");
  const outDir = path.resolve(ROOT, a.outDir || path.join("out", "film", slug));
  const aspects = a.aspect === "all" ? ["16:9", "9:16", "1:1"] : [a.aspect];
  const modeTxt = a.draft ? "草稿 draft" : "正片 final";
  const boardOrig = fs.existsSync(BOARD) ? fs.readFileSync(BOARD) : null;

  console.log(`[film] 稿件 ${rel(scriptAbs)}  ·  ${modeTxt}  ·  画幅 ${aspects.join(" / ")}  ·  产物 ${rel(outDir)}/`);
  if (DRY) console.log("[film] --dry-run：只打印命令，不执行");
  if (!DRY) fs.mkdirSync(outDir, { recursive: true });

  const products = [];
  try {
    // ① compile --check
    compileStep(scriptAbs);
    // ② 可选 tts（先按稿配音，再重新 compile 按新时间轴重算）
    if (a.tts) {
      ttsStep(a, scriptAbs);
      compileStep(scriptAbs, "配音后重算时间轴");
    }
    // ③ 渲染：每画幅一条；第 2 条起复用同一份 bundle（本轮 public/ 未变）
    console.log(`\n[film] ③ 渲染 ${aspects.length} 条（${modeTxt}）`);
    const outs = [];
    aspects.forEach((asp, i) => {
      const { comp, tag } = ASPECTS[asp];
      const out = path.join(outDir, `${slug}_${tag}${a.draft ? "_draft" : ""}.mp4`);
      const args = ["scripts/render.mjs", "--comp", comp, "--out", fwd(out)];
      if (a.draft) args.push("--draft", "--no-loudnorm");
      if (a.incremental) args.push("--incremental");
      if (i > 0) args.push("--no-bundle");
      if (a.concurrency) args.push("--concurrency", String(a.concurrency));
      console.log(`\n[film] ▶ ${asp} → ${rel(out)}`);
      run("node", args);
      outs.push(out);
      products.push(out);
    });

    // ④ 成片抽帧 QA
    if (a.qa) {
      console.log("\n[film] ④ 成片抽帧 QA");
      const qaJson = path.join(outDir, `${slug}.qa.json`);
      run("python", ["scripts/frame_qa.py", ...outs.map(fwd), "--json", fwd(qaJson)]);
      products.push(qaJson);
    }

    // ⑤ 封面 PNG / 动图 WebP（取第一画幅）
    const first = outs[0];
    if (a.poster) {
      console.log("\n[film] ⑤ 封面 PNG");
      const t = posterTime(readBoardSafe(), a.posterAt);
      const png = path.join(outDir, `${slug}_poster.png`);
      run("ffmpeg", [
        "-y", "-hide_banner", "-loglevel", "error",
        "-ss", String(t), "-i", fwd(first), "-frames:v", "1", fwd(png),
      ]);
      console.log(`[film] ✓ 封面 t=${t}s → ${rel(png)}`);
      products.push(png);
    }
    if (a.webp) {
      console.log("\n[film] ⑤ 动图 WebP（5s / 480 宽 / 12fps）");
      const wbp = path.join(outDir, `${slug}_preview.webp`);
      webpStep(first, wbp);
      products.push(wbp);
    }

    // ⑥ 复制产物
    if (a.copyTo) {
      console.log(`\n[film] ⑥ 复制产物 → ${a.copyTo}`);
      if (!DRY) {
        const dst = path.resolve(ROOT, a.copyTo);
        fs.mkdirSync(dst, { recursive: true });
        for (const f of products) fs.copyFileSync(f, path.join(dst, path.basename(f)));
      }
      console.log(`[film] ✓ 已复制 ${products.length} 个文件（--copy-to ${a.copyTo}）`);
    }

    // 汇总
    console.log("\n[film] ── 产物 ──");
    for (const f of products) {
      const size = !DRY && fs.existsSync(f) ? kb(fs.statSync(f).size) : DRY ? "（dry-run 未生成）" : "（缺失）";
      console.log(`  ${rel(f)}  ${size}`);
    }
    console.log(`[film] ✓ 全部完成（${modeTxt} · ${aspects.join(" / ")}）`);
    return 0;
  } catch (e) {
    console.error(`\n✗ film 中止: ${e.message}`);
    return 1;
  } finally {
    // 还原 public/storyboard.json（若本轮编译改动了它）
    if (!DRY && boardOrig) {
      try {
        const now = fs.existsSync(BOARD) ? fs.readFileSync(BOARD) : null;
        if (!now || !now.equals(boardOrig)) {
          fs.writeFileSync(BOARD, boardOrig);
          console.log(`[film] ↺ 已还原 public/storyboard.json（编译前版本 md5 ${md5(boardOrig)}）`);
        }
      } catch (e) {
        console.error(`[film] ⚠ 还原 public/storyboard.json 失败: ${e.message}`);
      }
    }
  }
}

process.exitCode = main();
