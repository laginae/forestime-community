# 贡献指南

请确认你有权按 [Mozilla Public License 2.0](LICENSE) 提供原创改动。请检查 Git 显示名称和邮箱，公开提交会显示这些信息。

## 贡献者权利与许可

你保留自己贡献的著作权。向本项目提交原创改动时，按 MPL 2.0 授权，包括许可规定范围内的商用、修改及再分发。无须为这些用途另向维护者申请许可。

新建原创源文件时，请使用适合该格式的注释加入 `SPDX-License-Identifier: MPL-2.0` 或许可附件 A 的声明。保留已有的著作权和许可声明。无法写注释的文件请在随附声明中说明。第三方材料须核对来源和许可，保留原标识并更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

如果你受雇于第三方或代表机构投稿，请先核实谁拥有相关权利。涉及保密条款时请不要公开上传合同或私人联系方式。

**Contributor rights.** You retain copyright in your work. Your original contributions are offered under [MPL 2.0](LICENSE), including its permissions for commercial use and resale. Use `SPDX-License-Identifier: MPL-2.0` or the Exhibit A notice for new source files. Preserve existing notices, document files that cannot carry comments, and identify third-party materials, sources and licenses.

建议把一个独立改动放在一个主题分支。如只做一张新地图或外观，先读 [数据扩展说明](extensions/README.md)。把 JSON 与合成演示图单独发给维护者即可。运行应用前请核实源码来源，不要运行陌生贡献中附带的程序。

## 维护者的合并流程

1. main 保存已验收版本。integration 供合并前试用。每次先确认当前工作副本的根目录和本地改动，再从 main 创建临时分支。核对提议的变更，特别是构建脚本、外部通信、数据保存路径和新增依赖。
2. 对可信的本地分支，可按下列示例在独立工作树试合并。以下以已存在的 feature/new-garden 为例，请替换成真实分支名。

```powershell
git status --short
git diff --stat main...feature/new-garden
git worktree add ../forestime-review -b review/new-garden main
git -C ../forestime-review merge --no-ff --no-commit feature/new-garden
```

3. 在新工作树中解决冲突并核对变更，确认可信后再运行构建和测试。应用默认数据目录由社区版专用。调试时也可用 `--data-dir` 指定全新的临时目录，不要对真实数据做迁移测试。
4. 验收通过后，在评审工作树里完成提交。主工作树切换到 integration，合并评审分支并复测。通过后再让 main 快进。任何步骤都不需要访问其他森时源码目录。
5. 不自动向上游或者其他版回写。同步单项功能时，记录来源提交，单独审阅，避免整目录复制和覆盖。涉及分发、许可、隐私或存档格式的改动分别提交。

## 提交前检查

```powershell
python tools/check_examples.py
python -X utf8 tools/verify_web.py
node mobile/tests/check.cjs
node mobile/tests/edge.cjs
node mobile/tests/community.cjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -OutputDirectory qa/check -RunTests
node qa/WalkLayoutTests.mjs
git diff --check
git diff --cached --stat
python -X utf8 tools/release_check.py --index
```

新增、移动或删除文件时请同步修改 `tools/release-files.txt`，按路径排序。检查暂存内容后运行上述最后一项。发布前还要执行[历史和成品检查](docs/RELEASING.md)。

- 保持普通计时、休息、提醒和退出可用。浏览器或图形组件故障时应允许普通休息。
- 三维资源只从本地读取。工作树编号、计划时长、计入工时、日期与项目归属不能因镜头或外观变化而变化。
- 地图和桌宠样例请提供版本、操作步骤和无隐私的截图。检查最小窗口、降低动态、键盘退出和到期抢占。地图进入与离开都要释放对象。
- 涉及连续运行的改动，记录程序 SHA-256、总耗时、画质和机型。长测开始前完整体验每个场景，区分首次使用登记的模型和持续增加的资源。
- 不提交真实用户档案、机器路径、密钥、环境变量值、云令牌、缓存、个人标记或二进制构建产物。已随库提供的第三方组件需保留许可。请检查所有新增文件，忽略规则只是辅助措施。

## Contributing

Use a clean checkout, synthetic records and local test endpoints. See [build and verification](docs/RELEASING.md). Explain what changed and which tests you ran. Supply both English and Chinese text for new controls. Keep credentials, signed builds, personal assets and data out of submissions.

Submit only material you have permission to contribute under MPL 2.0. Keep existing notices and add an SPDX header to new original source files. Document third-party sources and licensing in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
