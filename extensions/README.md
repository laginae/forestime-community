# Forestime Community · Extension studio

社区异境和桌宠只接受受限数据。双击「异境创作台.html」可在本机创建地图。导入前查看作者、标题和文字内容，不写个人资料。请不要把可执行文件、脚本、网页、网络地址或真实用户记录当作场景提交。

Version 2 adds a short author label, a material (jade, lacquer or porcelain), moon gates, bamboo and lotus. A world may contain up to 64 objects, 1–8 labels and 12 large objects. The version 2 budget is 160 points. No executable plugins, external imports or arbitrary URLs are loaded. See worlds/moon.json and run python tools/check_examples.py.

# 为森时做一处异境，或画一只桌宠

先把两个示例放进应用试试。用 UTF-8 保存文件，改名后仍保留 .json 扩展名。只要分享一个数据文件就够了。请勿上传运行目录、密钥、真实笔记、存档或个人跟练标记。

## 安装与试用

可以在本机浏览器打开源码中的 扩展工坊（`tools/扩展工坊.html`），拖动景物、调整地标顺序、预览外观后导出。Windows 绿色版和离线浏览器包附带示例，工坊随社区版源码提供。

| 类型 | 示例 | 入口 | 适用范围 |
|---|---|---|---|
| 异境 | [青岚茶山](worlds/tea.json) | 林间漫步 → 绘卷 → 穿越异境 → 导入异境 | Windows 可先预览再安装。浏览器版只在本次漫步中使用。 |
| 桌宠 | [鸢尾花灵](spirits/iris.json) | 右键迷你窗 → 桌宠小精灵 → 导入外观 | Windows，确认后切换。 |

在异境里，WASD 行走、拖动看四周、F 起降、空格上升、Shift 下降、E 换下一个地标。点「换一处」返回列表，「回山谷」退出。到时提醒会中止游览。导入不会增加工时、改变树木或获得任务文字。升级扩展前建议先试用新文件，保留旧文件备用。移除只处理本机安装副本。

## 编写异境

复制青岚茶山，先改 name 和 caption，再移动茶亭、设置光色。字段次序不限，顶层必须恰好包含以下七个字段。

| 字段 | 含义 |
|---|---|
| format | 固定为 forestime-world |
| version | 数字 1 |
| name | 世界名称，1–20 个 UTF-16 代码单元 |
| caption | 一句介绍，1–60 个代码单元 |
| theme | tide 星潮、dawn 杏霞、mist 青岚 |
| seed | −10000000 至 10000000 的整数，影响山形和植被 |
| objects | 1–64 个构件。每个构件是 [类型, x, z, 缩放] 或 [类型, x, z, 缩放, 地标名称] |

地标名称限 1–18 个代码单元。所有名称和介绍不使用尖括号、控制符或文字方向控制符。命名地标共 1–8 处，依照清单次序访问。地图中心在 (0,0)。正 x 向右，负 z 为出发时的前方。每个构件中心到原点的距离最多 26 米，离出生点 (0,18) 至少 4 米，缩放范围 0.45–1.65。树与建筑会按地形高度落位。给行人留出至少一条通道，避开出生点正前方，近看和高空都试走一遍。

| 类型 | 构件 |
|---|---|
| beacon、shrine、blossom | 灯塔、亭子、花树，三种合计最多 12 个 |
| arch、pine、stone、lantern、crystal | 朱门、松树、石头、路灯、晶簇 |

每份地图限 32 KB。当前版本可定制主题、地标和分布，使用内置地形与模型。自定义建筑模型或全新地貌需要提交源码改动。添加内置构件时，同时调整 src/walk/worlds.js 的 parseWorld、buildObject、落地碰撞、地标取景和本说明。请给现有 v1 数据保留原来的解释。

## 编写桌宠

外观共八个字段。format 为 forestime-spirit，version 为整数 1。name 为 1–16 个汉字、字母、数字、空格、中点、下划线或短横线。form 可选 sprite 或 star。ornament 可选 sprout、moon、flower 或 none。coat、light、accent 必须是 #RRGGBB 颜色，分别用于下部、亮部与饰品。

单份外观限 4 KB。形状由本机矢量代码生成。如需增加轮廓，修改 src/ForestAddons.cs 的 SpiritStyle.Parse 与 SpiritArt，保留现有拖动、读秒和减少动态效果。

## 分享前核对

- 两类扩展各可安装 12 份。安装使用内容摘要命名，相同文件不会重复占位。不同内容即使同名仍是不同副本。
- 应用不从地图中读取脚本、网页链接、文件路径、XAML 或二进制插件。请只分发上述两种 JSON。当前没有在线商店、后台下载或自动更新。
- 请用自己制作或获准分享的内容。推荐随帖附一张不含个人信息的场景截图、适用版本与简短操作说明。
- 低画质和减少动态都要可用。试一下快速退出、到期返回、重复切换和坏文件。若新增格式，提交兼容样例、版本判断和资源释放验证。
