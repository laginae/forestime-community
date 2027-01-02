# 森时移动网页版 · Forestime Community Mobile 2.0.1

## 安装与隐私

1. 解压手机网页包，把整个 `forestime-community` 文件夹放在独立 HTTPS 站点的根目录。若从源码部署，请将 `mobile/www` 的内容放入这个文件夹。保留原来的文件名及大小写。
2. 在手机浏览器打开 `https://example.org/forestime-community/`，将示例域名换成实际站点。首次完整加载后可添加到主屏幕。直接打开本地 HTML 无法安装离线缓存。
3. 提醒和跟练期间保持页面在前台。数据保留在本设备，清除站点数据或换设备前请先导出。只托管程序静态文件，个人备份请勿上传。
4. 跟练为实验功能，演示可能不准确。八段锦、太极、站桩请向专业人士学习并参考可靠教学视频。首次确认不会改变演示的准确性。

## Run the mobile web app

1. Serve the extracted `forestime-community/` folder at the root of a dedicated HTTPS origin. For a source build, copy the contents of `mobile/www` into that folder. Keep the URL path and filename case intact.
2. Visit `https://example.org/forestime-community/` on your phone using your own host name. Let the first load finish before installing to your home screen. Local HTML files cannot install the offline cache.
3. Stay in the foreground for reminders and workouts. Records stay on this device. Export before clearing site data or switching devices. Never upload personal backup files to your web host.
4. Experimental demos can be inaccurate, especially Baduanjin, Tai Chi and standing practice. Learn with qualified instructors and reliable instructional videos.

## Local development

Use a dedicated HTTPS origin and the /forestime-community/ scope. Do not co-host other apps with real records. Manual plan and workout exchanges never transfer credentials. Demos are experimental and can be inaccurate. Learn from qualified instructors and reliable teaching videos. System voice availability varies.

Rebuild from the repository root with esbuild 0.25.12 available to Node, then run the tests.

~~~text
node mobile/tools/build.cjs
node mobile/tests/community.cjs
node mobile/tests/check.cjs
node mobile/tests/edge.cjs
node mobile/tests/checks.mjs
~~~

Android requires a JDK and the pinned tools listed by mobile/androidApp/build.py. A temporary developer build can be produced with an isolated work folder. Never distribute a temporary signing key or use it to update a production install.

~~~text
python -B mobile/androidApp/build.py --tools ../android-tools --work ../phone-build --out ../test.apk --temporary --fetch
~~~

Android and iOS use cn.forestime.community.mobile. Open mobile/iosApp/Forestime.xcodeproj on a Mac to build for iOS. Configure your own signing identity outside the repository. This release does not include a production signed phone installer. See the repository [license](../LICENSE) and [notices](../THIRD_PARTY_NOTICES.md).
