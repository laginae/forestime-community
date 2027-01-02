# 个人数据和安装隔离

Forestime Community 可以不注册、不登录使用。普通计时、手记、林地和内置阅读都在本机运行。系统通知可能在锁屏上显示，请按所在环境调整系统预览偏好。

## 各端分开保存

| 端 | 默认位置 | 使用说明 |
|---|---|---|
| Windows | `%LOCALAPPDATA%\ForestimeCommunity` | 便携启动使用程序旁的 `community-data`。自定义根目录下使用专属子目录。不要指向其他安装的存档 |
| Windows WebView2 | 社区版用户目录下的独立配置与本机运行时 | 只加载随程序分发的网页与媒体 |
| 跨平台浏览器版 | 解压目录内的 `community-web-data` | 本机回环服务，使用独立的启动标记和浏览器偏好前缀。调试使用 `FORESTIME_COMMUNITY_DATA_DIR`、`FORESTIME_COMMUNITY_PORT`、`FORESTIME_COMMUNITY_NO_OPEN` |
| Android / iOS | `cn.forestime.community.mobile` 的应用数据空间 | 与普通 Forestime 的应用标识不同。卸载前先导出 |
| 移动网页 | 独立 HTTPS 站点的 `/forestime-community/` 路径 | 只用可信站点。不要把涉及私人工作的应用和陌生网页托管在同一来源 |
| 坚果云（Windows 可选） | `ForestimeCommunity/v113/` | 默认关闭。使用自己的账号和专用应用密码 |

Windows 的本地记录、日志、导出文件和备份可能含有明文任务、项目、想法或日志。请用系统账户权限保护这些目录。MiMo、DeepSeek、OpenRouter 和坚果云的本机凭据由 Windows 当前账户保护。隔离减少版本间的误读误写，无法防止拥有相同系统权限的其他程序主动访问。

建议将新版本解压到空文件夹。没有归属标记的非空目录不会被自动认领。更新前请先备份，保留原目录以便回查。旧版浏览器 data 目录不会被自动认领。若选择单个 state.json，Windows 社区版只导入所选文件的业务内容。需要日志和家园时请使用包含它们的 ZIP，并核对预览。备份导入可能替换现有历史。不会自动借用别的版本的私有凭据。导入后请检查提醒、同步与报告设置并主动开启需要的选项。不要把迁移包当作分发包。

## 本地实验功能

- 跟练默认关闭，需在社区版内单独确认。开关不会随工作备份或云同步传递。运动记录单独启用。导出的训练单、手记和运动数据可能含个人信息。清除实验入口不会删除已有的本机记录。
- 调光在本地执行，不收集屏幕画面。Windows 社区柔光与桌面计时使用独立的设置和控制通道。请勿同时运行多个调光程序。Mac 实验应用有单独的偏好域。
- 计划、提醒和日志只应通过明确选择的文件交换。选择单个 JSON 时仅处理该文件。移动网页使用专属缓存和存储键，仍需独立站点。网站、源代码及离线包不提供密钥或个人语音。普通 ZIP 与表格不能替代加密备份。

## 可选的网络请求

| 操作 | 数据与目的 |
|---|---|
| 工作总结、AI 排程与复盘 | 发送预览中选中的统计与记录。开启自动生成后可按设置触发。三行日志和项目资料有单独控制 |
| AI 教练与运动复盘 | 仅在主动请求时发送预览中的器材、时长、候选组合或已确认的运动摘要。模型给出的建议仍需本人核对 |
| 林间问道 | 提问发送问题、角色引导和当前的最近三轮问答。按住录音，确认转写才发送这一段。发出转写结果前可编辑。离席清除临时对话 |
| 在线朗读与试听 | 把本次文字及声音参数交给所选 MiMo 或 OpenRouter 语音服务。制作离线语音包会发送固定台词 |
| 坚果云同步 | 上传选定的业务记录。三行日志另行选择。账号、密码和设备的本机配置不会作为同步内容共享 |

Windows 文本请求只发给选定的服务。OpenRouter 支持 GPT-5.4 mini、Gemini 3.5 Flash Lite 和 Gemini 3.8 Flash 三种选择，输入将通过 OpenRouter 交给模型提供方，可能收费。三种模型共用社区版文本凭据。模型路由请求限制数据收集且不允许自动切换后端，这不构成零留存承诺。测试 OpenRouter 密钥只查密钥状态，不代表模型额度和权限。切换后，停止原服务的自动报告并清除日志和项目授权。转写使用 MiMo，语音的 OpenRouter 设置和文本密钥分开保存。

Windows 只识别社区版自己的 MiMo 环境变量 `FORESTIME_COMMUNITY_MIMO_API_KEY`。网络服务可能计费。请先阅读所用服务的隐私和留存规则。仓库不提供密钥，也不从阅读插件中取密钥。

## 反馈问题时

请只给版本、系统、操作步骤和脱敏截图。不要提交运行目录、完整工作树、迁移 ZIP、浏览器配置、导出的日志、签名文件或能打开个人信息的链接。如曾误传可用凭据，先在服务提供方撤销并替换，再处理仓库历史与缓存。见 [安全说明](SECURITY.md)。


## English summary

Community profiles, credentials, cloud paths and web storage are separate. Timers and local journals do not require an account. Optional reports, planning, exercise reviews and forest questions send the selected data to the configured text provider. OpenRouter forwards requests to model providers. Speech and transcription require separate choices. Keys are protected for the current Windows account. Local notes, exports and diagnostic files can contain sensitive information. Avoid sharing working folders. Do not use experimental features as medical guidance. See [OpenRouter routing](https://openrouter.ai/docs/guides/routing/provider-selection) before using online services.
