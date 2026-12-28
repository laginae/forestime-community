# 社区版发布与校验

发布者使用独立的社区仓库和全新的构建目录。不要压缩自己的工作目录或已经运行过的程序目录。每次发布只选择经过核对的文件，包含源码的发布也要保留许可与第三方说明。

## 1　检查提交

1. 在提交前确认本仓库 Git 显示名称与邮箱适合公开。可使用 GitHub 提供的 noreply 地址。注意公开仓库的所有者名称、签名、作者与评论仍可能关联账号。
2. 核对版本号、更新记录、三端标识、网络请求、扩展权限、许可及第三方归属。新路径逐项加入 `tools/release-files.txt`，使用 UTF-8，每行一个项目相对路径，按 Unicode 码点顺序排列。清单本身也列在其中。不要把未知文件自动加入清单。
3. 在 Windows 安装 .NET Framework 4.8、Node.js 20 或更新版本、Python 3.10 或更新版本以及 Git。执行下列命令。检查脚本只给出告警类别，不回显敏感值。识别规则无法覆盖所有私人文字，需另看变更和图片。

```powershell
git status --short
git diff --cached --check
git diff --cached --stat
python -X utf8 tools/release_check.py --index --history
```

确认改动后提交，再次检查历史与空工作树。从该提交在**仓库外**生成一份干净的快照。下面以 v1.44.0 为例，选择全新的目标目录。

```powershell
git archive --format=zip --prefix=Forestime-Community-v1.44.0/ -o ../Forestime-Community-v1.44.0-source.zip HEAD
Expand-Archive ../Forestime-Community-v1.44.0-source.zip ../review-144
Set-Location ../review-144/Forestime-Community-v1.44.0
```

## 2　从快照构建与试用

```powershell
python -X utf8 tools/release_check.py
python -X utf8 tools/check_examples.py
python -X utf8 tools/verify_web.py
node qa/WalkLayoutTests.mjs
node mobile/tests/check.cjs
node mobile/tests/edge.cjs
node mobile/tests/community.cjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -RunTests
python -X utf8 tools/release_check.py --packages 分享版
Get-FileHash -Algorithm SHA256 分享版/*.zip
```

默认构建更新当前快照的 `release` 和 `分享版`。源码包与网页资源按清单读取。离线桌面包和应用与源码包都内含第三方声明。移动工程的独立构建、离线站点与签名检查见[移动说明](../mobile/README.md)。切勿公开调试密钥、签名工作目录或本地测试 APK 作为正式安装包。

用合成记录实测新装、旧社区数据恢复、导入预览、关机重启、跨日提醒、离线启动及图形不可用时的普通休息。核实个人版的数据、凭据与云目录均未被沿用。测试时使用程序的另一份副本，原压缩包保持不动。

## 3　发布前最后核对

- 对实际附件重新计算 SHA-256，复核文件列表、隐私检查与源码提交。分别标明功能预览、真机验证范围和签名状态。哈希用于比对文件，不能替代可信发布者签名。
- 仅从已核对的分支和标签发布。不要提交本地 Git 目录、构建目录、测试报告、浏览器目录、截图原始素材或历史备份。检查公开分支和标签，避免把无关分支推到远端。
- 启用分支保护、最小化 Actions 权限和私密安全报告。先看自动化结果。必要时在独立位置取回远端对应提交，对照本机审核过的提交与每个文件对象，并复下载附件比对哈希。
- 项目自有内容使用标准 MPL 2.0。核对源码中的 `SPDX-License-Identifier: MPL-2.0` 标识，保留原有版权和第三方声明。修改许可或随附声明后，按[移动端指南](../mobile/README.md)重建离线清单并检查内嵌副本。
- 发布可执行程序或压缩后的网页脚本时，在发行说明和随包说明中向接收者明确提供对应源码的取得方式。请将源码包与程序一同发布，链接到同一标签的源码和 LICENSE，并从新目录验证源码可取得、可构建。分发自行修改的构建时请提供包含这些修改的对应源码。
- 保留历史标签、附件和随附许可。1.44.0 RC1 沿用[许可 1.0](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE)；提交 648f017 沿用[许可 1.1](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE)。历史发布的许可链接不能指向随时会更新的主分支。
- 遇到泄露先撤销相关凭据，暂停分发，按[安全说明](../SECURITY.md)处置。
