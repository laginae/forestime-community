# Forestime Community · 更新记录

## [v2.0.1](https://github.com/laginae/forestime-community/releases/tag/community-v2.0.1) · 正式版 / Stable release

[Windows](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows.zip) · [完整源码 / Source](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-source.zip) · [SHA-256](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/SHA256SUMS.txt)

- Windows 使用 OpenRouter 生成日报、周报或月报时，进度提示和新报告的建议标题按本次选择的模型显示。修复了选择 Gemini 时可能误标为 GPT-5.4 mini 的问题。请求目标和已保存的报告原文保持不变。
- On Windows, progress messages and the suggestions heading in new daily, weekly and monthly reports use the model selected for the request. Gemini reports could previously show GPT-5.4 mini. This fix leaves request routing and existing reports unchanged.

## [v2.0.0](https://github.com/laginae/forestime-community/releases/tag/community-v2.0.0) · 正式版 / Stable release

[Windows](https://github.com/laginae/forestime-community/releases/download/community-v2.0.0/Forestime-Community-v2.0.0-Windows.zip) · [完整源码 / Source](https://github.com/laginae/forestime-community/releases/download/community-v2.0.0/Forestime-Community-v2.0.0-source.zip) · [SHA-256](https://github.com/laginae/forestime-community/releases/download/community-v2.0.0/SHA256SUMS.txt)

- 新增 OpenRouter 三种文本模型，流式回复兼容空白用量尾帧。切换后请重新核对自动报告和正文授权。新增社区实验室与移动端部署指引。
- Choose among three OpenRouter text models. The app now recognizes empty usage events after streamed replies and resets automatic sharing when switching services. See Community labs and the mobile deployment guide.

- 日周月季年计划与甘特图可启动计时，日历可比较原计划和实际工作。支持继续专注、长休周期、声景与远眺。
- 增加未来林地、项目纪念林、康德与星穹书斋。高分屏布局、飞行资源调度和远景林冠更新。
- 增加数据恢复预演、加密迁移、流式完整性校验、DeepSeek 和 OpenRouter 文本服务。说明实验跟练与柔光的边界。
- 移动网页增加手工计划与训练交换。没有新增自动跨设备同步。
- Five planning horizons, Gantt chart, calendar comparisons, overtime and break controls. Explore the future grove and the fifth residence. New restore checks, optional text providers, manual phone exchange and experimental movement and display tools.


## [v1.44.0 正式版](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0) · MPL 2.0

森时社区版的首个正式版采用标准 [Mozilla Public License 2.0](LICENSE)，允许商用、修改和转售。分发时须按许可保留声明，并向接收者提供 MPL 覆盖部分的对应源码。第三方材料保留各自的许可。

[下载正式版源码](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip) · [SHA-256 校验表](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/SHA256SUMS.txt)

本次将 Windows、桌面浏览器、移动网页及源码包统一到同一发布标签。官网与中英文 README 均改为下载正式版。Windows EXE 尚未做代码签名，移动网页仍供预览，暂不发布 Android 或 iOS 正式安装包。

### 初次使用

- 计时页可预设工作、休息与下一轮。月历按天核对树牌、任务、类别和项目归属。切换中英文时保留手写内容。
- 林间问道增加四处居所。每累计 12、36、72、120 棵获得一枚木签，顺序任选，回访不扣树。西院禅壁和竹林石刻可直接阅读，室内还有阳明七笺及两套哲学摘句。
- Windows 可选 MiMo 问答、录音转写、分角色朗读和固定提示离线包。可单独配置 OpenRouter。默认不共享其他应用的密钥。
- 移动工程提供独立的 Android、iOS 与离线网页实现。Android 包为测试签名。iOS 需用 Xcode 构建，暂未提供 IPA。
- 继续支持本地 JSON 地图、桌宠外观及离线扩展工坊（见源码包 `tools/扩展工坊.html`）。

### 升级注意

- 本版是独立数据空间。保留原社区版 Windows 默认目录及标准便携目录。其他自定义路径、旧浏览器目录与跨版本资料请先做备份，再通过导入界面迁移。
- 云同步、独立提醒和分析设置请在迁移后重新核对。版本差异和资料去向见 [PRIVACY.md](PRIVACY.md)。

## 历史提交 648f017 · [森时社区版许可证 1.1](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE)

- 明确修改版、改名版和衍生作品对外商业化须事先取得书面授权，包括收费 SaaS、订阅会员、付费功能和广告变现。
- 继续允许受薪工作、组织内部使用、修改、免费分享以及独立技术服务收费。贡献者保留著作权，商业再许可另行确认。
- 这次更新不改变此前授予的权利。已发布的 1.44.0 RC1 及其下载包仍适用原有许可证 1.0。

## [v1.44.0 RC1](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0-rc.1) · 历史版本

- 首个公开候选版及原有下载包保留[森时社区版许可证 1.0](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE)。历史许可仅描述相应版本。
