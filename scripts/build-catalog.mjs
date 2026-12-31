#!/usr/bin/env node
/**
 * build-catalog.mjs —— 从 styles/<id>/style.json 生成「风格包目录表」（v5.6）
 *
 * 用法:
 *   node scripts/build-catalog.mjs           # 把生成的目录表打印到 stdout（不改文件）
 *   node scripts/build-catalog.mjs --write   # 写回 styles/README.md 的 catalog 标记之间
 *   node scripts/build-catalog.mjs --check   # 校验 README 与 style.json 是否同步；不同步 → 退出码 1（CI 用）
 *
 * 读什么:
 *   styles/<id>/style.json 的 id / name / nameEn / description / transition / color.{bg1,ink,accent,cyan}
 *   + 同目录是否有 STYLE.md / reference.jpg（有就链接，缺了只警告不报错）
 * 写什么:
 *   styles/README.md 里两行标记之间的内容:
 *     <!-- catalog:begin （由 scripts/build-catalog.mjs --write 生成，勿手改） -->
 *     …表格…
 *     <!-- catalog:end -->
 *
 * 新增风格包后跑一次 --write；忘了跑 CI 的 --check 会失败并提示。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
process.chdir(ROOT);

const BEGIN = "<!-- catalog:begin （由 scripts/build-catalog.mjs --write 生成，勿手改） -->";
const END = "<!-- catalog:end -->";
const README = "styles/README.md";

const argv = process.argv.slice(2);
const write = argv.includes("--write");
const check = argv.includes("--check");

function esc(s) {
  return String(s ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

/** 取 description 的「——」之前那段做表格里的气质；没有就整句。 */
function tagline(desc) {
  const s = esc(desc);
  const i = s.search(/\s*——\s*/);
  return (i > 0 ? s.slice(0, i) : s).replace(/[。；;]$/, "");
}

function loadStyles() {
  const dir = path.join(ROOT, "styles");
  const ids = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, "style.json")))
    .map((e) => e.name)
    .sort((a, b) => (a === "default" ? -1 : b === "default" ? 1 : a.localeCompare(b)));
  const out = [];
  const warns = [];
  for (const id of ids) {
    const sj = path.join(dir, id, "style.json");
    let d;
    try {
      d = JSON.parse(fs.readFileSync(sj, "utf8"));
    } catch (e) {
      throw new Error(`styles/${id}/style.json 不是合法 JSON：${e.message}`);
    }
    if (d.id && d.id !== id) warns.push(`styles/${id}/style.json 的 id="${d.id}" 与目录名不一致`);
    const hasStyle = fs.existsSync(path.join(dir, id, "STYLE.md"));
    const hasRef = fs.existsSync(path.join(dir, id, "reference.jpg"));
    if (!hasStyle) warns.push(`styles/${id}/ 缺 STYLE.md（艺术简报）`);
    if (!hasRef) warns.push(`styles/${id}/ 缺 reference.jpg（参考静帧）`);
    out.push({ id, d, hasStyle, hasRef });
  }
  return { out, warns };
}

function buildCatalog(styles) {
  const L = [];
  L.push("| id | 名称 | 气质 | 默认转场 | 参考 |");
  L.push("| --- | --- | --- | --- | --- |");
  for (const { id, d, hasStyle, hasRef } of styles) {
    const name = [esc(d.name || id), d.nameEn ? esc(d.nameEn) : ""].filter(Boolean).join(" · ");
    const tr = d.transition || {};
    const trs = `${tr.default ?? "cut"} ${Number(tr.dur ?? 0.55)}s`;
    const refs = [];
    if (hasStyle) refs.push(`[STYLE.md](${id}/STYLE.md)`);
    if (hasRef) refs.push(`[参考帧](${id}/reference.jpg)`);
    L.push(`| \`${id}\` | ${name} | ${tagline(d.description)} | ${trs} | ${refs.join(" · ") || "—"} |`);
  }
  L.push("");
  L.push("| id | 底 `bg1` | 主字 `ink` | 强调 `accent` | 次强调 `cyan` | 图表色板 `chart.palette` |");
  L.push("| --- | --- | --- | --- | --- | --- |");
  for (const { id, d } of styles) {
    const c = d.color || {};
    const pal = (d.chart && Array.isArray(d.chart.palette) ? d.chart.palette : []).map((x) => `\`${esc(x)}\``).join(" ");
    L.push(`| \`${id}\` | \`${esc(c.bg1)}\` | \`${esc(c.ink)}\` | \`${esc(c.accent)}\` | \`${esc(c.cyan)}\` | ${pal || "—"} |`);
  }
  return L.join("\n");
}

function readReadmeSection(text) {
  const a = text.indexOf(BEGIN);
  const b = text.indexOf(END);
  if (a < 0 || b < 0 || b < a) {
    throw new Error(`styles/README.md 找不到 catalog 标记（需要各占一行、顺序为 begin → end）：\n  ${BEGIN}\n  ${END}`);
  }
  return { a, b, inner: text.slice(a + BEGIN.length, b).replace(/^\n+|\n+$/g, "") };
}

function main() {
  const { out: styles, warns } = loadStyles();
  for (const w of warns) console.error(`  ⚠ ${w}`);
  const catalog = buildCatalog(styles);
  console.log(`[catalog] ${styles.length} 个风格包：${styles.map((s) => s.id).join(" / ")}`);

  if (write) {
    const readme = fs.readFileSync(README, "utf8");
    const { a, b } = readReadmeSection(readme);
    const next = `${readme.slice(0, a + BEGIN.length)}\n${catalog}\n${readme.slice(b)}`;
    if (next === readme) {
      console.log(`[catalog] ${README} 已是最新，无需改动`);
    } else {
      fs.writeFileSync(README, next, "utf8");
      console.log(`[catalog] ✓ 已写回 ${README}`);
    }
    return 0;
  }

  if (check) {
    const readme = fs.readFileSync(README, "utf8");
    const { inner } = readReadmeSection(readme);
    if (inner.trim() === catalog.trim()) {
      console.log(`[catalog] ✓ ${README} 目录与 style.json 同步（${styles.length} 个风格包）`);
      return 0;
    }
    console.error(`[catalog] ✗ ${README} 目录与 style.json 不同步 → 跑 node scripts/build-catalog.mjs --write`);
    return 1;
  }

  console.log(catalog);
  return 0;
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exitCode = 1;
}
