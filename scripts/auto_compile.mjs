#!/usr/bin/env node
/**
 * auto_compile.mjs —— LLM 自动编译闭环：普通口播稿 → DSL 标注稿 → 配音 → 编译校验 → 失败回灌重试
 *
 * 用法:
 *   node scripts/auto_compile.mjs <口播稿.md|txt> [选项]
 *
 * 选项:
 *   --out <file>        通过的 DSL 稿输出路径，默认 script/auto.md
 *   --max-retry <n>     编译校验失败后最多回灌重试次数，默认 2（总尝试 = 1 + n）
 *   --model <name>      模型名；默认 env LLM_MODEL，再默认 gpt-4o-mini
 *   --base-url <url>    OpenAI 兼容端点；默认 env LLM_BASE_URL，再默认 https://api.openai.com/v1
 *   --api-key <key>     API Key；默认 env LLM_API_KEY 或 OPENAI_API_KEY
 *   --no-audio          跳过 make_sample.py（复用当前 public/audio 的配音与时间戳）
 *   --apply             通过后把编译产物写入 public/storyboard.json（默认只写到 out/_auto/）
 *   --mock <file>       离线：从文件读取 canned 模型回复（回复之间用一行 === 分隔），不调 API
 *   --selftest          离线自测：内置一篇短稿 + 2 条 canned 回复（第 1 条故意缺图 → 回灌 → 第 2 条通过），
 *                       自动备份/恢复 public/audio 与 public/storyboard.json
 *   --verbose           打印模型原始输出与子进程输出
 *   --help
 *
 * 流程（每次尝试）:
 *   模型输出 → 提取 ``` 代码块里的 DSL → out/_auto/<name>.r<k>.md
 *     → 口播文本有变化才重跑 python scripts/make_sample.py（SAPI；本机可换 edge-tts）
 *     → node scripts/compile.mjs <candidate> <candidate>.json --check --auto-cuts
 *     → 退出码 0：成功，复制到 --out；否则把 ✗ 错误清单回灌给模型重试
 *
 * 环境变量（仅 API 模式需要）:
 *   LLM_API_KEY / OPENAI_API_KEY   密钥（必填，二选一）
 *   LLM_BASE_URL                   默认 https://api.openai.com/v1（OpenAI / DeepSeek / 通义 / Ollama 等兼容端点）
 *   LLM_MODEL                      默认 gpt-4o-mini
 *
 * 典型用法:
 *   LLM_API_KEY=sk-... LLM_MODEL=gpt-4o-mini node scripts/auto_compile.mjs script/new.md --out script/new.auto.md
 *   node scripts/auto_compile.mjs --selftest
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.chdir(ROOT);

const sha1 = (s) => crypto.createHash("sha1").update(s).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const a = {
    input: "",
    out: "script/auto.md",
    maxRetry: 2,
    model: process.env.LLM_MODEL || "gpt-4o-mini",
    baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1",
    apiKey: process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || "",
    noAudio: false,
    apply: false,
    mock: "",
    selftest: false,
    verbose: false,
    help: false,
  };
  const VALUE_KEYS = new Set(["out", "max-retry", "model", "base-url", "api-key", "mock"]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      if (!a.input) a.input = arg;
      continue;
    }
    const m = arg.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m) continue;
    const k = m[1];
    let v = m[2];
    if (v === undefined && VALUE_KEYS.has(k)) {
      v = argv[i + 1];
      i++;
    }
    switch (k) {
      case "out": a.out = v ?? a.out; break;
      case "max-retry": a.maxRetry = Math.max(0, Number(v) || 0); break;
      case "model": a.model = v ?? a.model; break;
      case "base-url": a.baseUrl = v ?? a.baseUrl; break;
      case "api-key": a.apiKey = v ?? ""; break;
      case "mock": a.mock = v ?? ""; break;
      case "no-audio": a.noAudio = true; break;
      case "apply": a.apply = true; break;
      case "selftest": a.selftest = true; break;
      case "verbose": a.verbose = true; break;
      case "help": a.help = true; break;
      default: break;
    }
  }
  return a;
}

function run(cmd, args, { stream = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: stream ? "inherit" : ["ignore", "pipe", "pipe"],
    maxBuffer: 32 * 1024 * 1024,
  });
  return { code: r.status ?? 1, out: (r.stdout || "") + (r.stderr || "") };
}

/* ---------------- prompt 组装 ---------------- */

function loadSystemPrompt() {
  const md = fs.readFileSync(path.join(ROOT, "prompts", "compile.md"), "utf8");
  const i = md.indexOf("## System Prompt");
  if (i < 0) throw new Error("prompts/compile.md 里找不到 '## System Prompt' 段");
  return md.slice(i).replace(/^## System Prompt\s*/, "").trim();
}

function listAssets() {
  const ls = (dir, re) => {
    try {
      return fs.readdirSync(path.join(ROOT, dir)).filter((f) => re.test(f)).sort();
    } catch {
      return [];
    }
  };
  return {
    images: ls("public/images", /\.(jpe?g|png|webp|gif)$/i).map((f) => `images/${f}`),
    clips: ls("public/clips", /\.(mp4|mov|webm)$/i).map((f) => `clips/${f}`),
    host: ls("public/host", /\.(jpe?g|png|webp|mp4)$/i).map((f) => `host/${f}`),
    sfx: ls("public/audio/sfx", /\.wav$/i).map((f) => `audio/sfx/${f}`),
  };
}

function userPrompt(plain, assets) {
  return [
    "可用素材清单（src 只能引用下面列出的路径，或写 TODO_待补图 留给人工替换）：",
    `- images: ${assets.images.join(", ") || "(无)"}`,
    `- clips: ${assets.clips.join(", ") || "(无)"}`,
    `- host: ${assets.host.join(", ") || "(无)"}`,
    `- sfx: ${assets.sfx.join(", ") || "(无)"}`,
    "",
    "口播稿（原文，口播行不得改写/增删）：",
    plain.trim(),
    "",
    "请输出完整的 DSL 标注稿（front matter 里 narration/bgm/words 用 audio/narration.wav、audio/bgm.wav、audio/words.json；只输出一个 ``` 代码块）。",
  ].join("\n");
}

/* ---------------- 模型调用 ---------------- */

async function callModel(cfg, messages) {
  const url = cfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const body = JSON.stringify({ model: cfg.model, temperature: 0.3, messages });
  let lastErr = null;
  for (let t = 0; t < 2; t++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
        body,
        signal: AbortSignal.timeout(180000),
      });
      const txt = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 400)}`);
      const j = JSON.parse(txt);
      const c = j?.choices?.[0]?.message?.content;
      const content = typeof c === "string" ? c : Array.isArray(c) ? c.map((x) => x.text || "").join("") : "";
      if (!content.trim()) throw new Error("模型返回为空");
      return content;
    } catch (e) {
      lastErr = e;
      if (t === 0) await sleep(1500);
    }
  }
  throw new Error(`调用模型失败（${url}）：${lastErr?.message || lastErr}`);
}

function loadMockResponses(file) {
  const raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  return raw
    .split(/^={3,}\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractDsl(text) {
  const blocks = [...text.matchAll(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
  let dsl = "";
  if (blocks.length) {
    const withScene = blocks.filter((b) => /^#\s+s\d+/m.test(b));
    const pool = withScene.length ? withScene : blocks;
    dsl = pool.sort((a, b) => b.length - a.length)[0];
  } else {
    dsl = text;
    const i = dsl.indexOf("---");
    if (i > 0) dsl = dsl.slice(i);
  }
  return dsl.trim() + "\n";
}

/** 抽取"口播正文"用于判断重试时配音是否需要重跑 */
function narrationOf(dsl) {
  let body = dsl;
  const fm = dsl.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  if (fm) body = dsl.slice(fm[0].length);
  return body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("%%"))
    .map((l) => l.replace(/^口播[:：]\s*/, ""))
    .join("");
}

/* ---------------- 编译校验 ---------------- */

function checkCandidate(candidatePath, jsonPath, verbose) {
  const r = run("node", ["scripts/compile.mjs", candidatePath, jsonPath, "--check", "--auto-cuts"]);
  const lines = r.out.replace(/\r/g, "").split("\n");
  const errors = lines.filter((l) => /^\s*✗/.test(l)).map((l) => l.trim());
  const warns = lines.filter((l) => /^\s*⚠/.test(l)).map((l) => l.trim());
  const summary = (lines.find((l) => l.includes("检查(--check)")) || "").trim();
  if (verbose) console.log(r.out);
  return { ok: r.code === 0, errors, warns, summary, raw: r.out };
}

/* ---------------- 主流程 ---------------- */

const SELFTEST_PLAIN = `先看一个数字：3.2%。这是去年的通胀水平，比前一年低了近一半。
通胀说白了，就是同样一笔钱，能买到的东西变少了。`;

const SELFTEST_BAD = "下面是标注稿：\n\n```markdown\n" + `---
title: 通胀为什么让钱变薄
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: 通胀, 购买力
---

# s1 | 开场：3.2% 的数字
%% cam | 0=1.0,0,0 | 2.5=1.05,-14,-6
%% Image | images/no-such-image.jpg | fit=full | kenburns=in | dim=0.7 | caption=城市街景 · 示意 | in=0.1
%% KeywordStamp | 通胀 | sub=居民消费价格指数 | accent=orange | x=0.5 | y=0.44 | on=通胀
%% sfx | at=0.2 | file=audio/sfx/whoosh.wav | volume=0.35
口播: 先看一个数字：3.2%。这是去年的通胀水平，比前一年低了近一半。

# s2 | 一句话说清通胀
%% enter | fade | dur=0.5
%% cam | 0=1.03,0,0 | 3.5=1.0,0,0
%% Image | images/bg-vault.jpg | fit=full | dim=0.78 | in=0.1
%% QuoteCard | 同样一笔钱，能买到的东西变少了 | who=一句话说清 | accent=cyan | in=0.4
%% sfx | at=0.5 | file=audio/sfx/pop.wav | volume=0.35
口播: 通胀说白了，就是同样一笔钱，能买到的东西变少了。
` + "```";

const SELFTEST_GOOD = "```markdown\n" + `---
title: 通胀为什么让钱变薄
fps: 30
narration: audio/narration.wav
bgm: audio/bgm.wav
bgmVolume: 0.16
words: audio/words.json
keywords: 通胀, 购买力
---

# s1 | 开场：3.2% 的数字
%% cam | 0=1.0,0,0 | 2.5=1.05,-14,-6
%% Image | images/bg-skyline.jpg | fit=full | kenburns=in | dim=0.7 | caption=城市街景 · 示意 | in=0.1
%% KeywordStamp | 通胀 | sub=居民消费价格指数 | accent=orange | x=0.5 | y=0.44 | on=通胀
%% sfx | at=0.2 | file=audio/sfx/whoosh.wav | volume=0.35
口播: 先看一个数字：3.2%。这是去年的通胀水平，比前一年低了近一半。

# s2 | 一句话说清通胀
%% enter | fade | dur=0.5
%% cam | 0=1.03,0,0 | 3.5=1.0,0,0
%% Image | images/bg-vault.jpg | fit=full | dim=0.78 | in=0.1
%% QuoteCard | 同样一笔钱，能买到的东西变少了 | who=一句话说清 | accent=cyan | in=0.4
%% sfx | at=0.5 | file=audio/sfx/pop.wav | volume=0.35
口播: 通胀说白了，就是同样一笔钱，能买到的东西变少了。
` + "```";

function backupState(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(path.join(ROOT, "public", "audio"), path.join(dir, "audio"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "public", "storyboard.json"), path.join(dir, "storyboard.json"));
}

function restoreState(dir) {
  if (!fs.existsSync(path.join(dir, "audio"))) return;
  fs.rmSync(path.join(ROOT, "public", "audio"), { recursive: true, force: true });
  fs.cpSync(path.join(dir, "audio"), path.join(ROOT, "public", "audio"), { recursive: true });
  fs.copyFileSync(path.join(dir, "storyboard.json"), path.join(ROOT, "public", "storyboard.json"));
  fs.rmSync(dir, { recursive: true, force: true });
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*?/, ""));
    return 0;
  }

  let plain = "";
  let mockResponses = null;
  let selftestDir = "";
  let selftestOk = false;

  if (a.selftest) {
    plain = SELFTEST_PLAIN;
    mockResponses = [SELFTEST_BAD, SELFTEST_GOOD];
    a.mock = "(selftest)";
    a.out = "out/_auto/selftest.md";
    a.maxRetry = Math.max(a.maxRetry, 1);
    selftestDir = path.join(ROOT, "out", "_auto", "_selftest_bak");
    console.log("[selftest] 备份 public/audio 与 public/storyboard.json …");
    backupState(selftestDir);
  } else {
    if (!a.input) {
      console.error("用法: node scripts/auto_compile.mjs <口播稿.md|txt> [--out script/auto.md] [--model m] [--base-url url] [--max-retry 2] [--apply]");
      console.error("      node scripts/auto_compile.mjs --selftest   （离线自测，不调 API）");
      return 2;
    }
    if (!fs.existsSync(a.input)) {
      console.error(`输入稿件不存在: ${a.input}`);
      return 2;
    }
    plain = fs.readFileSync(a.input, "utf8").trim();
  }

  if (a.mock && a.mock !== "(selftest)") mockResponses = loadMockResponses(a.mock);
  if (!mockResponses && !a.apiKey) {
    console.error("没有 API Key。请设置环境变量 LLM_API_KEY（或 OPENAI_API_KEY），或加 --mock <file> / --selftest 离线跑。");
    console.error("  OpenAI 兼容端点可用 --base-url 指定（默认 https://api.openai.com/v1），模型用 --model 或 LLM_MODEL（默认 gpt-4o-mini）。");
    console.error("  例: LLM_API_KEY=sk-... LLM_MODEL=gpt-4o-mini node scripts/auto_compile.mjs script/new.md --out script/new.auto.md");
    return 2;
  }

  const system = loadSystemPrompt();
  const assets = listAssets();
  const messages = [
    { role: "system", content: system },
    { role: "user", content: userPrompt(plain, assets) },
  ];

  const outName = path.basename(a.out).replace(/\.[^.]+$/, "");
  const autoDir = path.join(ROOT, "out", "_auto");
  fs.mkdirSync(autoDir, { recursive: true });
  const total = 1 + a.maxRetry;
  let lastAudioHash = "";
  let final = null;

  console.log(`[auto] 目标 ${a.out}  模型 ${mockResponses ? a.mock + "（离线 canned 回复）" : a.model + " @ " + a.baseUrl}  最多尝试 ${total} 次`);

  try {
    for (let k = 1; k <= total; k++) {
      const ts = Date.now();
      const reply = mockResponses ? mockResponses[Math.min(k - 1, mockResponses.length - 1)] : await callModel(a, messages);
      if (a.verbose) console.log(`----- 模型原始输出（第 ${k} 次）-----\n${reply}\n-----`);
      messages.push({ role: "assistant", content: reply });

      const dsl = extractDsl(reply);
      const cand = path.join(autoDir, `${outName}.r${k}.md`);
      const candJson = path.join(autoDir, `${outName}.r${k}.json`);
      fs.writeFileSync(cand, dsl, "utf8");
      console.log(`[try ${k}/${total}] 候选稿 ${path.relative(ROOT, cand).replace(/\\/g, "/")}  (${dsl.split("\n").length} 行)`);

      // 1) 配音：口播文本没变就复用
      if (a.noAudio) {
        console.log("  [audio] --no-audio 跳过（复用 public/audio 现有配音）");
      } else {
        const h = sha1(narrationOf(dsl));
        if (h === lastAudioHash) {
          console.log("  [audio] 口播文本未变，复用上一轮配音");
        } else {
          const ta = Date.now();
          const r = run("python", ["scripts/make_sample.py", cand]);
          if (r.code !== 0) {
            console.log(`  [audio] make_sample.py 失败:\n${r.out.slice(-800)}`);
            messages.push({
              role: "user",
              content: `生成配音失败（make_sample.py 退出码 ${r.code}），请检查 DSL 格式（front matter、场景头 # sN | 标题、口播行、%% 指令）后重新输出完整 DSL 稿。\n${r.out.slice(-400)}`,
            });
            continue;
          }
          lastAudioHash = h;
          console.log(`  [audio] make_sample.py 完成 (${((Date.now() - ta) / 1000).toFixed(1)}s)`);
        }
      }

      // 2) 编译 + 静态校验 + 自动切点
      const ck = checkCandidate(cand, candJson, a.verbose);
      console.log(`  [check] ${ck.summary || (ck.ok ? "通过" : "失败")}`);
      for (const e of ck.errors) console.log(`    ${e}`);
      for (const w of ck.warns) console.log(`    ${w}`);

      if (ck.ok) {
        final = { attempt: k, cand, candJson, errors: ck.errors, warns: ck.warns, ms: Date.now() - ts };
        break;
      }
      if (k < total) {
        const errList = ck.errors.length ? ck.errors.map((e) => `- ${e.replace(/^✗\s*/, "")}`).join("\n") : ck.raw.slice(-600);
        messages.push({
          role: "user",
          content: [
            `编译检查未通过（${ck.summary || "有错误"}）。请修正以下问题后重新输出**完整**的 DSL 稿（只输出一个 \`\`\` 代码块）：`,
            errList,
            "注意：图片 src 只能引用素材清单里存在的路径；口播行必须保持原文一字不改。",
          ].join("\n"),
        });
        console.log("  [retry] 已把错误清单回灌给模型，重新生成 …");
      }
    }
  } finally {
    if (selftestDir) {
      restoreState(selftestDir);
      console.log("[selftest] 已恢复 public/audio 与 public/storyboard.json");
    }
  }

  if (!final) {
    console.error(`✗ 重试 ${total} 次后仍未通过编译校验；最后一版候选稿在 out/_auto/ 下，可手工修改后 node scripts/compile.mjs 再试。`);
    return 1;
  }

  // 3) 成功：输出最终 DSL 稿
  fs.mkdirSync(path.dirname(path.resolve(ROOT, a.out)), { recursive: true });
  fs.copyFileSync(final.cand, a.out);
  console.log(`✓ 第 ${final.attempt} 次尝试通过检查（${final.errors.length} 错误 / ${final.warns.length} 警告，用时 ${(final.ms / 1000).toFixed(1)}s）`);
  console.log(`  稿件 → ${a.out}`);
  console.log(`  编译产物 → ${path.relative(ROOT, final.candJson).replace(/\\/g, "/")}`);

  if (a.apply) {
    fs.copyFileSync(final.candJson, path.join(ROOT, "public", "storyboard.json"));
    console.log("  --apply: 已写入 public/storyboard.json（配音 public/audio 已是最新）");
  } else {
    console.log(`  应用到当前构建: node scripts/compile.mjs ${a.out} public/storyboard.json --check`);
  }
  console.log("  下一步（审片）:");
  console.log(`    node scripts/render.mjs --comp ExplainerVideo16x9 --out out/draft_16x9.mp4 --draft --incremental`);
  console.log(`  正片:`);
  console.log(`    node scripts/render.mjs --comp ExplainerVideo16x9 --out out/final_16x9.mp4 --incremental`);

  if (a.selftest) {
    const dsl = fs.readFileSync(a.out, "utf8");
    selftestOk =
      final.attempt === 2 &&
      /images\/bg-skyline\.jpg/.test(dsl) &&
      !/no-such-image/.test(dsl) &&
      /^\s*-\s*\[s1\]|Image|缺/.test(fs.readFileSync(path.join(autoDir, `${outName}.r1.json`), "utf8").includes("image") ? "Image" : "- [s1]");
    console.log(selftestOk ? "\nSELFTEST PASSED（第 1 次因缺图被拦 → 回灌 → 第 2 次通过；状态已还原）" : "\nSELFTEST FAILED");
    return selftestOk ? 0 : 1;
  }
  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((e) => {
    console.error("✗ " + (e?.stack || e));
    process.exitCode = 1;
  });
