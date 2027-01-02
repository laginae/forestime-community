<img src="docs/images/forestime.png" alt="森时" width="72" align="right">

# 森时社区版 · v2.0.1

简体中文 · [English](README.md) · [更新说明](CHANGELOG.md) · [数据与隐私](PRIVACY.md) · [构建及核验](docs/RELEASING.md)

**安排今天的工作，走进自己种出的森林。** 每累计专注 25 分钟，就会长出一棵树。基础计时、计划、日历和森林均可离线使用。

**[下载 Windows 版](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows.zip)** · [中文官网与飞行演示](https://laginae.github.io/forestime-community/?lang=zh) · [v2.0.1 发布说明](https://github.com/laginae/forestime-community/releases/tag/community-v2.0.1) · [SHA-256 校验表](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/SHA256SUMS.txt)

**v2.0.1 修复**　Windows 版使用 OpenRouter 生成报告时，进度提示和新报告的建议标题会显示本次选中的模型。已有报告保留原文。

把一个季度的目标拆到今天，从「我的计划」开始专注。休息时，可以到未来林地看看接下来的安排，也可以跟练一小节。收工后，切换日历里的计划和已完成视图，看看时间花在了哪里。

## 先试一轮

1. 解压 Windows 包，运行 Forestime.exe。支持 Windows 10 / 11 与 .NET Framework 4.8。3D 漫步和跟练需要 WebView2。此版本未使用 Windows 代码签名。
2. 从「我的计划」选一项开始计时，或直接设置倒计时。到点核对完成项，休息期间提前准备下一轮。选择「继续专注」才从点击时开始累计额外工时。
3. 在日历切换「计划」「统计」和「完成与感恩」。最后一种显示次日三行日志第一栏的内容，共享屏幕前请留意私人文字。
4. 在「工作森林」开始漫步，按 M 看地图，F 起降，J 前往未来林地。林间问道有五处居所和离线读物。Ctrl+K 查找功能，F1 打开本机指南。

## 可选与实验功能

- **在线服务**　在「AI 工作总结 → 连接设置」输入自己的密钥，文本可选 MiMo、DeepSeek 与 OpenRouter。先检查发送范围并确认服务。语音连接另设。在线服务可能收费。
- **OpenRouter 模型**　可选 [GPT-5.4 mini](https://openrouter.ai/openai/gpt-5.4-mini)、[Gemini 3.5 Flash Lite](https://openrouter.ai/google/gemini-3.5-flash-lite) 或 [Gemini 3.8 Flash](https://openrouter.ai/google/gemini-3.8-flash)。模型是否可用还取决于账户和线路。没有符合条件的线路时，应用会停止请求。更换模型后请重新核对自动报告授权。
- **实验跟练**　按 F1 或 Ctrl+K 打开「社区实验室」，在本机确认并重启后可用。示范、训练档案与 AI 教练均在实验中。八段锦、太极及站桩动作可能不准确，不建议完全照做。请跟随专业人士和可靠教学视频学习。播放时长不等于实际运动量。
- **实验柔光**　顶栏「调光」只打开预览。远程连接时请在眼前的设备上调节，不要同时运行多个调光工具。独立 Mac 工具使用社区版标识，采用临时签名，未经 Apple 公证或 Mac 真机验证。
- **本地记录**　Windows、桌面网页、手机分别存储。需要时手动交换，禁止将自己的运行目录、密钥或迁移包作为软件包转发。请查看[安全说明](SECURITY.md)。

## 选择版本

| 选择下载 | 使用方式 |
|---|---|
| [Windows 绿色版](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows.zip) | 完整功能。解压后运行 `Forestime.exe`，内含 Windows 柔光工具。 |
| [桌面浏览器版](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-desktop-web.zip) | 本机用 Node.js 20+ 或 Python 3.10+ 启动，适合计时、记录和漫步。 |
| [移动网页版](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-mobile-web.zip) | 将 `forestime-community/` 部署到独立 HTTPS 站点，提醒时保持前台。 |
| [完整源码](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-source.zip) | 含 Windows、Android、iOS 工程和构建说明。 |
| [Windows 程序与源码](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows-with-source.zip) | 从 `Windows/Forestime.exe` 启动，附同版本完整源码。 |
| [Mac 柔光实验版](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-macOS-Light-experimental.zip) | 适用于 Intel 和 Apple 芯片。独立调光工具，临时签名，未经 Apple 公证或 Mac 真机验证。 |

Windows 版未签名。请核对来源与校验值。首次使用建议解压到空目录。各端功能和存储范围不同，训练与计划支持手动交换。本次未发布手机安装包，详见[移动端说明](mobile/README.md)。

## 两次专注，种出一棵树

有 15 分钟空闲，就先画出花园的小径。下一次再花 10 分钟挑选植物。两次专注合起来，刚好种出一棵树。你可以按自己的节奏安排每一轮。

<img src="docs/images/focus-zh.jpg" alt="春日花园计划与 25 分钟倒计时" width="760">

- **计划与回顾**　结束时勾选已经做完的事，剩下的留给下一轮。Windows 版还能按项目归类，对照预计与实际用时，从月历里的树牌找到种下这棵树的工作时段。
- **三行日志**　记下昨天最重要或值得感恩的事、可以改进的地方，以及今天最重要的一件事。
- **桌面伙伴**　切换成迷你窗，或者让一片叶子、一颗小星星留在桌面角落。

<img src="docs/images/leaf.png" alt="小叶精灵" width="88"> <img src="docs/images/star.png" alt="星星伙伴" width="88">

## 去林地走一走

| 竹海与书院 | 樱花湾 | 星潮灯屿 |
| --- | --- | --- |
| ![秋日竹海](docs/images/bamboospring-autumn.jpg) | ![晨光中的樱花桥](docs/images/sakurabridge-dawn.jpg) | ![夜色中的灯塔](docs/images/beacon.jpg) |

打开「工作森林 → 林间漫步」。按 **M** 打开绘卷，按 **F** 起飞。在木屋里选「本周成林」，回看这一周。累计种下 12、36、72、120 和 180 棵树时各得一枚木签，可以在康德的星穹书斋等五处居所中任选一处先拜访。解锁不会扣掉树木。院中的禅壁和书桌上的信笺都能离线阅读。

<img src="docs/images/letter.jpg" alt="在竹影书斋翻阅阳明七笺" width="760">

## 参与开发

从干净目录构建，使用虚构示例。先核对源码清单，再进行测试。详见[构建与核验](docs/RELEASING.md)和[贡献指南](CONTRIBUTING.md)。

## 使用许可

社区版原创源码使用 [MPL 2.0](LICENSE)。本版附带对应源码包 Forestime-Community-v2.0.1-source.zip。另见[第三方说明](THIRD_PARTY_NOTICES.md)。

- MPL 2.0 的源码提供义务以文件为单位。对外分发受许可的源码文件及其修改时，须继续按 MPL 2.0 提供并保留相关声明。分发可执行程序或压缩后的脚本时，须向接收者提供受许可部分的对应源码，并说明取得方式。
- 不包含 MPL 代码的独立文件可另选许可。内部修改、仅在服务器运行通常不触发分发义务。发送到浏览器的代码属于分发。详见 [Mozilla 官方问答](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)与[第三方声明](THIRD_PARTY_NOTICES.md)。
- 历史版本保留原许可。[1.44.0 RC1](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE) 沿用森时社区版许可证 1.0，[提交 648f017](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE) 沿用 1.1。本版采用 MPL 2.0。
