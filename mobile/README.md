# 森时社区版移动端 · Forestime Community Mobile 1.44.0

森时社区版及 v1.44.0 正式版原创源码采用 [MPL 2.0](../LICENSE)。[正式版对应源码](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip)包括未压缩的前端、构建脚本和原生工程。分发手机安装包或部署压缩脚本时，请同时提供相应版本的源码及获取方式，保留[第三方声明](../THIRD_PARTY_NOTICES.md)。此前发布的 RC1 附件仍按随附的[许可 1.0](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE)提供。

手机上可以安排专注与休息、查看林地和三行日志、写随手记、管理提醒，也能在设备支持 WebGL 时进入轻量林间问道。四处居所的题字和中英文阅读内容已内置。在「我的」切换界面语言、夜间外观与减少动态，点「许可与第三方声明」可离线查看完整许可。

| 入口 | 运行方式 | 验证范围 |
| --- | --- | --- |
| Android | Android 8.0 起，建议更新系统 WebView | 本地测试 APK、签名校验、提醒逻辑及离屏模拟桥 |
| iOS | iOS 16 起，打开 `mobile/iosApp/Forestime.xcodeproj` | Windows 仅做 Swift 语法和工程结构校验，仍需 macOS、Xcode 与真机测试 |
| PWA | 将 `mobile/www/` 内容部署至独立 HTTPS 站点的 `/forestime-community/` | 前台提醒，支持离线重开，锁屏提醒请用原生应用 |

原生通知取决于系统授权、精准闹钟设置、勿扰模式及省电策略。Android 支持桌面小组件。语音由设备系统服务处理，如需全离线播放，请选择已下载的离线音色。移动端没有预置云端账号或 AI 密钥。

## 隔离与迁移

- Android 和 iOS 的应用标识均为 `cn.forestime.community.mobile`。Android 本地 WebView 仅使用内部域名 `mobile.community.forestime.invalid`，应用没有网络和录音权限。iOS 入口是应用包内的文件，工程未配置共享应用组。
- 静态站点请使用专属域名或子域名。浏览器按来源共享站点存储，不能依靠目录名隔开不受信任的页面。社区版仅使用 `forestime-community-pocket`、`ftc.v1.` 和 `ftc-pocket:` 命名空间。离线脚本限于专用子目录，发现其他离线程序已经管理本页会停止加载记录。不要把社区页面覆盖到现有网站或个人版目录。
- 启动时不会寻找个人版记录。仅在「我的 → 导入备份」主动选择文件、预览并确认后才替换社区版历史。支持移动备份 JSON 与兼容的 Windows 迁移 ZIP。现有计时需先结束，导入的提醒默认关闭。只保留最近一次可回退版本。
- 备份未加密，默认不附带三行日志或随手记。先核对需要的内容，再保存到受保护的位置。不要把自己的导出文件、签名目录或移动设备配置提交到代码仓库。迁移前请另存原始数据，尤其是桌面端的家园、报告和设备设置。

## 从源码运行

下列命令在社区版仓库根目录执行。已附本地网页资源，无需在线 CDN。用 Node.js 20 或更高版本运行测试。

```powershell
node mobile/tests/check.cjs
node mobile/tests/edge.cjs
node mobile/tests/community.cjs
```

如修改网页、三维源文件、根 LICENSE 或第三方声明，请重建离线资源后再测试和打包。脚本同时更新轻量场景、离线缓存版本与许可正文。核对依赖版本，构建目录不应加入仓库。

```powershell
npm install --prefix mobile/tools --no-save --no-package-lock --ignore-scripts esbuild@0.25.12
node mobile/tools/build.cjs
node mobile/tests/community.cjs
```

### Windows 构建 Android 测试包

需要 Python 3.9+ 和 JDK 17+。首次指定 `--fetch` 会下载并核对构建工具，已有工具可省略该选项。工作目录必须在仓库外，使用单独的私有目录。

```powershell
python -X utf8 mobile/androidApp/build.py --tools ../community-android/tools --work ../community-android/local --out ../community-android/out/Forestime-Community-v1.44.0-Android.apk --fetch
python -X utf8 mobile/androidApp/build.py --tools ../community-android/tools --verify ../community-android/out/Forestime-Community-v1.44.0-Android.apk
```

脚本自动生成本机测试密钥和密码文件，保存在指定工作目录的 `community-signing/`。只在本地测试时沿用同一个私有工作目录。**测试签名不得用于商店上架或正式发布。** 发布前需另行确定长期维护的签名身份、核对包名归属，并在真机上验证安装、升级、后台通知与迁移。不同签名通常需要先备份，卸载测试版再安装新版本。

独立验签命令不读取签名私钥。它检查 v2/v3 签名、应用标识、版本、资源匹配和对齐，并显示证书与 APK 指纹。还应通过可信渠道单独核对指纹与文件摘要，单独验签不能证明发布者身份。

### iOS 与网站

在 Mac 上选择自己的开发团队和签名标识，保留与个人版不同的应用标识。请勿提交签名档案、开发团队设置或用户工程状态。测试前确认网页目录仅包含社区版静态资源。

网页服务只公开 `mobile/www/` 内的资源，确保入口和 `sw.js` 来自同一个子目录，服务器正确返回 JavaScript、CSS 和 Web Manifest 类型。不要公开仓库、构建工具、签名工作目录或本地备份。首次联网访问完成后，可离线重开该页。清理站点数据或卸载前务必先备份。

## English quick start

Use **Settings → Language** to switch the interface. Android and iOS each use a dedicated Community application ID. Host the contents of `mobile/www` on a dedicated HTTPS origin at `/forestime-community/`. Browser alerts require the app in the foreground. The Android package built above uses a **local test signature only**. Do not use it for store submission or public production releases. iOS requires compilation, signing and device testing on macOS.

Imports require selecting a file and confirming a preview. Backups contain unencrypted personal records. Keep them, signing material and build directories private. Read [the Community license](../LICENSE) and [third-party notices](../THIRD_PARTY_NOTICES.md) before redistribution.
