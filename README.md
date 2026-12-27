# Forestime Community · 森时社区版

每累计 25 分钟有效工作，你的林地就会多一棵树。把几轮专注放到同一个项目里，看看一周的林地怎样长成。休息时，沿着自己种出的林径散步，或在屋里翻翻上周的手记。

**v1.44.0**　[开始使用](新手指南.md) · [版本变化](CHANGELOG.md) · [移动端](mobile/README.md) · [数据与隐私](PRIVACY.md) · [许可](LICENSE)

*A local-first focus timer with a three-dimensional forest, project timelines and a three-line journal. No account or API key is needed to start. English and Chinese interfaces are available.*

![湿地栈桥，夜空与流萤](docs/images/wetland-stars.jpg)

## 选择一个入口

| 平台 | 怎样开始 | 使用范围 |
| --- | --- | --- |
| Windows 10 / 11 | 解压 Windows 绿色分享版，运行 `Forestime.exe` | 完整桌面版。需要 .NET Framework 4.8，漫步使用 WebView2 |
| macOS 或其他桌面浏览器 | 解压离线分享版，在文件夹中运行 `python3 app/server.py` 或 `node app/server.mjs` | 本机网页，保留整个解压目录。桌面托盘与云服务请用 Windows 版 |
| Android 8.0+ | 见[移动工程](mobile/README.md) | 独立手机计时、通知与轻量林地。测试签名只用于试用 |
| iOS 16+ | 通过 Xcode 打开 `mobile/iosApp/Forestime.xcodeproj` | 源码预览，尚无已验收的安装包 |
| 移动网页 | 按[部署说明](mobile/README.md)放到专用 HTTPS 站点 | 支持离线重开，提醒请保持前台 |

**第一次使用**　填一项今天要做的事，任选一个时长。计时结束后勾选已经完成的计划。下轮可以接着做，也可以在休息时预设另一项。关掉窗口前，记得到月历看看今天的时间花在哪里。

## 林地里有什么

| 竹海与书院 | 樱花湾 | 星潮灯屿 |
| --- | --- | --- |
| ![竹海雨后](docs/images/bamboospring-autumn.jpg) | ![樱湾晨光](docs/images/sakurabridge-dawn.jpg) | ![异境灯塔](docs/images/beacon.jpg) |

- **回顾一周**　从月历找到一天，核对工作时段和树牌。进木屋，选「本周成林」，从本周的工作树生成一页周记。
- **散步与飞行**　打开「工作森林 → 林间漫步」，按 F 起飞，U 和 O 切换视角。在「绘卷 → 穿越异境」试走一座小岛。
- **林间问道**　每累计种下 12、36、72、120 棵树各得一枚木签。自行选择拜访的顺序，种下的树一直保留。在院里读禅壁，在书桌前翻阅七笺。内置文本可离线读。
- **桌面伙伴**　右键迷你窗，试试小叶精灵或星星。单击即可回到计时。

<table><tr><td width="74%"><img src="docs/images/letter.jpg" alt="书桌前阅读阳明七笺"></td><td><img src="docs/images/mobile.png" alt="社区版手机计时界面"></td></tr></table>

## 记录属于哪一个版本

Windows 社区版默认存放在 `%LOCALAPPDATA%\ForestimeCommunity`，便携版使用 `community-data`，桌面网页版使用 `community-web-data`。手机使用独立应用标识。跨版本迁移由你选择备份并确认，先给两端留一份备份。导出文件可能包含明文记录，请妥善保管。

Windows 的 MiMo 总结与问答、在线语音、坚果云同步均须自行配置，使用前查看[发送范围](PRIVACY.md)。社区版不读取其他版本的密钥。无需开启在线功能即可计时和查看林地。请用合成记录反馈问题，发现隐私问题请看[安全说明](SECURITY.md)。

## 从源码运行

在 Windows 仓库根目录运行。构建单个程序不需要联网下载 NuGet 包。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -OutputDirectory qa/check -RunTests
.\qa\check\Forestime.exe
```

需要生成可分发压缩包时，请查阅[发布与校验步骤](docs/RELEASING.md)。完整功能见[桌面参考](桌面版参考.md)。浏览器版和移动版各有独立的功能范围。

## 一起建设林地

<img src="docs/images/leaf.png" alt="小叶精灵" width="75"> <img src="docs/images/star.png" alt="小星星" width="75">

下载源码后，在本机打开[扩展工坊](tools/扩展工坊.html)。放置景物、搭配精灵的颜色与配饰，导出 JSON 文件，再在森时里预览。工坊没有自动保存，关页前记得导出。欢迎提交只含数据的[外观或地图](extensions/README.md)，也欢迎阅读[贡献指南](CONTRIBUTING.md)后改进代码。

## 许可与署名

[森时社区版许可证 1.0](LICENSE) 允许个人和企业使用、内部部署、修改与免费分享。允许收取开发、安装、培训、支持与托管等服务费用。未经另行许可，禁止转售、收费分发和把软件副本作为付费商品或会员权益捆绑交付。再分发时保留许可、注明改动并保留[第三方声明](THIRD_PARTY_NOTICES.md)。

**Source available.** Personal and business use, modification and free redistribution are allowed. Resale and paid distribution of copies require separate permission. See the [bilingual license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

