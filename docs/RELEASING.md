# Forestime Community v2.0.0 · 本地构建与验收

使用独立 Windows 工作目录、.NET Framework 4.8、.NET 8 SDK、Python 3.10+ 和 Node 24。不要把工作区、运行目录或真实资料作为发布输入。先用合成资料验证独立目录、凭据和导入权限。此处的命令不会发布或推送。

~~~powershell
python -B -X utf8 tools/release_check.py
python -B tools/check_examples.py
.\Build.ps1 -UseSdk -RunTests -OutputDirectory release
python -B tools/verify_web.py
python -B qa/WebChecks/test.py
node mobile/tests/community.cjs
node mobile/tests/checks.mjs
node qa/CoachMotionTests.mjs
node qa/NorthTerrain.mjs
python -B -X utf8 tools/bundle.py --binary-dir release --out ../rc-check
python -B -X utf8 tools/release_check.py --binary-dir release --packages ../rc-check
~~~

包输出必须为仓库外未使用的目录。日常不配置签名密钥。可在签名前先使用 PowerShell 的 -RunAllTests 做更全面的离屏测试。调光只接入模拟设备，在线服务只用本地假数据。请单独核验 mac-light 的源码和模拟恢复情况。可选 Mac 实验包需额外传入 --mac-app 指向已复核的双架构社区程序，另行审查签名、标识、资源及源码一致性。

仅在 Git 工作副本中使用 python -B tools/release_check.py --index --history 检查公开清单与历史。代码、版本标签、发布者身份、嵌入资源、图片、录屏、生成物、许可、路径和签名都需复核。归档必须来自该提交。禁止把其他版本的源码历史、配置、证书、个人语音、备份和 QA 产物混入。请勿在含真实密钥的环境中运行外部贡献者脚本。

正式发布前需单独确认。发布后应对照远端提交树和下载件、校验表、自动生成的源码归档及官网链接。保留历史标签和许可。发现泄露时先撤销相关凭据，再处理历史和缓存。

## English

Use an isolated checkout and synthetic data. The commands above are local only. Review all source files, generated resources, commit metadata, media and packages before any remote write. Do not publish credentials, local signing material or working directories. Before uploading release assets, verify the exact commit, tag and SHA-256 list.
