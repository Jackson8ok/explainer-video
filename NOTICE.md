# NOTICE — 第三方组件与素材合规说明

本仓库自有代码以 [MIT](LICENSE) 许可发布。**但本仓库依赖 / 附带的部分组件与素材适用各自的条款，不能一概按 MIT 使用**，逐条列在下面。

## 1. 运行时依赖（npm）

| 组件 | 版本 | 许可 | 说明 |
|---|---|---|---|
| remotion / @remotion/cli / @remotion/transitions | 4.0.550 | **Remotion License**（非 MIT） | 见 §2，使用前务必了解 |
| echarts | ^6.1.0 | Apache-2.0 | 图表渲染 |
| react / react-dom | ^19.3.1 | MIT | |
| zod | ^4.6.7 | MIT | 分镜 schema 校验 |
| typescript / @types/*（dev） | ^5.9 / ^19.3 | Apache-2.0 / MIT | 仅开发期 |

## 2. Remotion License（重点）

Remotion 不是 MIT 开源。按其仓库 `LICENSE.md`（remotion-dev/remotion）：

- **免费**（可商用）：个人、员工 ≤ 3 人的营利公司、非营利组织、评估用途；
- **其他公司**（员工 > 3 的营利组织）需要购买 **Company License**（见 remotion.dev/license）；
- 不允许把 Remotion 本身（或其改名的衍生版本）再分发 / 转售 / 再许可。

本仓库只**调用** Remotion 作为渲染引擎，不改其源码，也不分发其代码（`node_modules/` 不入库）。
**用本仓库渲染成片时，Remotion 部分按 Remotion License 执行**；若你的组织不在免费范围内，请先取得 Company License。

## 3. 可选外部工具 / Python 包（不随仓库分发）

| 组件 | 版本（实测） | 许可 | 用途 |
|---|---|---|---|
| edge-tts | 7.4.x | LGPL-3.0-only AND MIT | 神经语音配音（走微软在线朗读通道），**演示用途**，见 §4 |
| ffmpeg | 外部可执行文件 | 以你的构建为准（多为 LGPL/GPL） | 解码 / 拼接 / 响度归一 / 素材体检 |
| numpy | 2.4.x | BSD-3-Clause | `style_learn.py` 统计、`make_sample.py` 合成 BGM |
| opencv-python | 5.1.x | Apache-2.0 | `style_learn.py` 抽帧 / 分析 |
| Pillow (PIL) | 12.x | MIT-CMU | `make_hara_table.py` 画表格图 |

## 4. 样例素材（`public/`）—— 逐条登记见 `public/ASSETS.md`

- ⚠️ **AI 生成占位图**（`public/images/` 12 张中的 AI 场景图、`public/host/` 主持人占位插画）与 **edge-tts 合成旁白**：仅作演示，公开成片前请替换为自有素材（见 `public/ASSETS.md` 的「状态」列）。
- ✅ 自制 / 程序生成：`hara-table.jpg`、`broll-road.mp4`（由自制图派生）、`bgm.wav`、`sfx/*.wav`（合成 3 件）。
- ✅ **CC0 1.0** 实录音效库：`public/audio/sfx/lib/*.ogg` 18 件（v5.4 引入 12 件 + v5.6 补 foley 6 件），来源 `Barty-Bart/motion-graphics`（原素材 Freesound / Kenney），逐件 URL / 时长 / 校验见 `public/ASSETS.md` §1.1。
- 字体不随仓库打包：各风格包只写 font-family 回退列表（Noto Sans SC / Source Han Sans SC / Microsoft YaHei / PingFang SC；手绘楷体 KaiTi / STKaiti / Kaiti SC），实际渲染用本机系统字体。Linux / macOS 建议自行安装 Noto Sans SC（OFL）。

## 5. 免责

样例脚本里的数据均为示例（标题已注明），不代表真实统计口径；观众看到的「来源」标注仅为展示组件能力。
