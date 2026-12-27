# 贡献指南

提交贡献前，请确认你有权按[森时社区版许可证 1.1](LICENSE)提供自己的改动，并列出第三方材料、来源和许可。请检查 Git 显示名称和邮箱，公开提交会显示这些信息。

## 贡献者权利与商业授权

你保留自己贡献的著作权。提交或合并改动本身不代表你同意维护者在 1.1 许可范围之外将你的贡献另行商业授权。维护者如需此类权利，应另行取得所需书面授权或核验已有依据，记录授权范围、涉及的提交和适用条件。未经授权的部分应排除在相应商业版本之外。

如果你受雇于第三方或代表机构投稿，请先核实谁拥有相关权利。涉及保密条款时请不要公开上传合同或私人联系方式。

**Contributor rights.** You retain copyright in your contribution. By submitting a change, you confirm that you can offer it under [License 1.1](LICENSE). List third-party materials, their sources and their terms. Neither submission nor acceptance gives maintainers additional commercial sublicensing rights. Before offering a contribution under separate commercial terms, maintainers must obtain the necessary written permission or verify existing authority. Exclude material for which the required rights are unavailable.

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

