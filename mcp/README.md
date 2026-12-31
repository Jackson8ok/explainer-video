# mcp/ · explainer-video 的 MCP 薄封装（v5.6）

让编码 Agent（Claude Code / Cursor / Codex 等）直接调本项目的**编译器和检查器**，而不是自己瞎写场景。

零第三方依赖（只用 Node 内置模块，Node ≥ 18），stdio 传输：**每行一条 JSON-RPC 2.0 消息**；stdout 只写协议，日志只走 stderr。
所有相对路径都相对**仓库根**解析（与客户端 cwd 无关）；临时产物落在 `out/_mcp/`（`out/` 不入库）。

## 工具（4 个）

| 工具 | 入参 | 做什么 |
|---|---|---|
| `compile_check` | `script_md`：稿件路径 **或** 整篇 Markdown 全文（也接受显式 `script` / `markdown`） | 把稿件编译到 `out/_mcp/<name>.storyboard.json` 并跑 `compile --check`：缺素材 / `on=` 未命中或多义 / `in·out·punch·sfx·cam` 越界 / 图表 option。失败 `isError: true` 并带错误行 |
| `render_plan` | `aspect?`（`16:9`\|`9:16`\|`1:1`，默认 16:9）、`draft?` | **不渲染**，只打印当前 `public/storyboard.json` 的场数 / 时长 / 风格 + 该画幅的帧段与分段缓存命中（`render.mjs --incremental --plan`） |
| `list_templates` | — | 列 `templates/*/`：id、`data.json` 的标题 / 副标、`vars.json`、文件清单 |
| `list_styles` | — | 列 `styles/*/`：id、名称、默认转场、是否有 `STYLE.md` / `reference.jpg`、描述 |

> 说明：渲染本身**不**走 MCP（长任务、要本机浏览器）。Agent 检查通过后，让用户（或在本机终端）跑
> `node scripts/film.mjs script/xxx.md --draft --poster --webp` 即可（见 [docs/CLI.md](../docs/CLI.md)）。
> `compile_check` 用 `public/audio/timings.json`（若存在）实测时间轴——内联 md 若场景 id 与现有时间戳同名会复用它。

`tools/list` 返回的 `inputSchema` 是完整接口定义；`tools/call` 返回标准 `{ content: [{ type: "text", text }], isError? }`。

## 启动与客户端配置

```bash
node mcp/server.mjs        # 手工启动（stdio；Ctrl+C 退出）
```

**Claude Code**

```bash
claude mcp add explainer-video -- node /ABS/PATH/explainer-video/mcp/server.mjs
```

或项目根放 `.mcp.json`（Cursor 的同款格式放 `.cursor/mcp.json`）：

```json
{
  "mcpServers": {
    "explainer-video": {
      "command": "node",
      "args": ["mcp/server.mjs"]
    }
  }
}
```

**Codex CLI**（`~/.codex/config.toml`）：

```toml
[mcp_servers.explainer-video]
command = "node"
args = ["/ABS/PATH/explainer-video/mcp/server.mjs"]
```

Windows 上 `command` 写 `node`、`args` 用绝对路径即可（`/` 或转义后的 `\` 都行）。

## 手工冒烟（不配客户端也能测）

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"cli","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_styles","arguments":{}}}' \
| node mcp/server.mjs
```

实现的协议面：`initialize`（protocolVersion 在 `2024-11-05` / `2025-03-26` / `2025-06-18` 里回显）、`notifications/initialized`、`ping`、`tools/list`、`tools/call`、`resources/list`（空）、`prompts/list`（空）；未知方法 `-32601`、未知工具 `-32602`、坏 JSON `-32700`。`serverInfo = { name: "explainer-video", version: "5.6.0" }`。
