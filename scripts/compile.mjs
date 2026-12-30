#!/usr/bin/env node
/**
 * compile.mjs —— 把「标注稿 DSL v2」编译成 public/storyboard.json
 *
 * 用法:
 *   node scripts/compile.mjs [script/sample.md] [public/storyboard.json]
 *        [--suggest-cuts] [--check] [--auto-cuts] [--short 20 | --short=20] [--variants]
 *
 * 规则:
 *   - 文件开头可用 --- 包一段 front matter
 *     (title/fps/narration/bgm/bgmVolume/words/keywords/style/series/short)
 *     keywords: 信托, 缩水, 通道业务 —— 字幕里长期高亮的关键词
 *     style: flat-vector —— 风格包 id（v5.3，styles/<id>/style.json；省略 = default 深空科技）
 *     风格包会深合并到默认包之上，整包写进 storyboard.style 供 ThemeProvider 使用；
 *     未写 `%% enter` 的场景用风格包的默认转场（transition.default / transition.dur）
 *     series: {"name":"风格实验课","issue":"01","ep":"本期标题","intro":true,"endCard":true}
 *       —— 系列化包装（v5.2，也可只写栏目名）：片头标 / 片尾题卡 / 角标 / 章节条 / 进度条，
 *       归一化后写进 meta.series 由 SeriesOverlay 渲染；endCard:true 时自动追加一场片尾题卡
 *     short: 20 —— 短版目标时长（秒，v5.2）；配合 --variants 一次编译出「主版 + 短版」两份 JSON
 *   - 模板（v5.1，可选）:
 *     front matter 加 `vars: vars.json` / `data: data.json`（相对 md 所在目录，找不到再相对项目根）
 *     正文任意位置写 `{{name}}` / `{{data.xxx}}` 占位符（对象/数组会序列化成 JSON，可直接喂给 option=）
 *     `%% each item in data.items` … `%% end` 块按数组逐项展开（块内可用 {{item.x}} / {{@index}} / {{@n}}）
 *     ChartECharts 的 option 里带 `_source` 字段时自动提升为图表脚注 source（并从 option 中移除）
 *   - `# s1 | 开场`            开一个新场景, | 前是 id
 *   - `%% layout: center`      场景版式 (center | row)
 *   - `%% enter | zoom-through | dur=0.55`  本场景入场转场
 *                              (cut | fade | slide-over | zoom-through | flash | wipe)
 *   - `%% cam | 0=1.00,0,0 | 3.2=1.10,-60,20`  镜头关键帧: 秒=缩放,x,y (x/y 为 1920×1080 设计像素)
 *   - `%% punch | at=3.84 | s=1.08`           关键词"怼一下": at 秒处放大到 s 再回弹
 *   - `%% 组件名 | k=v | ...`   一个画面元素; 第一个不带 = 的值是"位置参数"
 *                              TitleCard->title, StatPop->value, DefinitionCard->term,
 *                              Image/PhotoCard->src, QuoteCard->quote
 *                              in= 入场秒(相对场景), out= 退场秒
 *                              on=某个词  等价于"该词被念到的时刻入场"(靠 words.json 解析)
 *   - `%% sfx | at=.. | file=.. | volume=..`  音效提示
 *   - 其余非空行 = 口播文本 (可带 `口播:` 前缀, 多行自动拼接)
 *   - 若 public/audio/timings.json 存在, 场景 start/dur 以实测配音时长为准;
 *     否则按字数估算 (0.24s/字 + 1s)。
 *   - --suggest-cuts  打印每场切点建议表（句末标点 / ≥0.28s 停顿）
 *   - --auto-cuts     把切点直接回填成 punch / sfx（同位已有则跳过）
 *   - --check         静态检查: 缺素材 / on= 未命中或多义 / in·out·punch·sfx·cam 越界 /
 *                     overlay 越界、与字幕带·主持人小窗·互相重叠（估算，16:9 / 9:16 / 1:1）/
 *                     hl / ChartECharts option；有错误时退出码 1
 *   - --short 20      只编译短版（按场景权重自动裁剪到 ≈20s，重排时间线；有旁白时 ffmpeg 切片
 *                     音频 + 重排 words 写到 public/audio/_variants/）
 *   - --variants      主版（全片）照常写到目标文件，另存一份同名 .short.json 短版
 *                     （目标时长取 front matter 的 short: 或命令行 --short N）
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const TYPES = new Set([
  "TitleCard",
  "StatPop",
  "DefinitionCard",
  "ChartLine",
  "ChartECharts",
  "CompareCard",
  // v2
  "Image",
  "PhotoCard",
  "IconRow",
  "QuoteCard",
  "Callout",
  "Spotlight",
  "Host",
  // v3
  "KeywordStamp",
  "NumberHit",
  "Magnifier",
  "WebShot",
  "BRoll",
]);
const POSITIONAL = {
  TitleCard: "title",
  StatPop: "value",
  DefinitionCard: "term",
  Image: "src",
  PhotoCard: "src",
  QuoteCard: "quote",
  KeywordStamp: "text",
  NumberHit: "value",
  Magnifier: "src",
  WebShot: "src",
  BRoll: "src",
};
const ARRAY_KEYS = new Set([
  "labels",
  "values",
  "tags",
  "leftPoints",
  "rightPoints",
  "points",
  "items",
  "icons",
]);
const TRANSITIONS = ["cut", "fade", "slide-over", "zoom-through", "flash", "wipe"];
const STYLES_DIR = path.join(ROOT, "styles");

// ====================== 风格包（v5.3）：styles/<id>/style.json ======================

const isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** 深合并：对象逐键合并，数组/标量整体覆盖 */
function deepMerge(base, over) {
  if (!isPlainObj(base) || !isPlainObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isPlainObj(v) && isPlainObj(out[k]) ? deepMerge(out[k], v) : v;
  }
  return out;
}

/** 读取风格包：默认包 ← styles/<id>/style.json；返回合并后的完整 token 包 */
function loadStyle(rawId) {
  const id = String(rawId ?? "default").trim() || "default";
  const readPack = (pid) => {
    const p = path.join(STYLES_DIR, pid, "style.json");
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    } catch (e) {
      throw new Error(`风格包不是合法 JSON: styles/${pid}/style.json（${String(e.message).slice(0, 80)}）`);
    }
  };
  const base = readPack("default");
  if (!base) throw new Error("缺少默认风格包 styles/default/style.json");
  let pack = base;
  if (id !== "default") {
    const over = readPack(id);
    if (!over) {
      const avail = fs.existsSync(STYLES_DIR)
        ? fs
            .readdirSync(STYLES_DIR, { withFileTypes: true })
            .filter((d) => d.isDirectory() && fs.existsSync(path.join(STYLES_DIR, d.name, "style.json")))
            .map((d) => d.name)
        : [];
      throw new Error(`风格包不存在: "${id}"（可选: ${avail.join(", ") || "无"}）`);
    }
    pack = deepMerge(base, over);
    pack.id = id;
    if (!pack.name) pack.name = id;
  }
  const tdef = pack?.transition?.default ?? "cut";
  if (!TRANSITIONS.includes(tdef)) {
    throw new Error(`风格包 ${id}: transition.default="${tdef}" 不在 ${TRANSITIONS.join("/")}`);
  }
  return pack;
}

function coerce(key, raw) {
  const v = raw.trim();
  if (ARRAY_KEYS.has(key)) {
    const arr = v
      .split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (key === "values") return arr.map((x) => (Number.isNaN(Number(x)) ? x : Number(x)));
    return arr;
  }
  if (v === "true") return true;
  if (v === "false") return false;
  if (v !== "" && !Number.isNaN(Number(v))) return Number(v);
  return v;
}

function parseFrontMatter(text) {
  const norm = text.replace(/\r\n/g, "\n");
  if (!norm.startsWith("---")) return [{}, norm];
  const end = norm.indexOf("\n---", 3);
  if (end === -1) return [{}, norm];
  const fm = {};
  for (const line of norm.slice(3, end).split("\n")) {
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    if (!v) continue;
    fm[k] = Number.isNaN(Number(v)) ? v : Number(v);
  }
  return [fm, norm.slice(end + 4)];
}

// ====================== 模板层（v5.1）：vars / data / {{占位符}} / %% each ======================

/** 读取 front matter 里 vars / data 指向的 JSON（相对 md 所在目录优先，其次项目根） */
function loadJsonRef(ref, baseDir, label) {
  const cands = path.isAbsolute(ref)
    ? [ref]
    : [path.resolve(baseDir, ref), path.resolve(ROOT, ref)];
  const abs = cands.find((p) => fs.existsSync(p));
  if (!abs) throw new Error(`${label} 文件不存在: ${ref}（找过: ${cands.join(" , ")}）`);
  try {
    return JSON.parse(fs.readFileSync(abs, "utf8"));
  } catch (e) {
    throw new Error(`${label} 不是合法 JSON: ${ref}（${String(e.message).slice(0, 80)}）`);
  }
}

/** 按点路径取值：先直接当 key 查（@index/@n），再逐段下钻 */
function lookupPath(env, key) {
  if (Object.prototype.hasOwnProperty.call(env, key)) return { ok: true, value: env[key] };
  let cur = env;
  for (const seg of key.split(".")) {
    if (cur === null || typeof cur !== "object" || !(seg in cur)) return { ok: false };
    cur = cur[seg];
  }
  return { ok: true, value: cur };
}

/** 占位符取值格式化：字符串/数字/布尔原样，对象/数组 → 紧凑 JSON */
function formatValue(v, raw) {
  if (v === null || v === undefined) throw new Error(`模板变量 ${raw} 的值是 ${v}`);
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

/** 替换一行里的 {{key}} 占位符；未定义 → 报错（带文件:行号） */
function substLine(line, env, ctx) {
  return line.replace(/\{\{\s*([A-Za-z_@][\w.@-]*)\s*\}\}/g, (m, key) => {
    const r = lookupPath(env, key);
    if (!r.ok) throw new Error(`模板变量未定义: ${m}${ctx ? `（${ctx}）` : ""}`);
    return formatValue(r.value, m);
  });
}

/**
 * 展开 `%% each <name> in <path>` … `%% end` 循环块并替换占位符，返回展开后的行数组。
 * - path 解析到数组 → 逐项；解析到对象 → 按 key 转成 [{key, ...v}] 逐项
 * - path 找不到但写了逗号（a,b,c）→ 当字面量列表
 * - 块内可用 {{<name>}} / {{<name>.字段}} / {{@index}}（0 起）/ {{@n}}（1 起）
 */
function expandTemplate(lines, env, ctxName, baseLine) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    const m = line.match(/^%%\s*each\s+([A-Za-z_]\w*)\s+in\s+(.+)$/);
    if (m) {
      const name = m[1];
      const expr = m[2].trim();
      let depth = 1;
      let j = i + 1;
      for (; j < lines.length; j++) {
        const t = lines[j].trim();
        if (/^%%\s*each\b/.test(t)) depth++;
        else if (/^%%\s*end\s*$/.test(t) && --depth === 0) break;
      }
      if (depth !== 0) {
        throw new Error(`${ctxName} 第 ${baseLine + i + 1} 行：%% each 缺少配对的 %% end`);
      }
      const block = lines.slice(i + 1, j);
      let list;
      const r = lookupPath(env, expr);
      if (r.ok && Array.isArray(r.value)) list = r.value;
      else if (r.ok && r.value && typeof r.value === "object") {
        list = Object.entries(r.value).map(([k, v]) =>
          v && typeof v === "object" && !Array.isArray(v) ? { key: k, ...v } : { key: k, value: v }
        );
      } else if (!r.ok && /[,，]/.test(expr)) {
        list = expr.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      } else {
        throw new Error(`${ctxName} 第 ${baseLine + i + 1} 行：each 数据源 "${expr}" ${r.ok ? "不是数组/对象" : "未定义"}`);
      }
      if (!list.length) {
        throw new Error(`${ctxName} 第 ${baseLine + i + 1} 行：each 数据源 "${expr}" 是空的（会生成 0 场戏）`);
      }
      list.forEach((item, idx) => {
        const subEnv = { ...env, [name]: item, "@index": idx, "@n": idx + 1 };
        out.push(...expandTemplate(block, subEnv, ctxName, baseLine + i + 1));
      });
      i = j + 1;
      continue;
    }
    if (/^%%\s*end\s*$/.test(line)) {
      throw new Error(`${ctxName} 第 ${baseLine + i + 1} 行：多余的 %% end（前面没有对应的 %% each）`);
    }
    out.push(substLine(raw, env, `${ctxName} 第 ${baseLine + i + 1} 行`));
    i++;
  }
  return out;
}

function parseElement(raw) {
  const parts = raw
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const type = parts.shift();
  if (!TYPES.has(type)) {
    throw new Error(`未知组件类型: "${type}" —— 可选: ${[...TYPES].join(", ")}`);
  }
  const props = {};
  let inSec = 0;
  let outSec;
  let onWord;
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) {
      const key = POSITIONAL[type];
      if (key) props[key] = coerce(key, part);
      continue;
    }
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "in") {
      inSec = Number(v);
      continue;
    }
    if (k === "out") {
      outSec = Number(v);
      continue;
    }
    if (k === "on") {
      onWord = v;
      continue;
    }
    props[k] = coerce(k, v);
  }
  // 数据驱动图表：option 里带 _source → 提升为脚注 prop source（未显式写 source= 时），并从 option 移除
  if (type === "ChartECharts" && typeof props.option === "string") {
    try {
      const opt = JSON.parse(props.option);
      if (opt && typeof opt === "object" && !Array.isArray(opt) && typeof opt._source === "string") {
        if (props.source === undefined) props.source = opt._source;
        delete opt._source;
        props.option = JSON.stringify(opt);
      }
    } catch {
      /* option 不是合法 JSON 时留给 --check 报错 */
    }
  }
  const el = { type, in: inSec, props };
  if (outSec !== undefined) el.out = outSec;
  if (onWord !== undefined) el.on = onWord;
  return el;
}

function parseSfx(raw) {
  const out = { at: 0, file: "audio/sfx/pop.wav", volume: 0.5 };
  for (const part of raw.split("|").slice(1)) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "at") out.at = Number(v);
    else if (k === "file") out.file = v;
    else if (k === "volume") out.volume = Number(v);
  }
  return out;
}

/** %% cam | 0=1.00,0,0 | 3.2=1.10,-60,20 → [{t,s,x,y}] */
function parseCam(raw) {
  const keys = [];
  for (const part of raw.split("|").slice(1)) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const t = Number(part.slice(0, eq).trim());
    const nums = part
      .slice(eq + 1)
      .split(",")
      .map((x) => Number(x.trim()));
    if (!Number.isFinite(t) || !Number.isFinite(nums[0])) continue;
    keys.push({
      t,
      s: nums[0],
      x: Number.isFinite(nums[1]) ? nums[1] : 0,
      y: Number.isFinite(nums[2]) ? nums[2] : 0,
    });
  }
  return keys.sort((a, b) => a.t - b.t);
}

/** %% punch | at=3.84 | s=1.08 → {at,s} */
function parsePunch(raw) {
  const out = { at: 0, s: 1.06 };
  for (const part of raw.split("|").slice(1)) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = Number(part.slice(eq + 1));
    if (k === "at") out.at = v;
    else if (k === "s") out.s = v;
  }
  return out;
}

/** %% enter | zoom-through | dur=0.55 → {type,dur} */
function parseEnter(raw) {
  const out = { type: "cut", dur: 0.55 };
  for (const part of raw.split("|").slice(1)) {
    const p = part.trim();
    if (!p) continue;
    const eq = p.indexOf("=");
    if (eq > 0) {
      const k = p.slice(0, eq).trim();
      const v = p.slice(eq + 1).trim();
      if (k === "dur") out.dur = Number(v);
      else if (k === "type" && TRANSITIONS.includes(v)) out.type = v;
    } else if (TRANSITIONS.includes(p)) {
      out.type = p;
    }
  }
  return out;
}

function parseBody(body) {
  const scenes = [];
  let cur = null;
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("# ")) {
      const [id, label] = line
        .slice(2)
        .split("|")
        .map((s) => s.trim());
      cur = {
        id: id || `s${scenes.length + 1}`,
        label: label || "",
        layout: "center",
        parts: [],
        elements: [],
        sfx: [],
        camera: [],
        punches: [],
        transition: undefined,
      };
      scenes.push(cur);
      continue;
    }
    if (!cur) continue;
    if (line.startsWith("%%")) {
      const d = line.slice(2).trim();
      const lm = d.match(/^layout\s*[:：]\s*(\w+)/);
      if (lm) {
        cur.layout = lm[1];
        continue;
      }
      if (/^sfx\b/.test(d)) {
        cur.sfx.push(parseSfx(d));
        continue;
      }
      if (/^cam\b/.test(d)) {
        cur.camera.push(...parseCam(d));
        continue;
      }
      if (/^punch\b/.test(d)) {
        cur.punches.push(parsePunch(d));
        continue;
      }
      if (/^(enter|transition)\b/.test(d)) {
        cur.transition = parseEnter(d);
        continue;
      }
      cur.elements.push(parseElement(d));
      continue;
    }
    cur.parts.push(line.replace(/^(口播|旁白|narration)\s*[:：]\s*/, ""));
  }
  return scenes;
}

/**
 * 把元素上的 `on=某个词` 解析为场景内相对入场时间（秒）：
 * 在 words.json 拼出的整段口播里找该词的所有出现位置，优先取落在本场景时间窗内的那次；
 * 若本场景没念到，则回退到全程首次出现并截断到场景内，同时打印警告。
 */
function resolveOn(scenesOut, { silent = false } = {}) {
  const issues = [];
  const wordsPath = path.join(ROOT, "public", "audio", "words.json");
  let text = "";
  const charMs = [];
  if (fs.existsSync(wordsPath)) {
    const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
    if (Array.isArray(words)) {
      for (const w of words) {
        const t = String(w.text ?? "");
        for (let i = 0; i < t.length; i++) {
          text += t[i];
          charMs.push(Number(w.startMs) || 0);
        }
      }
    }
  }
  let resolved = 0;
  for (const s of scenesOut) {
    for (const el of s.elements) {
      if (el.on === undefined) continue;
      const kw = String(el.on).trim();
      delete el.on;
      if (!kw) {
        el.in = 0;
        continue;
      }
      if (!text) {
        issues.push({
          level: "error",
          msg: `[${s.id}] on=${kw} 无法解析：没有 public/audio/words.json（先跑配音脚本）`,
        });
        el.in = 0;
        continue;
      }
      const occ = [];
      let idx = text.indexOf(kw);
      while (idx >= 0) {
        occ.push(charMs[idx] ?? 0);
        idx = text.indexOf(kw, idx + Math.max(1, kw.length));
      }
      if (!occ.length) {
        issues.push({ level: "error", msg: `[${s.id}] on=${kw} 未在口播里找到（in 记为 0）` });
        el.in = 0;
        continue;
      }
      const s0 = s.start * 1000;
      const s1 = (s.start + s.dur) * 1000;
      const inWin = occ.filter((m) => m >= s0 - 40 && m < s1);
      let abs = inWin[0];
      if (abs === undefined) {
        abs = occ[0];
        issues.push({
          level: "warn",
          msg: `[${s.id}] on=${kw} 本场景口播里没出现，回退到全程首次出现位置`,
        });
      } else if (inWin.length > 1) {
        issues.push({
          level: "warn",
          msg: `[${s.id}] on=${kw} 在本场景口播里出现 ${inWin.length} 次（取第一次 ${(abs / 1000 - s.start).toFixed(2)}s），可换更具体的词`,
        });
      }
      const rel = Math.max(0, Math.min(s.dur - 0.2, abs / 1000 - s.start));
      el.in = Number(rel.toFixed(3));
      resolved++;
    }
  }
  if (!silent) for (const i of issues) console.warn(`  ⚠ ${i.msg}`);
  if (resolved) console.log(`  on=<词> 共解析 ${resolved} 处` + (issues.length && !silent ? `（另有 ${issues.length} 条告警）` : ""));
  return issues;
}

/**
 * --suggest-cuts：按 words.json 的句末标点 / 停顿，给每个场景输出"切点建议"
 * （秒为场景内相对时间，可直接用于 %% enter / punch / sfx / 元素 in= / Host at=）。
 */
function suggestCuts(scenesOut) {
  const wordsPath = path.join(ROOT, "public", "audio", "words.json");
  if (!fs.existsSync(wordsPath)) {
    console.log("  (没有 words.json，无法给出切点建议)");
    return;
  }
  const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
  console.log("切点建议（场景内相对秒；句末=句号/问号/叹号/分号，停顿=词间空档≥0.28s）:");
  for (const s of scenesOut) {
    const ws = words.filter((w) => w.endMs > s.start * 1000 && w.startMs < (s.start + s.dur) * 1000);
    const cuts = [];
    let buf = "";
    for (let i = 0; i < ws.length; i++) {
      buf += String(ws[i].text ?? "");
      if (i === ws.length - 1) break;
      const gap = (ws[i + 1].startMs - ws[i].endMs) / 1000;
      const strong = /[。.！!？?；;…]["”」』）)]*$/.test(String(ws[i].text ?? "").trim());
      if (!strong && gap < 0.28) continue;
      const t = ws[i].endMs / 1000 - s.start;
      cuts.push({ t, gap, strong, text: buf });
      buf = "";
    }
    if (!cuts.length) continue;
    console.log(`  [${s.id}]`);
    for (const c of cuts) {
      const tail = c.text.length > 20 ? "…" + c.text.slice(-20) : c.text;
      const why = c.strong ? "句末" : "停顿";
      const g = c.gap >= 0.28 ? ` 空档 ${c.gap.toFixed(2)}s` : "";
      console.log(`     ${c.t.toFixed(2).padStart(6)}s  ${why}${g}  「${tail}」`);
    }
  }
}

/* ============================================================
 * --auto-cuts: 把切点回填成 punch / sfx
 * ============================================================ */

/** 取每个场景的切点（句末标点 或 ≥0.28s 停顿），返回 Map<sceneId, [{t,gap,strong}]> */
function cutPoints(scenesOut) {
  const wordsPath = path.join(ROOT, "public", "audio", "words.json");
  const map = new Map();
  if (!fs.existsSync(wordsPath)) return map;
  const words = JSON.parse(fs.readFileSync(wordsPath, "utf8"));
  for (const s of scenesOut) {
    const ws = words.filter((w) => w.endMs > s.start * 1000 && w.startMs < (s.start + s.dur) * 1000);
    const cuts = [];
    for (let i = 0; i < ws.length - 1; i++) {
      const gap = (ws[i + 1].startMs - ws[i].endMs) / 1000;
      const strong = /[。.！!？?；;…]["”」』）)]*$/.test(String(ws[i].text ?? "").trim());
      if (!strong && gap < 0.28) continue;
      cuts.push({ t: ws[i].endMs / 1000 - s.start, gap, strong });
    }
    map.set(s.id, cuts);
  }
  return map;
}

/**
 * 句末强切点 → 若附近(±0.45s)没有 punch 则补 punch(s=1.05)，没有 sfx 则补 pop(vol 0.35)；
 * 长停顿(≥0.36s)只补 punch。每场最多补 3 个 punch / 2 个 sfx；跳过开头 0.9s 和结尾 0.15s。
 */
function applyAutoCuts(scenesOut) {
  const cuts = cutPoints(scenesOut);
  const added = [];
  if (!cuts.size) {
    console.log("  --auto-cuts 跳过：没有 words.json");
    return added;
  }
  for (const s of scenesOut) {
    const cs = cuts.get(s.id) || [];
    let nP = 0;
    let nS = 0;
    for (const c of cs) {
      const t = Number(c.t.toFixed(2));
      if (t < 0.9 || t > s.dur - 0.15) continue;
      if (!c.strong && c.gap < 0.36) continue;
      if (nP < 3 && !s.punches.some((x) => Math.abs(x.at - t) < 0.45)) {
        s.punches.push({ at: t, s: 1.05 });
        nP++;
        added.push(`[${s.id}] +punch at=${t} | s=1.05`);
      }
      if (c.strong && nS < 2 && !s.sfx.some((x) => Math.abs(x.at - t) < 0.45)) {
        s.sfx.push({ at: t, file: "audio/sfx/pop.wav", volume: 0.35 });
        nS++;
        added.push(`[${s.id}] +sfx at=${t} | file=audio/sfx/pop.wav | volume=0.35`);
      }
    }
    s.punches.sort((a, b) => a.at - b.at);
    s.sfx.sort((a, b) => a.at - b.at);
  }
  if (added.length) {
    console.log(`  --auto-cuts 回填 ${added.length} 处：`);
    for (const a of added) console.log(`    ${a}`);
  } else {
    console.log("  --auto-cuts：各切点附近都已有 punch/sfx，无需回填");
  }
  return added;
}

/* ============================================================
 * --check: 编译期静态检查
 * ============================================================ */

const SRC_TYPES = new Set(["Image", "PhotoCard", "WebShot", "Magnifier", "BRoll"]);
const OVERLAY_TYPES = new Set(["KeywordStamp", "NumberHit", "Magnifier", "Callout", "Spotlight"]);
const BIG_OVERLAY = new Set(["KeywordStamp", "NumberHit", "Magnifier"]); // 受字幕带/主持人小窗约束
const PUBLIC_DIR = path.join(ROOT, "public");

const numOr = (v, d) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : d;
};
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** 估算文本像素宽（CJK≈1.0em，ASCII≈0.58em，空格 0.32em） */
function estTextW(str, fs, extra = 0) {
  let w = 0;
  for (const ch of String(str ?? "")) {
    if (/[\u2E80-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/.test(ch)) w += fs * 1.0 + extra;
    else if (ch === " ") w += fs * 0.32;
    else w += fs * 0.58 + extra;
  }
  return w;
}

const elLabel = (el) => {
  const p = el.props || {};
  if (p.text !== undefined) return `${el.type}「${p.text}」`;
  if (p.value !== undefined) return `${el.type}「${p.value}」`;
  if (p.src !== undefined) return `${el.type}「${p.src}」`;
  return el.type;
};

/** 估算 overlay 元素包围盒（像素）。几何常数与各组件源码保持一致（k=0.66 窄版：9:16 / 1:1）。 */
function estBox(el, W, H) {
  const p = el.props || {};
  const narrow = H >= W;
  const k = narrow ? 0.66 : 1;
  switch (el.type) {
    case "KeywordStamp": {
      const fs = Math.round((narrow ? 176 : 150) * k * Math.max(0.3, numOr(p.size, 1)));
      const tw = estTextW(p.text, fs, fs * 0.04);
      let w = tw + 2 * Math.round(fs * 0.34) + fs * 0.12;
      let h = fs * 1.1 + 2 * Math.round(fs * 0.14);
      if (p.sub) {
        h += Math.round(14 * k) + Math.round(32 * k) * 1.3 + Math.round(16 * k);
        w = Math.max(w, estTextW(p.sub, Math.round(32 * k), Math.round(3 * k)) + Math.round(44 * k));
      }
      const cx = numOr(p.x, 0.5) * W;
      const cy = numOr(p.y, 0.44) * H;
      return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
    }
    case "NumberHit": {
      const fs = Math.round((narrow ? 250 : 210) * k * Math.max(0.3, numOr(p.size, 1)));
      const tw = estTextW(String(p.value ?? ""), fs, -2);
      const unitW = p.unit ? estTextW(p.unit, Math.round(fs * 0.4)) + Math.round(14 * k) : 0;
      const labelW = p.label ? estTextW(p.label, Math.round(46 * k), Math.round(4 * k)) : 0;
      const w = Math.max(tw + unitW, labelW);
      const h = fs + (p.label ? Math.round(10 * k) + Math.round(46 * k) * 1.3 : 0);
      const cx = numOr(p.x, 0.5) * W;
      const cy = numOr(p.y, 0.42) * H;
      return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
    }
    case "Magnifier": {
      const R = Math.max(70, numOr(p.r, 0.15) * H);
      const cx = numOr(p.x, 0.78) * W;
      const cy = numOr(p.y, 0.3) * H;
      let x1 = cx + 1.29 * R;
      let y1 = cy + 1.22 * R;
      if (p.label) {
        const lw = estTextW(p.label, Math.round(30 * k), Math.round(2 * k)) + Math.round(40 * k);
        x1 = Math.max(x1, cx + lw / 2);
        y1 = Math.max(y1, cy + R + Math.round(16 * k) + Math.round(30 * k) * 1.3 + Math.round(16 * k));
      }
      return { x0: cx - R, y0: cy - R, x1, y1 };
    }
    case "Callout": {
      const bx = numOr(p.x, 0.4) * W;
      const by = numOr(p.y, 0.4) * H;
      if (p.style === "tag") {
        const fs = 30;
        const w = estTextW(p.text, fs) + fs * 1.5;
        const h = Math.round(fs * 1.9);
        return { x0: bx, y0: by, x1: bx + w, y1: by + h };
      }
      return {
        x0: bx,
        y0: by,
        x1: bx + numOr(p.w, 0.2) * W,
        y1: by + numOr(p.h, 0.2) * H,
      };
    }
    case "Spotlight": {
      const bx = numOr(p.x, 0.3) * W;
      const by = numOr(p.y, 0.25) * H;
      return {
        x0: bx,
        y0: by,
        x1: bx + numOr(p.w, 0.4) * W,
        y1: by + numOr(p.h, 0.5) * H,
      };
    }
  }
  return null;
}

/** Host 小窗（pip）区域；全屏或 side 返回 null。几何与 Host.tsx 一致。 */
function pipZone(hostEl, W, H) {
  const p = hostEl.props || {};
  const portrait = H > W;
  const square = !portrait && Math.abs(W - H) <= 2;
  const narrow = portrait || square;
  const mode = p.mode || "pip";
  const isPip = mode === "pip" || (mode === "full" && p.to === "pip");
  if (!isPip) return null;
  const w = numOr(p.w, 240);
  const pw = narrow ? Math.round(w * 0.72) : w;
  const ph = Math.round(pw * 1.22);
  const sideMargin = narrow ? 30 : 40;
  const topMargin = portrait ? 150 : square ? 96 : 36;
  const bottomMargin = portrait ? 310 : square ? 120 : 36;
  const pos = p.pos || "br";
  const x = pos === "br" || pos === "tr" ? W - pw - sideMargin : sideMargin;
  const y = pos === "br" || pos === "bl" ? H - ph - bottomMargin : topMargin;
  return { x0: x, y0: y, x1: x + pw, y1: y + ph };
}

function lintBoard(scenesOut, meta) {
  const errors = [];
  const warns = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warns.push(m);
  const assetExists = (rel) =>
    fs.existsSync(path.join(PUBLIC_DIR, String(rel).replace(/^\.?\//, "")));
  const checkFile = (rel, where) => {
    if (!rel) return;
    const s = String(rel);
    if (/^TODO/i.test(s)) {
      warn(`${where} 还是占位素材（${s}），记得替换`);
      return;
    }
    if (!assetExists(s)) err(`${where} 缺少素材文件 public/${s.replace(/^\.?\//, "")}`);
  };

  checkFile(meta.narration, "[meta] narration");
  checkFile(meta.bgm, "[meta] bgm");
  checkFile(meta.words, "[meta] words");
  if (!meta.keywords || !meta.keywords.length) warn("[meta] 没有 keywords（字幕关键词高亮不生效）");

  const ORI = [
    ["16:9", 1920, 1080],
    ["9:16", 1080, 1920],
    ["1:1", 1080, 1080],
  ];

  for (const s of scenesOut) {
    const tr = s.transition;
    if (tr && tr.type !== "cut" && tr.dur > s.dur) {
      warn(`[${s.id}] enter ${tr.type} dur=${tr.dur}s 超过场景时长 ${s.dur}s`);
    }
    for (const pk of s.punches) {
      if (pk.at < 0 || pk.at > s.dur) warn(`[${s.id}] punch at=${pk.at}s 超出场景时长 ${s.dur}s`);
    }
    for (const fx of s.sfx) {
      if (fx.at < 0 || fx.at > s.dur + 0.05) warn(`[${s.id}] sfx at=${fx.at}s 超出场景时长 ${s.dur}s`);
      checkFile(fx.file, `[${s.id}] sfx`);
    }
    for (const k of s.camera) {
      if (k.t > s.dur + 0.5) warn(`[${s.id}] cam 关键帧 t=${k.t}s 超出场景时长 ${s.dur}s`);
    }
    if (!s.elements.length) warn(`[${s.id}] 场景没有任何画面元素`);

    for (const el of s.elements) {
      const p = el.props || {};
      const tag = `[${s.id}] ${elLabel(el)}`;
      if (SRC_TYPES.has(el.type)) {
        if (!p.src) err(`${tag} 缺少 src`);
        else checkFile(p.src, tag);
      }
      if (el.type === "Host") {
        checkFile(p.src, `${tag} src`);
        checkFile(p.pipSrc, `${tag} pipSrc`);
      }
      if (el.type === "WebShot" && p.hl !== undefined) {
        const arr = (Array.isArray(p.hl) ? p.hl : String(p.hl).split(/[,，]/)).map(Number);
        if (arr.length !== 4 || arr.some((n) => !Number.isFinite(n) || n < 0 || n > 1)) {
          err(`${tag} hl 需要 x,y,w,h 四个 0~1 数字（当前 "${p.hl}"）`);
        }
      }
      if (el.type === "ChartECharts" && typeof p.option === "string") {
        try {
          JSON.parse(p.option);
        } catch (e) {
          err(`${tag} option 不是合法 JSON（${String(e.message).slice(0, 50)}）`);
        }
      }
      // 时间
      const inS = numOr(el.in, 0);
      if (inS < 0) err(`${tag} in=${inS} 为负`);
      if (inS > s.dur + 0.05) err(`${tag} in=${inS}s 晚于场景结束 ${s.dur}s（永远不会出现）`);
      if (el.out !== undefined) {
        const outS = numOr(el.out, 0);
        if (outS <= inS) err(`${tag} out=${outS}s 不晚于 in=${inS}s`);
        else if (outS > s.dur + 0.05) warn(`${tag} out=${outS}s 超出场景时长 ${s.dur}s`);
      }
      // overlay 几何（两种画幅分别估）
      if (OVERLAY_TYPES.has(el.type)) {
        for (const [name, W, H] of ORI) {
          const b = estBox(el, W, H);
          if (!b) continue;
          if (b.x0 < -0.01 * W || b.y0 < -0.01 * H || b.x1 > 1.01 * W || b.y1 > 1.01 * H) {
            warn(
              `${tag} ${name} 估计越界（x ${(b.x0 / W).toFixed(2)}→${(b.x1 / W).toFixed(2)}, y ${(b.y0 / H).toFixed(2)}→${(b.y1 / H).toFixed(2)}）`
            );
          }
          if (BIG_OVERLAY.has(el.type)) {
            const capTopR = H > W ? 0.84 : 0.855;
            if (b.y1 > capTopR * H) {
              warn(`${tag} ${name} 下沿 y≈${(b.y1 / H).toFixed(2)} 可能与字幕带（y>${capTopR}）重叠`);
            }
            for (const h of s.elements) {
              if (h.type !== "Host") continue;
              const z = pipZone(h, W, H);
              if (z && overlap(b, z)) warn(`${tag} ${name} 可能与主持人小窗重叠`);
            }
          }
        }
      }
    }

    // overlay 互相重叠（时间有交集 + 包围盒相交）
    const ovs = s.elements.filter((el) => OVERLAY_TYPES.has(el.type));
    for (const [name, W, H] of ORI) {
      for (let i = 0; i < ovs.length; i++) {
        for (let j = i + 1; j < ovs.length; j++) {
          const a = ovs[i];
          const b = ovs[j];
          const a0 = numOr(a.in, 0);
          const a1 = a.out ?? s.dur;
          const b0 = numOr(b.in, 0);
          const b1 = b.out ?? s.dur;
          if (Math.min(a1, b1) - Math.max(a0, b0) <= 0.05) continue;
          const ba = estBox(a, W, H);
          const bb = estBox(b, W, H);
          if (ba && bb && overlap(ba, bb)) {
            warn(`[${s.id}] ${name} ${elLabel(a)} 与 ${elLabel(b)} 估计重叠`);
          }
        }
      }
    }
  }
  return { errors, warns };
}

// ====================== 一稿多版（v5.2）：series 系列包装 / 短版裁剪 / --variants ======================

/** 期号显示：纯数字/字母 → "第 01 期"；已写成「第…期」原样返回（与 src/components/SeriesOverlay.tsx 同规则） */
const seriesIssueLabel = (issue) => {
  const s = String(issue ?? "").trim();
  if (!s) return "";
  return /^第.*期$/.test(s) ? s : `第 ${s} 期`;
};

/**
 * front matter `series:` 归一化：
 *   series: 风格实验课                              —— 只写栏目名
 *   series: {"name":"风格实验课","issue":"01",...}   —— 一行 JSON
 * 字段：name* / brand(角标品牌字,默认=name) / issue(期号) / ep(本期标题)
 *       intro(true→2.2s | 秒数 | 省略=0 不显示片头标) / corner(角标,默认 true)
 *       progress(进度条,默认 true) / chapters(章节条,默认 true)
 *       endCard(片尾题卡,默认 false) / endTitle / endSub / endDur(默认 2.4s)
 *       endSfx(片尾题卡入场音效, public 下相对路径如 audio/sfx/pop.wav; 省略 = 片尾无 sfx)
 */
function parseSeries(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  let obj;
  if (isPlainObj(raw)) obj = raw;
  else if (typeof raw === "string") {
    const t = raw.trim();
    if (t.startsWith("{")) {
      try {
        obj = JSON.parse(t);
      } catch (e) {
        throw new Error(
          `front matter series 不是合法 JSON（${String(e.message).slice(0, 60)}）；可写 {"name":"栏目名","issue":"01"} 或直接写栏目名`
        );
      }
      if (!isPlainObj(obj)) throw new Error("front matter series 的 JSON 需要是对象");
    } else obj = { name: t };
  } else throw new Error("front matter series 需要是 JSON 对象或栏目名字符串");
  const name = String(obj.name ?? "").trim();
  if (!name) throw new Error('series 缺少 name（如 series: {"name":"风格实验课","issue":"01"}）');
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const intro =
    obj.intro === true ? 2.2 : obj.intro === false || obj.intro == null ? 0 : Math.max(0, n(obj.intro, 0));
  return {
    name,
    brand: String(obj.brand ?? name).trim() || name,
    issue: obj.issue == null ? "" : String(obj.issue).trim(),
    ep: String(obj.ep ?? "").trim(),
    intro,
    corner: obj.corner !== false,
    progress: obj.progress !== false,
    chapters: obj.chapters !== false,
    endCard: !!obj.endCard,
    endTitle: String(obj.endTitle ?? ""),
    endSub: String(obj.endSub ?? ""),
    endDur: Math.max(0.8, n(obj.endDur, 2.4)),
    endSfx: String(obj.endSfx ?? "").trim(),
  };
}

/** 片尾题卡（series.endCard）：追加一场 TitleCard，接在正文最后一场之后 */
function makeEndCard(scenes, meta, series) {
  const start = Number(Math.max(...scenes.map((s) => s.start + s.dur)).toFixed(3));
  const sub = series.endSub || [series.name, seriesIssueLabel(series.issue)].filter(Boolean).join(" · ");
  return {
    id: "endcard",
    label: "片尾",
    start,
    dur: series.endDur,
    layout: "center",
    narration: "",
    elements: [
      {
        type: "TitleCard",
        in: 0.1,
        props: {
          title: series.endTitle || meta.title,
          sub,
          tag: series.brand,
          accent: "orange",
          size: 0.82,
        },
      },
    ],
    // 片尾题卡入场音效（series.endSfx，可选）：TitleCard in=0.1 起弹 → 音效 at=0.1
    sfx: series.endSfx ? [{ at: 0.1, file: series.endSfx, volume: 0.3 }] : [],
    camera: [],
    punches: [],
    transition: { type: "fade", dur: 0.35 },
  };
}

/**
 * 短版（v5.2 一稿多版）：
 *   1) 选场：首场必留；其余按权重（口播字数 + 30×元素数）从高到低贪心加入，直到再放就超目标时长；
 *      保留原顺序。
 *   2) 重排时间线：首场从 0 切片（保留片头静音），其余保留场次首尾相接。
 *   3) 有旁白音频时：ffmpeg 按切片拼接 → public/audio/_variants/<slug>_short.<ext>，
 *      词级时间戳同样按切片重排 → <slug>_short_words.json（字幕/BGM 闪避自动跟着走）。
 *   4) 片尾题卡：series.endCard 开启时短版也带片尾；片头标 intro 在短版里关掉（省时长）。
 * 无旁白的稿子（如 style-swatch 样张）只裁画面，不产生任何音频文件。
 */
function buildShortBoard({ meta, style, scenes, series, target, outFile }) {
  const notes = [];
  const weight = (s) => [...s.narration].length + 30 * s.elements.length;
  const totalFull = Math.max(...scenes.map((s) => s.start + s.dur));
  const chosen = new Set([0]);
  let used = scenes[0].dur;
  const rest = scenes
    .map((s, i) => ({ i, w: weight(s) }))
    .filter((x) => x.i !== 0)
    .sort((a, b) => b.w - a.w || a.i - b.i);
  for (const { i } of rest) {
    if (used + scenes[i].dur <= target + 1e-6) {
      chosen.add(i);
      used += scenes[i].dur;
    }
  }
  const idxs = [...chosen].sort((a, b) => a - b);
  if (idxs.length === scenes.length) notes.push(`目标 ${target}s ≥ 全片 ${totalFull.toFixed(2)}s，全部保留（未裁剪）`);
  if (scenes[0].dur > target + 1e-6) notes.push(`首场 ${scenes[0].dur.toFixed(2)}s 已超目标 ${target}s，只保留首场`);

  // 重排时间线 + 记录音频切片
  const slices = [];
  let cursor = scenes[0].start;
  const outScenes = idxs.map((i, n) => {
    const s = scenes[i];
    const start = Number(cursor.toFixed(3));
    slices.push(
      n === 0
        ? { fromMs: 0, toMs: Math.round((s.start + s.dur) * 1000), newStartMs: Math.round(start * 1000) }
        : {
            fromMs: Math.round(s.start * 1000),
            toMs: Math.round((s.start + s.dur) * 1000),
            newStartMs: Math.round(start * 1000),
          }
    );
    cursor = start + s.dur;
    return { ...s, start };
  });
  const bodyDur = Number(Math.max(...outScenes.map((s) => s.start + s.dur)).toFixed(3));

  const outMeta = { ...meta, short: target, variant: "short" };
  if (series) outMeta.series = { ...series, intro: 0 };

  // —— 旁白音频切片 + 词级时间戳重排 ——
  const pub = path.join(ROOT, "public");
  const srcAudio = meta.narration ? path.join(pub, String(meta.narration)) : null;
  if (srcAudio && fs.existsSync(srcAudio)) {
    const slug = path
      .basename(outFile)
      .replace(/\.json$/i, "")
      .replace(/[^\w.-]+/g, "_");
    const ext = path.extname(srcAudio) || ".wav";
    const relDir = "audio/_variants";
    const absDir = path.join(pub, "audio", "_variants");
    fs.mkdirSync(absDir, { recursive: true });
    const wavAbs = path.join(absDir, `${slug}_short${ext}`);
    const parts = slices
      .map(
        (sl, i) =>
          `[0:a]atrim=start=${(sl.fromMs / 1000).toFixed(3)}:end=${(sl.toMs / 1000).toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`
      )
      .join(";");
    const concat = slices.map((_, i) => `[a${i}]`).join("") + `concat=n=${slices.length}:v=0:a=1[out]`;
    const p = spawnSync(
      "ffmpeg",
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        srcAudio,
        "-filter_complex",
        `${parts};${concat}`,
        "-map",
        "[out]",
        "-c:a",
        "pcm_s16le",
        wavAbs,
      ],
      { encoding: "utf8" }
    );
    if (p.error || p.status !== 0) {
      throw new Error(
        `短版旁白切片失败（需要 PATH 里有 ffmpeg）：${(p.error && p.error.message) || String(p.stderr || "").slice(-300)}`
      );
    }
    outMeta.narration = `${relDir}/${slug}_short${ext}`;

    const srcWords = meta.words ? path.join(pub, String(meta.words)) : null;
    if (srcWords && fs.existsSync(srcWords)) {
      let words = [];
      try {
        words = JSON.parse(fs.readFileSync(srcWords, "utf8"));
      } catch {
        words = [];
      }
      if (Array.isArray(words) && words.length) {
        const out = [];
        for (const sl of slices) {
          for (const w of words) {
            if (w.startMs < sl.fromMs - 15 || w.startMs >= sl.toMs) continue;
            const st = Math.max(sl.fromMs, w.startMs);
            const en = Math.min(sl.toMs, w.endMs);
            const newSt = st - sl.fromMs + sl.newStartMs;
            const newEn = en - sl.fromMs + sl.newStartMs;
            out.push({
              text: w.text,
              startMs: newSt,
              endMs: Math.max(newSt + 10, newEn),
            });
          }
        }
        fs.writeFileSync(path.join(absDir, `${slug}_short_words.json`), JSON.stringify(out) + "\n", "utf8");
        outMeta.words = `${relDir}/${slug}_short_words.json`;
      }
    }
  } else {
    // 没有旁白音频：短版不带声音引用，免得声画不同步
    delete outMeta.narration;
    delete outMeta.words;
  }

  let outScenesFull = outScenes;
  if (series && series.endCard) outScenesFull = [...outScenes, makeEndCard(outScenes, outMeta, series)];
  const totalShort = Math.max(...outScenesFull.map((s) => s.start + s.dur));
  return {
    board: { meta: outMeta, style, scenes: outScenesFull },
    idxs,
    bodyDur,
    totalShort,
    notes,
  };
}

function main() {
  // 参数：--short 20 / --short=20 带一个秒数（不吃进 positional）；其余 --xxx 进 flags
  const argv = process.argv.slice(2);
  const flags = new Set();
  const positional = [];
  let shortFlag;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--short") {
      const nx = argv[i + 1];
      if (nx === undefined || nx.startsWith("--") || !Number.isFinite(Number(nx))) {
        throw new Error("--short 需要一个秒数：--short 20 或 --short=20");
      }
      shortFlag = Number(nx);
      i++;
    } else if (a.startsWith("--short=")) {
      const raw = a.slice("--short=".length);
      if (raw === "" || !Number.isFinite(Number(raw))) throw new Error(`--short=${raw} 不是合法秒数`);
      shortFlag = Number(raw);
    } else if (a.startsWith("--")) flags.add(a);
    else positional.push(a);
  }
  const inFile = positional[0] || path.join(ROOT, "script", "sample.md");
  const outFile = positional[1] || path.join(ROOT, "public", "storyboard.json");

  const text = fs.readFileSync(inFile, "utf8");
  const [fm, body] = parseFrontMatter(text);

  // —— 模板层（v5.1）：vars / data JSON → 占位符替换 → each 展开 ——
  const mdDir = path.dirname(path.resolve(inFile));
  const vars =
    fm.vars && typeof fm.vars === "string" ? loadJsonRef(fm.vars, mdDir, "vars") : {};
  const data =
    fm.data && typeof fm.data === "string" ? loadJsonRef(fm.data, mdDir, "data") : {};
  const env = { ...vars, data };
  for (const k of Object.keys(fm)) {
    if (typeof fm[k] === "string") fm[k] = substLine(fm[k], env, `front matter ${k}`);
  }
  // —— 风格包（v5.3）：front matter style: <id> → 默认包 ← 风格包 深合并 ——
  const style = loadStyle(fm.style);
  const styleTransition = {
    type: style.transition?.default ?? "cut",
    dur: Number(style.transition?.dur ?? 0.55),
  };
  // 文件行号 = front matter 占用的行数 + 正文内行号
  const fmLineCount =
    text.replace(/\r\n/g, "\n").split("\n").length - body.split("\n").length;
  const expanded = expandTemplate(
    body.split("\n"),
    env,
    path.basename(inFile),
    fmLineCount
  ).join("\n");
  const scenes = parseBody(expanded);
  if (!scenes.length) throw new Error("没有任何场景 (# 开头) 被解析到");

  // 实测配音时长优先
  const timingsPath = path.join(ROOT, "public", "audio", "timings.json");
  const timings = fs.existsSync(timingsPath)
    ? JSON.parse(fs.readFileSync(timingsPath, "utf8"))
    : null;

  let cursor = 0;
  const scenesOut = scenes.map((s) => {
    const narration = s.parts.join("");
    let start;
    let dur;
    if (timings && timings[s.id]) {
      start = timings[s.id].start;
      dur = timings[s.id].dur;
    } else {
      const n = [...narration].length;
      dur = Math.max(2.5, Number((n * 0.24 + 1.0).toFixed(2)));
      start = Number(cursor.toFixed(3));
      cursor = start + dur;
    }
    return {
      id: s.id,
      label: s.label,
      start,
      dur,
      layout: s.layout,
      narration,
      elements: s.elements,
      sfx: s.sfx,
      camera: s.camera,
      punches: s.punches,
      transition: s.transition ?? styleTransition,
    };
  });

  const onIssues = resolveOn(scenesOut, { silent: flags.has("--check") });
  if (flags.has("--auto-cuts")) applyAutoCuts(scenesOut);

  const meta = {
    title: fm.title ?? "未命名",
    fps: fm.fps ?? 30,
    width: fm.width ?? 1920,
    height: fm.height ?? 1080,
    narration: fm.narration,
    bgm: fm.bgm,
    bgmVolume: fm.bgmVolume ?? 0.16,
    words: fm.words,
    keywords: fm.keywords
      ? String(fm.keywords)
          .split(/[,，、]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    style: style.id,
  };
  // —— 一稿多版（v5.2）：series 系列包装 / short 短版 ——
  const series = parseSeries(fm.series);
  if (series) meta.series = series;
  const declShort =
    fm.short !== undefined && fm.short !== "" && Number.isFinite(Number(fm.short)) ? Number(fm.short) : undefined;
  const wantVariants = flags.has("--variants");
  const shortTarget = shortFlag ?? declShort;
  if (shortTarget !== undefined && !(shortTarget > 0)) throw new Error(`短版时长需要是正数（当前 ${shortTarget}）`);
  if (wantVariants && shortTarget === undefined) {
    throw new Error("--variants 需要短版目标时长：在 front matter 写 short: 20，或命令行加 --short 20");
  }
  const onlyShort = shortFlag !== undefined && !wantVariants;
  if (shortTarget !== undefined && (wantVariants || onlyShort)) meta.short = shortTarget;

  const playScenes = scenesOut; // 正文场次（不含片尾），短版从这里挑
  let short = null;
  if (shortTarget !== undefined && (wantVariants || onlyShort)) {
    short = buildShortBoard({ meta, style, scenes: playScenes, series, target: shortTarget, outFile });
  }
  // 片尾题卡：只有写了 series.endCard 才追加；没写 series 的旧稿产出逐字节不变
  const fullScenes = series && series.endCard ? [...playScenes, makeEndCard(playScenes, meta, series)] : playScenes;

  const board = onlyShort ? short.board : { meta, style, scenes: fullScenes };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(board, null, 2) + "\n", "utf8");

  let shortFile = null;
  if (wantVariants && short) {
    shortFile = outFile.replace(/\.json$/i, "") + ".short.json";
    fs.writeFileSync(shortFile, JSON.stringify(short.board, null, 2) + "\n", "utf8");
  }

  // 摘要
  const printScenes = (scenes) => {
    for (const s of scenes) {
      const kinds = s.elements.map((e) => e.type).join(" + ") || "(空)";
      const tr = s.transition.type === "cut" ? "" : `  [enter:${s.transition.type} ${s.transition.dur}s]`;
      const cam = s.camera.length ? `  cam×${s.camera.length}` : "";
      const pn = s.punches.length ? ` punch×${s.punches.length}` : "";
      console.log(
        `  [${s.id}] ${s.start.toFixed(2)}s → ${(s.start + s.dur).toFixed(2)}s  (${s.dur.toFixed(2)}s)${tr}${cam}${pn}  ${kinds}`
      );
    }
  };
  const total = Math.max(...board.scenes.map((s) => s.start + s.dur));
  console.log(`✓ ${path.relative(ROOT, inFile)} -> ${path.relative(ROOT, outFile)}${onlyShort ? "（短版）" : ""}`);
  printScenes(board.scenes);
  console.log(
    `  总时长 ≈ ${total.toFixed(2)}s @ ${board.meta.fps}fps  ·  风格 ${style.name} (${style.id})${series ? `  ·  系列 ${series.name}` : ""}`
  );
  if (short && !onlyShort) {
    const keptIds = short.idxs.map((i) => playScenes[i].id).join(" + ");
    const ec = series && series.endCard ? `（含片尾 ${series.endDur}s）` : "";
    console.log(
      `  短版 -> ${path.relative(ROOT, shortFile)}  目标 ${shortTarget}s → 选 ${keptIds}  正文 ${short.bodyDur.toFixed(2)}s / 成片 ${short.totalShort.toFixed(2)}s${ec}`
    );
    for (const n of short.notes) console.log(`    · ${n}`);
    printScenes(short.board.scenes);
  } else if (short && onlyShort) {
    for (const n of short.notes) console.log(`    · ${n}`);
  }
  if (flags.has("--suggest-cuts")) suggestCuts(scenesOut);
  if (flags.has("--check")) {
    const { errors, warns } = lintBoard(board.scenes, board.meta);
    for (const i of onIssues) (i.level === "error" ? errors : warns).push(i.msg);
    if (wantVariants && short) {
      const sres = lintBoard(short.board.scenes, short.board.meta);
      for (const e of sres.errors) errors.push(`[短版] ${e}`);
      for (const w of sres.warns) warns.push(`[短版] ${w}`);
    }
    console.log(`检查(--check)：${errors.length} 错误 / ${warns.length} 警告`);
    for (const e of errors) console.log(`  ✗ ${e}`);
    for (const w of warns) console.log(`  ⚠ ${w}`);
    if (errors.length) {
      process.exitCode = 1;
    } else {
      console.log("  ✓ 通过（overlay 几何为估算，最终以抽帧目检为准）");
    }
  }
}

try {
  main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
