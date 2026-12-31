#!/usr/bin/env node
/**
 * mcp/server.mjs —— explainer-video 的 MCP 薄封装（v5.6，零依赖 stdio JSON-RPC 2.0）
 *
 * 暴露 4 个工具（让编码 Agent 直接调我们的编译器和检查器）:
 *   compile_check({script_md})   稿件（路径或 md 全文）→ compile --check 静态检查 → 摘要 / 错误
 *   render_plan({aspect?, draft?}) 只打印渲染计划（分段 / 缓存命中 / 总帧数），不渲染
 *   list_templates()             列 templates/ 下的选题模板
 *   list_styles()                列 styles/ 下的风格包
 *
 * 协议: MCP stdio，每行一条 JSON-RPC 2.0 消息；stdout 只写协议，日志只走 stderr。
 * 启动: node mcp/server.mjs        （客户端配置示例见 mcp/README.md）
 * 无第三方依赖（只用 Node 内置模块）；Node >= 18。
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const NODE = process.execPath;
const VERSION = "5.6.0";
const TMP = path.join(ROOT, "out", "_mcp");
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const fwd = (p) => path.resolve(p).replace(/\\/g, "/");
const log = (...a) => console.error("[mcp]", ...a);

const COMPS = {
  "16:9": "ExplainerVideo16x9",
  "9:16": "ExplainerVideo9x16",
  "1:1": "ExplainerVideo1x1",
};

/* ------------------------------------------------------------------ 工具实现 */

function runNode(scriptRel, args, timeoutMs = 60000) {
  const r = spawnSync(NODE, [path.join(ROOT, scriptRel), ...args], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
  });
  const out = `${r.stdout || ""}${r.stderr || ""}`.trim();
  return { code: r.status == null ? -1 : r.status, out, error: r.error };
}

function tailLines(s, n = 40) {
  return s.split(/\r?\n/).slice(-n).join("\n");
}

function toolCompileCheck(args = {}) {
  const raw = typeof args.script_md === "string" ? args.script_md : "";
  let markdown = typeof args.markdown === "string" ? args.markdown : "";
  let script = typeof args.script === "string" ? args.script : "";
  // script_md 二义：多行 / 很长 → 当全文；否则先当路径，文件不存在再当全文
  if (!markdown && !script && raw) {
    if (/[\r\n]/.test(raw) || raw.length > 240) markdown = raw;
    else if (fs.existsSync(path.resolve(ROOT, raw))) script = raw;
    else markdown = raw;
  }
  if (!markdown && !script) {
    return { isError: true, text: "需要 script_md（稿件路径，或直接给 md 全文）；也可显式用 script / markdown" };
  }
  fs.mkdirSync(TMP, { recursive: true });
  let mdPath;
  if (markdown) {
    const h = crypto.createHash("sha1").update(markdown).digest("hex").slice(0, 10);
    mdPath = path.join(TMP, `inline_${h}.md`);
    fs.writeFileSync(mdPath, markdown, "utf8");
  } else {
    mdPath = path.resolve(ROOT, script);
    if (!fs.existsSync(mdPath)) return { isError: true, text: `找不到稿件: ${script}` };
  }
  const outJson = path.join(TMP, `${path.basename(mdPath).replace(/\.md$/i, "")}.storyboard.json`);
  const r = runNode("scripts/compile.mjs", [fwd(mdPath), fwd(outJson), "--check"]);
  const ok = r.code === 0;
  const head = ok ? "✓ compile --check 通过" : "✗ compile --check 未通过";
  return { isError: !ok, text: `${head}（exit ${r.code}）\n${tailLines(r.out, 50)}` };
}

function toolRenderPlan(args = {}) {
  const aspect = String(args.aspect || "16:9").toLowerCase().replace(/x/g, ":");
  const comp = COMPS[aspect];
  if (!comp) return { isError: true, text: "aspect 只能是 16:9 | 9:16 | 1:1" };
  const boardPath = path.join(ROOT, "public", "storyboard.json");
  if (!fs.existsSync(boardPath)) {
    return { isError: true, text: "public/storyboard.json 不存在 —— 先跑编译（如 compile_check 或 node scripts/compile.mjs <稿件>）" };
  }
  let summary = "";
  try {
    const b = JSON.parse(fs.readFileSync(boardPath, "utf8"));
    const dur = Math.max(...b.scenes.map((s) => s.start + s.dur));
    const sty = b.style && b.style.id ? b.style.id : "default";
    summary = `storyboard: 《${(b.meta && b.meta.title) || "?"}》 · ${b.scenes.length} 场 · ${dur.toFixed(2)}s · 风格 ${sty} · fps ${b.meta && b.meta.fps}\n`;
  } catch {}
  fs.mkdirSync(TMP, { recursive: true });
  const draft = !!args.draft;
  const out = path.join(TMP, `plan_${aspect.replace(":", "x")}${draft ? "_draft" : ""}.mp4`);
  const a = ["--comp", comp, "--out", fwd(out), "--incremental", "--plan"];
  if (draft) a.push("--draft");
  const r = runNode("scripts/render.mjs", a);
  const ok = r.code === 0;
  return { isError: !ok, text: `${summary}${ok ? "✓ 渲染计划（未渲染）" : "✗ render --plan 失败"}（exit ${r.code}）\n${tailLines(r.out, 60)}` };
}

function toolListTemplates() {
  const dir = path.join(ROOT, "templates");
  if (!fs.existsSync(dir)) return { isError: false, text: "templates/ 不存在" };
  const rows = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
    if (!e.isDirectory()) continue;
    const d = path.join(dir, e.name);
    let data = {};
    let vars = {};
    try { data = JSON.parse(fs.readFileSync(path.join(d, "data.json"), "utf8")); } catch {}
    try { vars = JSON.parse(fs.readFileSync(path.join(d, "vars.json"), "utf8")); } catch {}
    const files = fs.readdirSync(d).sort().join(", ");
    rows.push(
      `- \`${e.name}\` ·《${data.title || "（无 data.json）"}》${data.subtitle ? " — " + data.subtitle : ""}\n` +
        `  vars: ${Object.keys(vars).length ? JSON.stringify(vars) : "（无 vars.json）"}\n` +
        `  files: ${files}`
    );
  }
  return { isError: false, text: `templates/（${rows.length} 个）\n${rows.join("\n")}` };
}

function toolListStyles() {
  const dir = path.join(ROOT, "styles");
  if (!fs.existsSync(dir)) return { isError: false, text: "styles/ 不存在" };
  const rows = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
    if (!e.isDirectory()) continue;
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(dir, e.name, "style.json"), "utf8")); } catch { continue; }
    const tr = d.transition || {};
    const hasStyle = fs.existsSync(path.join(dir, e.name, "STYLE.md"));
    const hasRef = fs.existsSync(path.join(dir, e.name, "reference.jpg"));
    const desc = String(d.description || "").replace(/\s+/g, " ");
    rows.push(
      `- \`${e.name}\` · ${d.name || e.name}${d.nameEn ? " / " + d.nameEn : ""} · 转场 ${tr.default ?? "cut"} ${Number(tr.dur ?? 0.55)}s · STYLE.md ${hasStyle ? "✓" : "✗"} · 参考帧 ${hasRef ? "✓" : "✗"}\n  ${desc.slice(0, 160)}${desc.length > 160 ? "…" : ""}`
    );
  }
  // default 排最前
  rows.sort((a, b) => {
    const ad = a.includes("`default`") ? 0 : 1;
    const bd = b.includes("`default`") ? 0 : 1;
    return ad - bd;
  });
  return { isError: false, text: `styles/（${rows.length} 个风格包）\n${rows.join("\n")}` };
}

const TOOL_IMPL = {
  compile_check: toolCompileCheck,
  render_plan: toolRenderPlan,
  list_templates: toolListTemplates,
  list_styles: toolListStyles,
};

const TOOLS = [
  {
    name: "compile_check",
    description:
      "把标注稿（DSL v2）编译成 storyboard 到 out/_mcp/ 并跑 compile --check 静态检查（缺素材 / on= 未命中或多义 / in·out·punch·sfx·cam 越界 / 图表 option）。返回编译摘要与错误。",
    inputSchema: {
      type: "object",
      properties: {
        script_md: { type: "string", description: "稿件路径（如 script/v3-showcase.md），或直接给整篇 Markdown 全文（含换行即按全文处理）" },
        script: { type: "string", description: "可选：显式给稿件路径（相对仓库根）" },
        markdown: { type: "string", description: "可选：显式给稿件全文" },
      },
    },
  },
  {
    name: "render_plan",
    description: "不渲染，只打印渲染计划：当前 public/storyboard.json 的场数 / 时长 / 风格，以及该画幅的帧段与分段缓存命中（读 render.mjs --incremental --plan）。",
    inputSchema: {
      type: "object",
      properties: {
        aspect: { type: "string", enum: ["16:9", "9:16", "1:1"], description: "画幅，默认 16:9" },
        draft: { type: "boolean", description: "草稿尺寸（scale 0.5）的计划，默认 false" },
      },
    },
  },
  {
    name: "list_templates",
    description: "列出 templates/ 下的选题模板：id / 数据标题（data.json）/ vars / 文件清单。",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_styles",
    description: "列出 styles/ 下的风格包：id / 名称 / 默认转场 / 是否有 STYLE.md（艺术简报）与 reference.jpg（参考静帧）/ 描述。",
    inputSchema: { type: "object", properties: {} },
  },
];

/* ------------------------------------------------------------------ JSON-RPC */

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}
const reply = (id, result) => send({ jsonrpc: "2.0", id, result });
const replyErr = (id, code, message) => send({ jsonrpc: "2.0", id, error: { code, message } });

function handle(msg) {
  const { id, method, params } = msg || {};
  const isNotification = id === undefined || id === null;
  switch (method) {
    case "initialize": {
      const pv = params && typeof params.protocolVersion === "string" && PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[PROTOCOLS.length - 1];
      reply(id, {
        protocolVersion: pv,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "explainer-video", version: VERSION },
        instructions:
          "explainer-video 的 MCP 薄封装：compile_check 静态检查标注稿（DSL v2），render_plan 看渲染计划，list_templates / list_styles 查模板与风格包。真正渲染请在本机跑 node scripts/film.mjs <script.md>。",
      });
      return;
    }
    case "notifications/initialized":
    case "notifications/cancelled":
      return; // 通知无响应
    case "ping":
      reply(id, {});
      return;
    case "tools/list":
      reply(id, { tools: TOOLS });
      return;
    case "tools/call": {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      const fn = TOOL_IMPL[name];
      if (!fn) {
        replyErr(id, -32602, `未知工具: ${name}`);
        return;
      }
      let r;
      try {
        r = fn(args);
      } catch (e) {
        r = { isError: true, text: `工具执行异常: ${(e && e.stack) || e}` };
      }
      reply(id, { content: [{ type: "text", text: r.text }], isError: !!r.isError });
      return;
    }
    case "resources/list":
      reply(id, { resources: [] });
      return;
    case "prompts/list":
      reply(id, { prompts: [] });
      return;
    default:
      if (!isNotification) replyErr(id, -32601, `未实现的方法: ${method}`);
  }
}

let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON 解析失败" } });
      continue;
    }
    try {
      handle(msg);
    } catch (e) {
      log("handle error", e);
      if (msg && msg.id != null) replyErr(msg.id, -32603, String((e && e.message) || e));
    }
  }
});
process.stdin.on("end", () => process.exit(0));
log(`explainer-video MCP server v${VERSION} 已启动（stdio / 每行一条 JSON-RPC 消息）`);
