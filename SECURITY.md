# 报告安全问题

报告对象为 Forestime Community 的当前发行版本。涉及账户、同步、存档、提醒和数据外发的问题，请优先通过 GitHub 仓库的 Security → Report a vulnerability 私下报告。该入口需要维护者先开启。若未开放，请只在公开问题区请求一个私密反馈渠道，不要公开复现细节或数据。

建议提供社区版版本、系统类型、影响范围及合成数据下的现象。请勿附上密钥、录音、真实个人目录、日志、备份包或私人截图。遇到可用密钥意外公开，先联系密钥提供方撤销或轮换。

维护者审查外部代码时使用无个人存档、无付费密钥的独立环境。不要在含签名密钥的机器上直接运行未审查的外部构建脚本。社区地图只能是受限 JSON 数据。程序和安装包从受信任的发布者获取，并对照随版本公布的 SHA-256。

## Private reports

For a problem involving credentials, records, sync or outbound data, use **Security → Report a vulnerability** if available. If it is unavailable, ask for a private channel without posting technical details. Include the Community version, platform, impact and minimal steps with invented records. Never post keys, complete profiles, raw logs, workspace paths or real exports. Revoke any exposed credentials with the provider.
