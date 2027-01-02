# 桌面离线网页 · Community desktop web

解压后在本机运行 python3 app/server.py 或 node app/server.mjs。Windows 可用 python。Mac 启动脚本仅用于启动本机服务。关闭服务前请等保存完成。Python 3.10+ 或 Node 24 推荐。

仅打开控制台显示的本机地址。记录保存在解压目录的 community-web-data。手动导入前核对预览，普通 ZIP 可能含明文日记。请勿把使用过的目录打包发送。网页版提供计时、记录和林地，桌面高级计划、在线 AI、实验跟练与调光请使用对应应用。

Run python3 app/server.py or node app/server.mjs locally. Use only the printed loopback URL. Do not redistribute a working folder. Files under community-web-data can contain private notes. The web edition is a subset of the Windows app. Online AI and display control are not included.

## 启动环境 · Runtimes

双击启动器会检查本机可运行的 Node.js 20 及以上版本和 Python 3.10 及以上版本。推荐 Node.js 24 或受支持的新版 Python。若没有可用环境，请安装其中一个后重试。也可在解压目录手动运行上面的命令。默认备份目录为 `community-web-data/import-backups/`。指定数据目录时，备份保存在该目录的 `import-backups/` 下。

The launchers test Node.js 20+ and Python 3.10+ before starting. A supported release such as Node.js 24 is recommended. Install one runtime if neither is available, or use the commands above. Import backups live under `import-backups/` inside the active data folder, normally `community-web-data/import-backups/`.
