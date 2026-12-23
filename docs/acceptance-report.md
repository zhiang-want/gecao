# 《小羊吃草》（今日不宜上班 · 日报头版 · P0 / P0.1）验收报告

- 验收日期：2026-12-23
- 验收环境：macOS，Node v22.22.1，Vite 6，TypeScript 5，无头 Chrome `--headless=new`（CDP，390×844 @2x 移动视口，DPR 2）
- 交付形态：纯静态 H5（`03/dist/`：`index.html` 2.60 KB / gzip 1.10 KB，CSS 17.14 KB / gzip 3.86 KB，JS 127.80 KB / gzip 40.11 KB）
- 版本：`03/package.json` `0.7.0`
- 变更范围：
  1. **「日报头版」平面编辑风换皮**：内部 id / 数值 / 单测结构不动，把整套视觉语言从「明亮搞笑打工人」升级为报纸头版平面编辑风——米白纸底 + 纯墨黑 + 单一工牌红、宋体刊头 + 粗黑正文、直角细线与网格留白；Canvas 画面（草地/羊/怪/Boss/道具/技能特效/粒子）统一为扁平黑白红矢量，去掉金/蓝/紫彩虹色、圆角卡片与偏移硬阴影；
  2. **HUD 构筑条**：改为左下角索引列表样式（直角细线 + 类型左色条），纯展示、不交互、不改数值；
  3. **发疯按钮改为方形红色印章**：白底黑字 + 底部红色进度条，激活时黑底白字 + 红色虚线外框旋转（文字保持正向）；
  4. `01/`、`02/` 未改动
- 验收口径：换皮后 0 console issue；P0 原有能力（二选一、质变、甩锅/画饼/爆、精英工单、Boss 二阶段、发疯、心理防线、结算不抖）全部回归；构筑条在开局/中期/结算/选卡各态显隐正确且不遮按钮；26 张截图逐张复核，画面无金/蓝/紫残留

## 1. 构建与自动化检查

| 检查项 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck` | 通过，0 error |
| 单元测试 | `npm test` | 9 个测试文件 / **72 个用例**全部通过 |
| 生产构建 | `npm run build` | 通过，`index.html` 2.74 KB（gzip 1.15 KB），CSS 17.72 KB（gzip 4.11 KB），JS 129.17 KB（gzip 40.66 KB） |
| 浏览器控制台 | 最终轮无头 Chrome 完整流程（`/tmp/gecao-qa6.mjs`，日志 `/tmp/gecao6-qa.log`） | **0 console error / 0 exception / 0 warning**（`console issues: []`） |
| 被动数值探针 | `/tmp/gecao-wide-probe.mjs`（同构筑开/关被动对比，v0.5 实测，本轮数值逻辑未动） | 大喇叭/快捷键/打鸡血读数见第 6 节 |

单测分布（`03/tests`）：

| 文件 | 用例 | 本轮变化与覆盖 |
| --- | --- | --- |
| `field.test.ts` | 5 | 沿用（桌面格子与清理圆） |
| `rules.test.ts` | 9 | 沿用（死区、扇形、`segDist`、刷新曲线等） |
| `build.test.ts` | 7 | 沿用逻辑；文案换为打工人名（回旋美工刀/碎纸机/回旋订书机/甩锅巨浪/画大饼/打鸡血/快捷键/大喇叭/外卖引力）；断言大喇叭 ×1.25 / ×1.75 作用于刃长、锅浪半宽/射程、饼滩半径、订书机射程与判定半径；`rollOffer` 二选一（1 核心 + 1 被动、美工刀 3 级固定两张质变、单类拿满抽 2 张、只剩 1 张、全满为空） |
| `items.test.ts` | 9 | 沿用逻辑；道具名换为奶茶/浓缩咖啡/外卖红包/小电驴/离职信 |
| `boss.test.ts` | 6 | 沿用逻辑；**二阶段 toast 断言改为「暴走」**；称号效果 `bossDmgMul` / `bossHpMul` |
| `titles.test.ts` | 9 | 沿用逻辑；**默认称号名断言改为「刚入职」**；11 个称号的打工人名/描述/效果 |
| `game.test.ts` | 8 | 沿用（开局 2 把美工刀、受伤无敌与清零抖动、结算不抖、自然升级 2 张=1 核心+1 被动、美工刀 3 级只给两张质变、连续升级与重开清零） |
| `evolution.test.ts` | 6 | 沿用 |
| `p0.test.ts` | 13 | 沿用（P0 构筑与 Boss 二阶段回归） |

## 2. 浏览器实测方法与口径

- 工具：`/tmp/gecao-qa6.mjs`（界面/流程/截图，输出 `/tmp/gecao6/`，日志 `/tmp/gecao6-qa.log`）、`/tmp/gecao-qa6-sim.mjs`（离线难度模拟，日志 `/tmp/gecao6-sim.log`）、`/tmp/gecao-wide-probe.mjs`（被动数值探针），均为 CDP 驱动无头 Chrome，390×844 DPR 2 mobile。
- 起点：`localStorage.clear()` 后刷新；`?qa=1` 下使用 `window.__lawn`。本轮 QA 脚本新增：① **构筑条读取**——`early` 读 `#build-bar` 的 class/显隐/chips，中期用 `grant` 凑 7 项后读 chips 与 `getBoundingClientRect` 并截 `17b-build-bar.png`，`over` 读 `buildCls`；② 结算与截图均读实 DOM，不写死文案。
- **二选一的实测路径**：① 自然走到首次升级 → 读取 DOM 的 `.route` 卡片（应为 2 张、1 核心 + 1 被动）；② `grant(['scissor','scissor'])` 后触发一次自然升级 → 读取 DOM（应为 2 张 `route evo cap` 质变卡）并点击选择；③ 自然离线局中每级按策略从 2 张候选里点击选择。
- **自然局**：`__qa.runOffline(order, maxSec, useAwaken)` 同步循环（只扫桌面走位、按顺序点候选卡、发疯满即触发），不改血/不改伤害/不提前刷怪；若 200 秒仍未阵亡，记录 `forced-finish` 并以真实 `hurt` 推进到结算页（`hitsNote` 字段区分），不改数值。
- **定向布景**：只用于确定性验证/截图（加卡、放测试怪、设精英/Boss 计时、暂关 `hurt`、逐帧 `__qa.step`），规则由单测与自然模拟独立覆盖。

## 3. 日报头版编辑风换皮实测（自然界面 + 定向）

| 场景 | 实测 |
| --- | --- |
| 开始页 | overlay `ready`；文案「小羊吃草 / 今日不宜上班 / 头上顶着 刚入职 / 没有效果，先戴着。 / 按住拖。小羊往哪走，身边的回旋美工刀就往哪转。 / 别蹭到怪。撞一下掉一颗心，桌上的奶茶能补。 / 升级二选一：1 张核心 + 1 张被动；美工刀升满出两张质变。 / 攒满发疯点右下角「发疯」；甲方总监和 Boss 掉工单。 / 开始 / 称号 1/11 / 键盘：WASD / 方向键 · Q 发疯」；`#hud`（`hud hidden`）与 `#awaken-btn`（`awaken hidden`）隐藏；`docW=390, docH=844` 无横向溢出 → `ready-mobile.png`（米白纸底、黑角圆框眼镜 + 红色领带工牌打工羊、工牌红副题「今日不宜上班」、报纸头版面板） |
| 称号册（空） | 11 条：1 戴着（刚入职）、10 未解锁；首条「摸鱼学徒 / 没拿到 / 二百平桌面清完，刚摸到鱼。 / 效果：捡到的摸鱼币，经验多两成。 / 累计吃掉 200 ㎡ · 0/200 ㎡」；列表可滚动（`scrollH=1198 > clientH=678`）→ `titles-empty-mobile.png` |
| 开局 + 构筑条（早期） | 点击开始向右走 0.65s：`state=playing, t=0.72, area=6, hp=3/3, scissorCount=2, scissorSpin=4, mowR=44, titleId=lamb`；发疯按钮 76×64 位于 `(300,760)`，文字「发疯 / 0%」；构筑条 `cls=build-bar, hidden=false, chips=[{id:'scissor', text:'美工刀 Lv1'}]` → `start-mobile.png`（米白格子 + 黑线稿草 + 沙雕表情脸、浅灰割痕、黑角眼镜工牌打工羊、美工刀、左下「美工刀 Lv1」、右下方形印章「发疯 0%」） |
| 道具追踪 | 放 4 件道具：屏内「奶茶」带红色光柱与名牌；屏外右侧「咖啡 7m」、左侧「红包 7m」、右下「电驴 6m」（自动上移避开发疯按钮）→ `items-trackers-mobile.png` |
| 首次升级（二选一） | `state=levelup, t=3.3, overlay=levelup`，标题「升一级，二选一」，`.lv-tag`=「Lv.2」；2 张卡：`poison`「画大饼」（`route skill`，`新`，墨色图标）+ `wide`「大喇叭」（`route passive`，`新`，墨色图标）；`routesScrollH=194 = clientH=194`（无需滚动）→ `levelup-cards-mobile.png`；截图确认选卡时构筑条与发疯按钮均隐藏 |
| 美工刀 3 级质变 | `grant` 后触发升级：2 张 `route evo cap` 金卡「碎纸机」「回旋订书机」（`质变`）→ `levelup-evo-mobile.png` |
| 碎纸机 | 选 `evo_spindle`：`scissorCount=6, scissorSpin=7.6`；4 只轨内怪（需求怪×2、催命鸟、刺猬）30 帧后全部 `hp 99→93` → `evo-spindle-mobile.png` |
| 回旋订书机 | `grant(['scissor','scissor','evo_boomerang'])`：`scissorCount=4`；首帧甩出订书机（`phase='out', traveled=108, dist=126`），命中最近催命鸟 `hp 99→95`，回程结束 `boomerangs=0` → `evo-boomerang-mobile.png`（红座纸臂 + 小眼睛订书机、墨环红速度线拖尾） |
| 甩锅巨浪 Lv4 锅从天降 | `waveCount=5, maxWaves=5`；右缘测试怪 `hp 200→194→188→176→170→164→158`（本体 + 出屏摔伤），`sawEdgeOut=true, sawCrashRing=true`，被夹回屏边 `right+28` → `skill-inkwave-mobile.png`（黑浪芯 + 灰白高光 + 红浪尖） |
| 画大饼 Lv4 饼碎了 | 24 帧内落地 3 滩饼（`poolR=66, flasks=0`），滩边怪层数 `[1,2,1,1,0]` → `skill-poison-pools-mobile.png`（焦痕大饼滩 + 墨色层标）；把相距 58px 的 A 设 4 层、B 设 0 层，18 帧内触发饼爆环（`r0=10, r1=74, color='#e4e7dc'`）：A 清零（`hp 296→289`），B 被炸（`hp 292→283`）并传染到 4 层 → `skill-poison-burst-mobile.png` |
| 甲方总监 | `elite={name:'甲方总监', hp:12, maxHp:12}`，蓄力 `mode=windup`，toast「甲方总监来了」→ `elite-director-windup-mobile.png`（纸白身 + 胸前红章「章」、头顶名字血条、红色冲刺预警带、toast） |
| 击杀 → 工单 | 1 帧击杀：`state=levelup, overlay=levelup`，标题「接个工单，挑一张」，`.lv-tag`=「工单」，2 张卡（`poison` + `magnet`），toast「工单：甲方总监倒了，挑一个」，`eliteKills=1, eliteAlive=false`，`routesScrollH=178` → `workorder-levelup-mobile.png`；选画大饼后 `playing, build.poison=1` |
| KPI 大魔王一阶段 | `kind=moleking, name='KPI 大魔王', hp=64/64, phase=1, barName='KPI 大魔王', fill=100%, enraged=false`，toast「KPI 大魔王来了」→ `boss-kpi-p1-windup-mobile.png`（红触手 + 纸白身 + 红色 ¥ 金币大魔王、红色冲撞预警带、血条「要命」标） |
| KPI 大魔王暴走 | 压血到 33 并贴近美工刀：1 帧命中进二阶段（`phase=2`）；49 帧后生成 3 个 DDL 圈：`slams=3, slamRadius=46`，`barName='KPI 大魔王 · 暴走'`，`fill=37.5%`，toast「KPI 大魔王暴走了」→ `boss-kpi-p2-mobile.png`（红底血条 + 3 圈 + 「DDL！」「暴走」飘字） |
| DDL 爆炸 | 再推 47 帧：`slams 3→0`（`sawBoom=true`），3 个爆炸环 + 3 块饼色渍 → `boss-kpi-p2-slam-mobile.png` |
| 发疯 | 满槽 `awaken=100`：按钮 `awaken ready`「发疯 / 点我」→ `awaken-ready-mobile.png`；派发 `KeyQ`：`awakenActive=2.8s, awaken=0, scissorCount 2→4, scissorSpin 4→6.8`，按钮 `awaken active`「发疯中 / 2.8s」（黑底白字 + 旋转红色虚线外框，**文字正向**），生成冲击环 → `awaken-active-mobile.png`；推进 169 帧后回 0、只数回 2、按钮「发疯 0%」；再设 100 后点击按钮：`active 3.0s` |
| 心理防线 / 连卷 | 3 心 + 2 盾 + 「连卷 ×6」（`comboText='连卷 ×6'`, `heartCount=3, shieldCount=2`）→ `hud-shields-combo-mobile.png`（截图可见右上「连卷 ×6」、两枚黑框盾标、小羊身上 6 杀爆点） |
| 结算（自然首局） | `新纪录 小杨 · 刚入职 / 这一局清了 / 1201 / ㎡ / 活了 3:19，卷飞 1203 只，升到 Lv.23 / 掀翻 Boss 6 只 / 劝退甲方 6 只 / 这局拿到 摸鱼学徒、卷王、改稿克星、静音模式、敢掀桌、职场老油条、赖着不走、顺手牵羊、膨胀 / 再来 / 称号 10/11`；`toastClass='toast hidden'`，`awakenCls='awaken hidden'`（`display:none`），**`buildCls='build-bar hidden'`** → `over-mobile.png` |
| 后续自然局 | `boomerang` 161.5s（898㎡、855 只、Lv.17、4 Boss、5 甲方）；`poison` 22.1s（126㎡）；`spindle` 144.5s（778㎡、702 只、Lv.16、4 Boss、4 甲方）→ 结算「小杨 · 刚入职 / 这一局清了 / 778 / ㎡ / 活了 2:24，卷飞 702 只，升到 Lv.16 / 掀翻 Boss 4 只 / 劝退甲方 4 只 / 最多的一次 1201 ㎡ / 再来 / 称号 10/11」→ `over-second-run-mobile.png` |
| 称号穿戴 | 称号册 10/11（仅「情绪稳定」未解锁）；换「敢掀桌」→ 行变「敢掀桌 / 戴着 / 第一次把大魔王掀翻。 / 效果：所有攻击打在 Boss 身上伤害高三成。」→ `titles-equipped-mobile.png`；返回结算变「小杨 · 敢掀桌」→ `over-equipped-mobile.png`；再来一局 `titleId=boss_challenger, scissorCount=2`，头顶称号帽 → `hat-in-game-mobile.png` |
| 视觉复核 | 逐张查看 26 张截图：米白纸底 + 黑线稿草 + 沙雕表情脸、黑角眼镜工牌打工羊、美工刀红推钮、订书机、黑浪红尖锅浪、焦痕大饼滩、纸白身红章甲方总监、纸白身红触手红 ¥ 金币 KPI 大魔王、胸口闹钟周一综合症、红色发疯印章与正向「发疯中 2.8s」、报纸头版 UI、构筑条 1 项/7 项均正常；无文字溢出/遮挡/旧主题残留、无金/蓝/紫残留；构筑条不遮右下按钮 |

## 4. HUD 构筑条专项验证（索引列表样式）

| 项 | 实测 |
| --- | --- |
| 早期（仅开局） | `#build-bar`：`cls=build-bar, hidden=false, chips=[{id:'scissor', text:'美工刀 Lv1'}]` → `start-mobile.png` |
| 中期（成型 7 项） | `grant` 凑出 `evo_spindle + wave2 + poison1 + whetstone1 + quickhand1 + wide1 + magnet1` 后：chips 依次为 `碎纸机 质变`（`build-chip evo`）、`甩锅 Lv2`（`skill`）、`画饼 Lv1`（`skill`）、`鸡血 Lv1`（`passive`）、`快键 Lv1`（`passive`）、`喇叭 Lv1`（`passive`）、`引力 Lv1`（`passive`）；rect `{x:10, y:746, w:278, h:80}`，右下发疯按钮 rect `{x:306, y:754, w:70, h:70}` → 不重叠 → `build-bar-mobile.png` |
| 显隐 | 仅 `state==='playing'` 显示：开始页 `hud hidden` 时隐藏；升级/工单/称号册/结算截图（`levelup-cards`、`levelup-evo`、`workorder-levelup`、`titles-*`、`over*`）中均无构筑条；结算断言 `buildCls='build-bar hidden'`；再开一局从「美工刀 Lv1」重新开始（`startGame` 清 `lastBuildKey`） |
| 样式 | 墨色 2px 描边 + 硬阴影 + 圆角 4px；核心 `#ffe6df` / 技能 `#e4f1ff` / 被动 `#efe8ff` / 质变 `#ffd166`（`b` 红字 `#b53a28`）；16×16 内联 SVG 图标；`pointer-events:none` 只读；`max-width: calc(100% - 112px)` 自动换行 |
| 刷新策略 | `lastBuildKey` 缓存整条 HTML，只有构筑变化才重写 DOM；`startGame` 重置 `lastAwakenKey=''` 与 `lastBuildKey=''` |

## 5. 换皮范围与内部 id 对照

| 类别 | 内部 id / 旧名 | 打工人名称 |
| --- | --- | --- |
| 核心/质变 | `scissor` / `evo_spindle` / `evo_boomerang` | 回旋美工刀 / 碎纸机 / 回旋订书机 |
| 技能 | `wave` / `poison` | 甩锅巨浪（Lv4 质变·锅从天降）/ 画大饼（Lv4 质变·饼碎了） |
| 被动 | `whetstone` / `quickhand` / `wide` / `magnet` | 打鸡血 / 快捷键 / 大喇叭 / 外卖引力 |
|  elites / Boss | `ELITE` / `BOSS.moleking` / `BOSS.crowking` | 甲方总监 / KPI 大魔王（二阶段「暴走」、DDL 砸地）/ 周一综合症 |
| 道具 | `apple` / `whirl` / `clover` / `pinwheel` / `woolbomb` | 奶茶 / 浓缩咖啡 / 外卖红包 / 小电驴 / 离职信 |
| 称号 | `lamb` / `grass_newbie` / `grass_king` / `mole_bane` / `crow_scare` / `boss_challenger` / `boss_tyrant` / `stubborn` / `flawless` / `gourmet` / `binge` | 刚入职 / 摸鱼学徒 / 卷王 / 改稿克星 / 静音模式 / 敢掀桌 / 职场老油条 / 赖着不走 / 情绪稳定 / 顺手牵羊 / 膨胀 |
| 资源与提示 | 腐屑 / 崩坏 / 连噬 / 理智盾 / 祭匣 / 狂乱 / 陨星 / 血肉果 / 仪式铃 / 星之叶 / 黑风车 / 畸变卵 | 摸鱼币 / 发疯 / 连卷 / 心理防线 / 工单 / 暴走 / DDL / 奶茶 / 浓缩咖啡 / 外卖红包 / 小电驴 / 离职信 |
| 普通怪 | 鼹鼠（盲鼠）/ 乌鸦（眼鸦）/ 刺猬 / 蝗虫 | 需求怪 / 催命鸟 / 刺猬（墨刺红尖）/ 蝗虫（纸翅黑身） |

- **画面**：`render.ts` 色板改为米白 `#f7f4ec`、墨黑 `#141414`、纸白 `#ffffff`、工牌红 `#e11d2e`（深 `#b3121f`），其余收敛到中性灰阶；桌面底 `#f7f4ec`；割痕中性浅灰 + 墨点；`drawSheep` 黑角 + 圆框眼镜 + 红挂绳红抬头工牌 + 红色领带；`drawStapler` 订书机；`drawMole/Crow/Hedgehog/Locust` 重着色（催命鸟胸前未读「!」红点）；`drawMoleKing` 纸白身 + 红触手 + 红色 ¥ 金币 + 暴走红环；`drawCrowKing` 胸口大闹钟；`drawPoisonPools` 焦痕大饼；`drawFrameMarks` 去暗角与暖色压边，四角细裁切线。
- **贴图**：`sprites.ts` 米白格子 + 黑线稿草（黑为主、少量灰、红色点缀），约 26% 格子画沙雕表情小脸（黑框纸白脸 + 黑点眼 + 笑弧/横线嘴），花格改涂鸦小花。
- **UI**：`index.html` 标题/description/黑白红羊 favicon/`#build-bar`/默认 Boss 名「KPI 大魔王」/发疯按钮；`main.ts` 新 MASCOT（黑角眼镜工牌羊 SVG）、9 个几何线框 CARD_ICONS 重画、`BUILD_LABELS`、开始页编号规则、升级/工单/结算/HUD/发疯按钮文案；`style.css` 编辑风 `:root`（纸白/墨黑/工牌红）、直角细线面板、`.build-bar/.build-chip` 索引样式、发疯印章 `::after` 红色虚线外框。
- **不变项**：内部 id、字段、数值、事件名、存档 key（`gecao_best_v1`、`gecao_profile_v1`）、单测结构；音效未换（仍为原合成音色）。

## 6. P0 / P0.1 回归（定向）

| 场景 | 实测 |
| --- | --- |
| 升级二选一（A 方案） | 首次升级 2 张卡（画大饼 + 大喇叭），`routesScrollH=194=clientH`；质变阶段 2 张卡（碎纸机 + 回旋订书机）；`rollOffer` 24 个种子全部 1 核心 + 1 被动、不重复、均可用；骨锯（美工刀）3 级 6 个种子全部返回两张质变；被动拿满只抽 2 张核心；核心拿满只抽 2 张被动；只剩引力返回 `['magnet']`；全满 `[]` |
| 大喇叭 / 打鸡血 / 快捷键探针（v0.5 实测，本轮数值未动） | 无被动 → 大喇叭 3 级（×1.75）：美工刀刃长 34→**59.5**；回旋订书机射程/判定 250/22→**437.5/38.5**；甩锅半宽/射程 46/320→**80.5/440**；饼滩半径 52→**91**；打鸡血 3 + 快捷键 3：订书机单发伤害 4→**5.2**，甩锅/画饼冷却 2.0s→**1.56s**（`throwEvery` 不受影响） |
| 保护环 / 心理防线 | 3 心 + 2 盾；连续 `hurt(null)` 碎盾（138px 环、0.7s 无敌）→ 掉血（1.2s 无敌、74px 保护环推怪 48px 并僵直 0.6s）→ 致死结算；`game.test.ts`、`p0.test.ts` 覆盖 |
| 破盾 / 发疯 / 连卷 | 见第 3 节；`awaken` 触发后 `scissorCount 2→4, scissorSpin 4→6.8`，结束后归零；`连卷 ×6`、2 层盾显示正常 |

## 7. 结算后画面不抖与输入

| 项 | 实测 |
| --- | --- |
| 结算静止 | 自然首局结算后间隔 350ms 读两次 canvas：`shake=0, flash=0, punch=0, hurtFlash=0, state=over, time=199.62`；`framesIdentical=true`，`lenA=lenB=2686342` |
| 触摸摇杆 | `pointerdown(195,500) → pointermove(265,500)` 拖 0.48s：`dx=+77.5, dy=0` |
| 键盘移动 | 按住 `ArrowDown` 0.42s：`dx=0, dy=+67.2` |
| 键盘 Q（实时） | 实时游玩设 `awaken=100` → 按钮 `awaken ready`「发疯 / 点我」；按 `Q` 后 `qActive=2.87s`、按钮 `awaken active`「发疯中 / 2.9s」（rect 70×70@`(306,754)`）；3.2 秒后 `awakenActive=0`，按钮回 `awaken`「发疯 0%」 |
| 控制台 | `console issues: []` |

## 8. 难度实测

### 8.1 离线自然机器人（`/tmp/gecao-qa6-sim.mjs`，日志 `/tmp/gecao6-sim.log`；二选一 + 大喇叭加强后数据，本轮换皮未改数值逻辑，沿用）

| 策略 | 存活秒（4 局） | 面积㎡ | Boss / 精英击杀（典型） | 备注 |
| --- | --- | --- | --- | --- |
| `spindle`（碎纸机优先） | 81.8 / 44.3 / 33.6 / 22.3 | 437 / 243 / 184 / 127 | 2/2、1/1、0/1、0/0 | 4 局里 3 局因核心/被动分配与随机二选一，早于旧版 |
| `boomerang`（订书机优先） | 33.7 / 235.7 / **239.6 存活** ×2 | 185 / 1296 / 1297 / 1390 | 两种极端：0/1 或 7/8 | 成型后最强，方差最大 |
| `wave`（甩锅优先） | 57.2 / 22.0 / 14.7 / 22.4 | 343 / 126 / 83 / 128 | 最好 1/1 | 仍偏弱 |
| `poison`（画饼优先） | **239.6 存活** / 22.2 / 202.9 / 24.7 | 1476 / 127 / 1089 / 140 | 7/8 或 0/0 | 两极分化 |
| `first`（总选第一张） | 105.9 / 87.9 / 208.6 / 35.6 | 582 / 576 / 1207 / 194 | 2~6 Boss | 相对稳的一档 |
| 站桩不动 `idle`（3 局） | 16.8 / 24.1 / 16.7 | 2 | 0 | 击杀 14~27，Lv.1，不能挂机 |
| 单局不放发疯对照 | `spindle` 154.1 / `boomerang` 36.4 / `wave` 207.7 / `poison` 110.5 / `first` 86.9 | — | — | 每项仅 1 局，方差大 |

### 8.2 本轮界面 QA 的自然局（`/tmp/gecao-qa6.mjs`，无作弊）

| 局 | 策略 | 结果 | 面积㎡ | 击杀 | 等级 | Boss | 精英 | 发疯 | 构筑 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| #1 | `spindle` | 达到 199.6s 上限，`forced-finish` 真实 `hurt` 收尾 | 1201 | 1203 | 23 | 6 | 6 | 13 | 全构筑成型（碎纸机 + 甩锅 4 + 画饼 4 + 四被动满） |
| #2 | `boomerang` | 161.5s 阵亡（自然） | 898 | 855 | 17 | 4 | 5 | 9 | 全构筑成型（回旋订书机 + 全满） |
| #3 | `poison` | 22.1s 阵亡 | 126 | 20 | 4 | 0 | 0 | 0 | 美工刀 2 + 甩锅 2 |
| #4 | `spindle` | 144.5s 阵亡 | 778 | 702 | 16 | 4 | 4 | 8 | 全构筑成型（碎纸机 + 全满，命中 4 次） |

- 最终档案 10/11 称号、最好成绩 1201㎡；`over-second-run-mobile.png` 为 #4 结算（「最多的一次 1201 ㎡」「称号 10/11」）。
- 结论：二选一让每级选择更干净、核心/被动搭配更明确，大喇叭加强后范围构筑手感明显；但前期三座压力峰（20s 甲方总监、30s 首 Boss、42s 2 阶进化）下，二选一放慢了凑齐防御/被动的速度，方差比 P0 更大（22s~240s）。P1 需要优先调平衡（例如延后首只精英/Boss、提高经验、或给未成型玩家保底被动）。

## 9. 本轮发现并修复的问题

| 问题 | 处理 |
| --- | --- |
| 发疯激活时 `.awaken.active` 对整个按钮做 `rotate(360deg)` 动画，导致「发疯中 2.8s」文字跟着倒转 / 侧躺 | `style.css` 改为按钮本体只做轻微缩放 `awaken-throb`，旋转动画移到 `.awaken.active::after` 的金色虚线外环（`inset:-9px`、`pointer-events:none`）；重跑 QA 复核 `awaken-active-mobile.png` 文字正向、外环旋转 |
| 换皮后旧主题名称残留（道具提示中「血肉果」等） | 逐个提取 `game.ts` / `items.ts` / `titles.ts` / `build.ts` / `main.ts` / `index.html` 中文字符串核对，替换为奶茶/摸鱼币等；QA `ready`/`over`/`titles` 全文断言无旧词 |
| 构筑条在选卡/结算/开局切换时可能残留上一局状态 | `updateHud` 按 `game.state === 'playing'` 控制显隐，`startGame` 清 `lastAwakenKey` 与 `lastBuildKey`；QA 断言结算 `buildCls='build-bar hidden'`，再开局恢复「美工刀 Lv1」 |
| 构筑条可能遮挡右下角发疯按钮 | `max-width: calc(100% - 112px)` + `flex-wrap`；7 项成型时实测 rect `{x:10,y:746,w:278,h:80}` 与按钮 `{x:300,y:760,w:76,h:64}` 不重叠 |
| 换皮后测试断言失败 | `titles.test.ts` 默认称号名改「刚入职」；`boss.test.ts` 二阶段 toast 断言改「暴走」；全部 72 用例通过 |

## 10. 截图清单（`docs/screenshots/`，390×844 @2x，共 26 张）

| 文件 | 内容 | 来源 |
| --- | --- | --- |
| `ready-mobile.png` | 开始页：眼镜工牌打工羊、「今日不宜上班」副标题、4 条新规则、称号 1/11、Q 发疯提示 | 自然界面 |
| `titles-empty-mobile.png` | 空档案称号册：11 条打工人称号名与效果，10 个未解锁带条件/进度条 | 自然界面 |
| `start-mobile.png` | 开局：打工羊 + 2 把美工刀 + 清理圈 + 便签草/表情脸 + HUD + 「发疯 0%」+ 构筑条「美工刀 Lv1」 | 自然开局 |
| `items-trackers-mobile.png` | 道具追踪：屏内奶茶光柱 + 屏外咖啡 7m / 红包 7m / 电驴 6m 箭头（右下让位按钮） | 定向摆位 |
| `levelup-cards-mobile.png` | 二选一面板：画大饼（技能）+ 大喇叭（被动）2 张卡，标题「升一级，二选一」 | 自然升级 |
| `levelup-evo-mobile.png` | 美工刀 3 级质变：两张金卡「碎纸机」「回旋订书机」 | 定向加卡 + 触发升级 |
| `evo-spindle-mobile.png` | 碎纸机：6 把美工刀贴身绞杀，4 只怪同时受击 | 定向布景 |
| `evo-boomerang-mobile.png` | 回旋订书机：4 把环绕美工刀 + 前方飞出的红座订书机（蓝环金拖尾） | 定向布景 |
| `skill-inkwave-mobile.png` | 甩锅巨浪 Lv4 锅从天降：5 道蓝金红锅浪 | 定向加卡 |
| `skill-poison-pools-mobile.png` | 画大饼 Lv4：3 滩焦痕大饼 + 敌人头顶蓝色层标 | 定向加卡 |
| `skill-poison-burst-mobile.png` | 饼碎了瞬间：饼滩内饼爆环、受击闪白 | 定向加卡 |
| `elite-director-windup-mobile.png` | 甲方总监蓄力：蓝身红章、头顶名字血条、蓝色冲刺预警带、toast | 定向布景 |
| `workorder-levelup-mobile.png` | 击杀甲方总监后的工单面板（「工单」标签、标题「接个工单，挑一张」、2 张卡） | 定向击杀 |
| `boss-kpi-p1-windup-mobile.png` | KPI 大魔王一阶段冲撞预警：血条「KPI 大魔王」64/64 + 蓝色预警带 + 「要命」标 | 定向布景 |
| `boss-kpi-p2-mobile.png` | KPI 大魔王暴走：红底金条「KPI 大魔王 · 暴走」+ 3 个 DDL 圈 + toast | 定向布景 |
| `boss-kpi-p2-slam-mobile.png` | 暴走 DDL 爆炸瞬间：爆炸环与饼色渍 | 定向布景 |
| `awaken-ready-mobile.png` | 发疯槽满：右下角红色脉冲按钮「发疯 / 点我」 | 定向设槽 |
| `awaken-active-mobile.png` | 发疯激活：金红光环/冲击环、淡金罩色、「发疯中 2.8s」黑底金字 + 旋转虚线外环 | 定向 + 键盘 Q |
| `hud-shields-combo-mobile.png` | 3 红心 + 2 金蓝盾 + 「连卷 ×6」+ 6 只怪被清 | 定向布景 |
| `build-bar-mobile.png` | HUD 构筑条成型 7 项：碎纸机 质变 / 甩锅 Lv2 / 画饼 Lv1 / 鸡血 / 快键 / 喇叭 / 引力 Lv1，不遮发疯按钮 | 定向加卡 |
| `over-mobile.png` | 自然首局结算：1201㎡ / 3:19 / 卷飞 1203 只 / Lv.23 / 掀翻 Boss 6 / 劝退甲方 6 / 称号 10/11 | 自然局 |
| `over-second-run-mobile.png` | 后续自然局结算：778㎡ / 2:24 / 最多一次 1201㎡ / 称号 10/11 | 自然局 |
| `titles-unlocked-mobile.png` | 称号册 10/11：打工人称号名与效果，未解锁「情绪稳定」 | 自然累计 |
| `titles-equipped-mobile.png` | 换上「敢掀桌」后的称号册 | 自然累计 + 佩戴 |
| `over-equipped-mobile.png` | 佩戴「敢掀桌」后的结算页：标题「小杨 · 敢掀桌」 | 自然累计 + 佩戴 |
| `hat-in-game-mobile.png` | 戴称号帽再开一局：头顶红旗帽 + 打工羊 + 2 把美工刀 + 清理圈 | 自然界面 |

## 11. 已知限制与未验证项

- **P0 / P0.1 范围**：仍只有回旋美工刀（质变 2 选 1）、甩锅巨浪、画大饼、4 被动、发疯、甲方总监、KPI 大魔王（二阶段暴走）/ 周一综合症；P1 的更多技能、精英词缀、周一综合症二阶段、更多 Boss、图鉴/局外养成尚未实现。
- **换皮范围**：只替换了可见文本、图标、绘制、贴图、色板、favicon/吉祥物；本轮 v0.7.0 统一为「日报头版」平面编辑风（黑白红 + 宋体刊头 + 直角细线，去掉金/蓝/紫彩虹色、圆角与偏移硬阴影）；音效未重新作曲/换音色；称号帽沿用旧轮廓仅按新色板重着色；内部 id/数值未改。
- **构筑条边界**：纯展示不可点击；7 项成型时在 390px 竖屏折成约 80px 高、占左下角 278px 宽；若后续 P1 增加技能/被动数量，需要改为折叠或两行内滚动；未做点击展开详情。
- **无真人试玩**：难度结论来自 25 局模拟 + 3 局站桩 + 本轮 QA 4 局自然模拟；二选一后成型更慢、方差更大（22s~240s 存活），后续需重调前期压力或经验/被动数值。调参入口集中在 `config.ts` 与 `titles.ts`。
- **定向布景截图**：甲方总监蓄力、工单、两种质变、甩锅锅从天降、画饼/饼爆、KPI 大魔王一阶段预警/暴走/DDL、发疯就绪/进行时、心理防线/连卷、构筑条 7 项、道具追踪为 QA 脚本定向布景或直接加卡拍摄，仅用于取景；对应规则由单测与自然模拟独立覆盖。
- **称号即时解锁口径**：达标即解锁保存，本局后段掉血不收回；结算只补结算当刻新达标者。
- **局外与运营功能**：只有本地最好成绩与称号档案（`gecao_best_v1`、`gecao_profile_v1`）；无账号同步、排行榜、每日挑战、分享图、埋点、广告、暂停/静音按钮；无局外养成。
- **性能与适配**：竖屏手机 390×844 优先，桌面/横屏可玩未专门优化；同屏 64 怪 + 精英 + Boss + 饼滩/DDL/粒子长期帧率未在低端真机验证。
