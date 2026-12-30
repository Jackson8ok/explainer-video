# 栏目模板（templates/）

> 模板机制 = 编译器的 **vars / data 占位符 + `%% each` 循环 + 数据驱动图表**（语法详见 [DSL.md](DSL.md)「模板」一节）。
> 目的：**同一个栏目结构，换一张 `data.json` 出一期新片**。本页讲两套现成模板怎么用、怎么自己做一个。

## 两套自带模板

| 模板 | 栏目形态 | 结构 | 实渲示例 |
|---|---|---|---|
| `templates/data-lesson/`（v5.1） | **数据课**：图片铺底 + 印章条目 + 一张图 | open → `%% each item in data.items` 展开 `point1…pointN` → chart | 03 期《ASIL 的四个等级》42.86s（`script/tpl-demo/`） |
| `templates/compare-lesson/`（v5.4） | **对比课**：A vs B 怎么选，纯卡片 + 图表，不依赖配图 | open → `side1…sideN`（`%% each`）→ vs → chart → key → verdict → endcard | 01 期《磷酸铁锂 vs 三元锂》49.41s（`script/cmp-demo/`） |

每个模板目录都是同一套「三件套 + 包装 + 说明」：
`script.template.md`（口播稿模板）· `data.json` + `data.schema.json`（数据与 schema）· `assets-checklist.md`（素材/授权清单）· `vars.json`（栏目包装）· `README.md`（该模板的详细说明，**先读它**）。

## 换一期新片（通用 5 步）

```bash
# 1. 拷模板到自己的栏目目录
cp -r templates/compare-lesson script/<栏目>

# 2. 改 data.json（内容）与 vars.json（column / episode / tag / style / short）

# 3. 静态自检：0 错 0 警再往下走
node scripts/compile.mjs script/<栏目>/script.template.md out/_tpl/storyboard.json --check

# 4. 配音（edge 神经音色；离线兜底 make_sample.py）→ 再 compile 按实测时间回填 on= 并校时
python scripts/tts.py --engine edge --voice zh-CN-XiaoxiaoNeural --rate +4% --polish
node scripts/compile.mjs script/<栏目>/script.template.md public/storyboard.json --check

# 5. 草稿审片 → 满意后去掉 --draft 出正片（三画幅换 --comp 即可）
node scripts/render.mjs --comp ExplainerVideo16x9 --out out/<期>_16x9.mp4 --draft --no-loudnorm
```

> ⚠️ `compile` 写 `public/storyboard.json`、TTS 写 `public/audio/*` 会覆盖仓库当前样例（v3-showcase）——
> 本地试验前先备份，跑完把样例还原再 `npm run compile`。

细节与坑：

- `vars.json` 一行管多个开关：`column`（栏目名）/ `episode`（期号，自动显示「第 01 期」）/ `tag` / `style`（风格包 id）/ `short`（短版目标秒数，`--variants` 时生效）。
- `compare-lesson` 的 `chart` 用 `option={{data.chart}}` → `data.json` 里 chart 的 grid/legend 位置要留够（`grid.bottom ≥ 96` 给图例独占底行，模板注释有提醒）；**颜色不要写死**，让 `ChartECharts.themeOption()` 按风格包 token 兜底，换浅色包才不翻车。
- `compare-lesson` 模板 12 个音位 + `series.endSfx` 指向 CC0 音效库（`audio/sfx/lib/*.ogg`）：`at=` 常量是按 `in=` / `drawFrames` 换算出来的——**改了 `in=` / `drawFrames` 要同步改 `at=`**（换算规则写在模板头部注释）。
- `data-lesson` 的动效音效目前指向合成三件 `audio/sfx/*.wav`；换 CC0 实录音改 `file=` 为 `lib/` 对应文件，并注意 `lib/hit.ogg` 源 RMS 高约 10 dB、`volume` 要跟着降（对照表见 `public/ASSETS.md` §1.1）。
- 换风格包：只改 `vars.json` 的 `style`（或 front matter `style:`）；换画幅：渲染时换 `--comp`，稿子不用动。
- 详版说明与实渲记录：`templates/data-lesson/README.md`、`templates/compare-lesson/README.md`、[VERIFICATION.md](VERIFICATION.md)。

## 做一个自己的模板

1. 选一个你反复做的栏目结构（固定场景顺序 + 固定视觉），把「每期会变的东西」（标题、条目、要点、图表数据、期号）全部抽进 `data.json` / `vars.json`。
2. 模板稿里用 `{{data.xxx}}` / `{{vars字段}}` 占位、`%% each item in data.xxx` 展开可变场次；`//` 注释写在第一个 `# ` 场景行之前。
3. 配 `data.schema.json`（draft-07）说明字段；配 `assets-checklist.md` 列出换数据时要过的素材/授权检查；写 `README.md`（怎么换、坑在哪）。
4. 用示例数据自检：`node scripts/compile.mjs templates/<你的模板>/script.template.md out/_tpl/storyboard.json --check` 必须 0 错 0 警；
   再至少走一遍「配音 → 草稿实渲 → 拼图目检」。
