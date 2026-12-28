<img src="docs/images/forestime.png" alt="森时叶片标志" width="76" align="right">

# 森时社区版 · Forestime Community

**每专注 25 分钟，种下一棵能走近看的树。**

[English](README.md) · 简体中文　｜　[产品介绍](https://laginae.github.io/forestime-community/?lang=zh) · [下载 Windows 版](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows.zip) · [全部下载](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0)

森时是一款本地优先的专注计时器。写下手头的事，选倒计时或秒表开始。每累计专注 25 分钟，林地里就会多一棵树。休息时，沿着林径散步，回木屋坐一会儿，或飞到树梢上方看一看。计时、三行日志和三维漫步都能离线使用，无需注册。

[![从木屋出发，飞过春日山谷和风车](docs/images/flight.gif)](https://laginae.github.io/forestime-community/?lang=zh#flight)

[在介绍页观看完整飞行演示](https://laginae.github.io/forestime-community/?lang=zh#flight) · [无声 MP4](docs/images/flight.mp4) · [查看静态图](docs/images/flight.jpg)

## 选一个适合你的版本

**v1.44.0 正式版**　森时社区版采用 [Mozilla Public License 2.0](LICENSE)（MPL 2.0）开源。下面的程序和对应源码来自同一个正式发布标签。[发行说明](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0) · [SHA-256 校验表](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/SHA256SUMS.txt)

| 版本 | 使用方法 |
| --- | --- |
| [Windows 10 / 11](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows.zip) | 完整解压后运行 `Forestime.exe`。需要 .NET Framework 4.8，三维漫步使用 WebView2。本版程序尚未做代码签名。 |
| [桌面浏览器版](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-desktop-web.zip) | 解压后在文件夹内运行 `python3 app/server.py` 或 `node app/server.mjs`，使用期间保持本机服务运行。两种方式均已在 Windows 验证，macOS 实机尚待测试。 |
| [移动网页预览](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-mobile-web.zip) | 把包中的 `forestime-community/` 目录部署到独立 HTTPS 站点根目录。提醒需保持页面在前台。 |
| [v1.44.0 源码](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip) | 对应本次正式版，包含桌面、网页和移动端源码。 |
| [Windows 程序与源码](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows-with-source.zip) | 与绿色版相同的程序，位于 `candidate/Forestime.exe`，附完整源码和构建工具。 |
| [Android 和 iOS 工程](mobile/README.md) | 提供 Android 8.0+ 和 iOS 16+ 源码。暂无正式手机安装包，iOS 仍需用 Xcode 编译并实机验证。 |

Windows 版可在「外观 → 界面语言」切换中英文。下图是桌面浏览器版，用虚构的花园计划演示操作。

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

打开「工作森林 → 林间漫步」。按 **M** 打开绘卷，按 **F** 起飞。在木屋里选「本周成林」，回看这一周。累计种下 12、36、72 和 120 棵树时各得一枚木签，可以自己决定先拜访哪一处居所。解锁不会扣掉树木。院中的禅壁和书桌上的信笺都能离线阅读。

<img src="docs/images/letter.jpg" alt="在竹影书斋翻阅阳明七笺" width="760">

## 记录和隐私

Windows 社区版默认保存在 `%LOCALAPPDATA%\ForestimeCommunity`，便携版使用 `community-data`，桌面浏览器版使用 `community-web-data`。跨版本导入前，建议先给两端各留一份备份。导出文件可能包含明文记录，请妥善保管。

Windows 的 AI 总结与问答、在线语音和坚果云同步都可按需启用，使用者需自行配置凭据，部分服务可能计费。开启前请阅读[数据与隐私](PRIVACY.md)。反馈问题只用模拟资料，涉及隐私的问题请看[安全说明](SECURITY.md)。

## 从源码运行和参与贡献

在 Windows 仓库根目录打开 PowerShell，运行以下命令编译本机程序并执行核心测试。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -OutputDirectory qa/check -RunTests
.\qa\check\Forestime.exe
```

想自己做地图或桌宠外观，也可以免编译。下载[源码包](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip)解压后，在本机打开[扩展工坊](tools/扩展工坊.html)，选择景物或外观，关页前导出 JSON，再到森时里预览。

[新手指南](新手指南.md) · [桌面参考](桌面版参考.md) · [扩展示例](extensions/README.md) · [贡献指南](CONTRIBUTING.md) · [发布与校验](docs/RELEASING.md)

## 使用许可

森时社区版及 [v1.44.0 正式版源码](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip)采用标准 [Mozilla Public License 2.0](LICENSE)（SPDX 标识为 `MPL-2.0`）。允许商用、修改、转售和经营收费在线服务，无须另向维护者申请商业授权。

- MPL 2.0 的源码提供义务以文件为单位。对外分发受许可的源码文件及其修改时，须继续按 MPL 2.0 提供并保留相关声明。分发可执行程序或压缩后的脚本时，须向接收者提供受许可部分的对应源码，并说明取得方式。
- 不包含 MPL 代码的独立文件可另选许可。内部修改、仅在服务器运行通常不触发分发义务。发送到浏览器的代码属于分发。详见 [Mozilla 官方问答](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)与[第三方声明](THIRD_PARTY_NOTICES.md)。
- 历史版本保留原许可。[1.44.0 RC1](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE) 沿用森时社区版许可证 1.0，[提交 648f017](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE) 沿用 1.1。本页的默认下载均为 MPL 2.0 正式版。
