// SPDX-License-Identifier: MPL-2.0
// 构建森时 Forestime 的 Windows 绿色分享包 & macOS 跨平台零编译离线分享包
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const argv = process.argv.slice(2);
function getArg(flag, fallback) {
  const idx = argv.indexOf(flag);
  return idx >= 0 && argv[idx + 1] ? path.resolve(argv[idx + 1]) : fallback;
}
const official = path.join(ROOT, 'release');
const share = path.join(ROOT, '分享版');
const types = ['Windows-绿色分享版', 'macOS-离线分享版', '应用与源码'];
const from = getArg('--publish-from');
const build = getArg('--publish-build');
for (let i = 0; i < argv.length; i += 2) {
  if (!['--out', '--exe', '--publish-from', '--publish-build'].includes(argv[i]) ||
      !argv[i+1] || argv[i+1].startsWith('--') || argv.indexOf(argv[i]) !== i ||
      ((from || build) && argv.length !== 2)) throw new Error('请检查打包参数：' + argv[i]);
}
const RELEASE_DIR = getArg('--out', official);
const WIN_EXE_PATH = getArg('--exe', path.join(from || build || RELEASE_DIR, 'Forestime.exe'));
const publish = !path.relative(official, RELEASE_DIR);
if (publish && argv.includes('--exe') && path.relative(path.join(official, 'Forestime.exe'), WIN_EXE_PATH)) {
  throw new Error('候选程序请配合 --out 指定独立目录');
}
if (!path.relative(share, RELEASE_DIR)) throw new Error('分享版目录由正式发布管理，请勿用 --out 直接写入');
const WEB_STAGE = path.join(ROOT, 'web-share', 'dist');

// 零依赖标准 ZIP 写入器，支持 UTF-8 文件名与 Unix 0755 可执行权限位（让 macOS 解压后直接双击运行 .command）
const CRC = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeZip(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

  for (const e of entries) {
    const name = e.name.replace(/\\/g, '/');
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data, 'utf8');
    const storeOnly = e.store || raw.length === 0;
    const comp = storeOnly ? raw : zlib.deflateRawSync(raw, { level: 6 });
    const method = storeOnly ? 0 : 8;
    const crc = crc32(raw);
    const mode = e.exec ? 0o100755 : 0o100644;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    localParts.push(local, nameBuf, comp);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // Unix made-by so macOS respects 0755
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE((mode << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cd, eocd]);
}

// --- 1. 生成干净的 Windows 绿色分享包 ---
// 仅打包已审查清单。源码目录下的临时文件和额外脚本不参与分发。
const releaseFiles = fs.readFileSync(path.join(ROOT,'tools','release-files.txt'),'utf8').trim().split(/\r?\n/);
const readable = new Set(releaseFiles);
if(readable.size!==releaseFiles.length || !readable.has('LICENSE') || !readable.has('tools/release-files.txt')) throw new Error('发布清单不完整');
for(const name of releaseFiles) {
  if(!name || name.includes('\\') || name.includes(':') || name.split('/').some(part=>!part||part==='..'||part==='.') ||
      /(?:^|\/)(?:data|community-data|community-web-data|signing|release|logs|node_modules|\.git|\.env[^/]*)(?:\/|$)|\.(?:exe|apk|ipa|pass|dpapi|jsonl|bak|secret|p12|protected|enabled|key|pem|jks|pfx|log|zip|bundle)$/i.test(name))
    throw new Error('清单含不允许的路径');
  const file=path.join(ROOT,name);
  if(!fs.lstatSync(file).isFile() || path.relative(fs.realpathSync(ROOT),fs.realpathSync(file)).split(path.sep).join('/')!==name)
    throw new Error('只可分发项目中的常规文件');
}
const winExe = WIN_EXE_PATH;
if (!fs.existsSync(winExe)) throw new Error('未找到目标程序：' + winExe + '，请先执行 Build.ps1 或通过 --exe 指定');
const exe = fs.readFileSync(winExe);
const sha = data => createHash('sha256').update(data).digest('hex').toUpperCase();
const version = publish ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
  '[Diagnostics.FileVersionInfo]::GetVersionInfo($env:FOREST_PACKAGE_EXE).FileVersion'],
  { windowsHide: true, encoding: 'utf8', env: { ...process.env, FOREST_PACKAGE_EXE: winExe } }).trim() : '';
if (publish && !/^\d+\.\d+\.\d+\.\d+$/.test(version)) throw new Error('无法读取正式程序版本');
const tag = 'v' + version.replace(/^(\d+\.\d+\.\d+)\.0$/, '$1');
const prefix = 'Forestime-Community-' + (publish ? tag + '-' : '');
if (from) {
  // 已通过独立验收的包直接按原始字节发布，不重新压缩。
  const report = JSON.parse(fs.readFileSync(path.join(from, 'pack-report.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (report.tag !== tag || report.candidateExe.version !== version || report.candidateExe.sha256 !== sha(exe) ||
      report.roundtrip?.passed !== true || report.roundtrip.unpackedCandidateSha256 !== sha(exe) ||
      report.packages.windowsShare.embeddedExeSha256 !== sha(exe)) throw new Error('验收结果或程序版本不匹配');
  const packs = ['windowsShare', 'macShare', 'sourceAndApp'].map((key, i) => {
    const info = report.packages[key];
    if (info.fileName !== prefix + types[i] + '.zip') throw new Error('包名不匹配：' + key);
    const data = fs.readFileSync(path.join(from, info.fileName));
    if (info.sha256 !== sha(data)) throw new Error('压缩包校验失败：' + key);
    return data;
  });
  install(packs);
} else {
  if (publish && !fs.readFileSync(path.join(ROOT, 'src/AssemblyInfo.cs'), 'utf8').includes('AssemblyFileVersion("' + version + '")')) {
    throw new Error('源码与程序版本不同，请先运行 Build.ps1');
  }
  generate();
}

function generate() {
  const sourceInfo = [
    '• 项目原创内容采用 Mozilla Public License 2.0，允许商用、修改和转售。详见 LICENSE、THIRD_PARTY_NOTICES.md 和 PRIVACY.md。',
    '• 正式版对应源码 / Corresponding source for the official release',
    publish ? '  https://github.com/laginae/forestime-community/releases/download/community-' + tag + '/' + prefix + 'source.zip' : '  https://github.com/laginae/forestime-community/releases',
    '• 本地构建可使用同一构建附带的 ' + prefix + types[2] + '.zip。'
  ];
  const winPortableBat = [
    '@echo off',
    'chcp 65001 >nul',
    'set "APP_DIR=%~dp0"',
    'start "" "%APP_DIR%Forestime.exe" --data-dir "%APP_DIR%community-data"',
    ''
  ].join('\r\n');

  const winReadme = [
    'Forestime Community · Windows 绿色分享版',
    '========================================',
    '',
    '【直接运行】',
    '1. 双击根目录 Forestime.exe 即可使用（个人数据保存在当前 Windows 账户的 %LOCALAPPDATA%\\ForestimeCommunity）。',
    '2. 如需将所有数据保存在本文件夹内，请双击「便携模式启动.bat」（数据保存在同级 community-data 文件夹）。',
    '3. 运行环境：Windows 10 / 11（自带 .NET Framework 4.8；三维林间漫步依赖系统 Edge WebView2 运行时）。',
    '',
    '【社区版 v1.44】',
    ...sourceInfo,
    '• 月历可回顾树牌。漫步 → 绘卷 → 林间问道，可读《无相颂》、阳明案头书信与摘句。外观里可切换英文、分别配置声音。',
    '• 文字、转写和语音均为可选服务，可能计费。跨版本迁移不会沿用其他版的密钥。',
    '【核心亮点】',
    '• 「绘卷 → 穿越异境」可预览并安装数据地图。右键迷你窗选择桌宠。扩展示例在 extensions 目录。',
    '• 「更多 → 同景四季」可对照同一机位。到木屋点「本周成林」查看、装订或寄信。',
    '• 「回看 → 飞过本周」可按项目看新树。伙伴可以引路。自然笔记支持重访与书架陈列，木屋书房能保存三套布置。',
    '• 社区桌面版不启用个人跟练动作。',
    '• 专注计时：短/长休息交替周期（每完成 2 轮 ≥15 分钟有效专注进入长休息）、延时上限与次数提醒、长休息森林小签。',
    '• 三维林间漫步（十大区域开放世界 · 2D 开放世界绘卷 · 五模飞行 · 21 处秘境与地标）：',
    '  - 十大连通开放区域：晨曦山谷、樱花湖畔、幽深竹海、金秋高原、雪山温泉、海滨小镇、萤火湿地、云上群岛、地下世界与古老遗迹，河网与山路桥梁串联山海，雪峰/古塔登高可远眺湖泊、海角灯塔与木屋。',
    '  - 「光景」支持 4 档画质（极致省电 / 均衡自动调速 / 精美 / 电影）与 6 档天气氛围（含雨后彩虹水洼），呈现光束、树影、银河、七层生态植被与游动锦鲤。',
    '  - 深度旅人定制（三维预览置顶固定、三页签分栏，含身高/体型/古风长袍/探险服/四款翼型，仅本机保存）；底栏常驻「动作 (X)」触发 7 种林间动作，更多菜单含 7 条自动运镜路线（含山海全景巡游，单击或按任意键结束）。',
    '  - 按 M 或点「绘卷」打开 2D 开放世界大地图，支持十大区域一键跳转、风铃传送 / 飞抵上空 / 自设 3 处全区域与日期锚定归途风铃。',
    '  - 按 1～6 使用随身行囊：1 暖光提灯、2 寻光清风罗盘、3 随身观景镜、4 林间陶笛(ZXCVB)、5 折纸滑翔机、6 随地茶席。',
    '  - 按 F 展翼起飞/降落，空中模式栏或 [ / ] 切换自由 / 滑翔 / 御风 / 御剑 / 巡游五种飞行模式；P 巡航，O 俯瞰，U 斜俯视，Q 轻晃树枝/打水漂，L 夜放河灯/孔明灯，K 无字留影，Shift+K 林间明信片。',
    '  - 明信片默认仅包含日期与光景（累计棵数与当前格言默认关闭，可在「光景」中按需勾选；预览模式强制隐藏个人字段）。',
    '  - 「足迹 → 这一周长出的林径」支持秒级工时即时更新，空林与断网均可正常使用。',
    '• 项目森林、树木生长与时光回溯（v1.29）：',
    '  - 零打扰项目记录：全新安装默认 0 项目且可完全隐藏入口；支持定时/补记/批量归属、跨轮多项目共同培育统计与本地只读导出。项目资料仅留本机，默认不进入云同步、AI 总结或迁移包（导出迁移包时可按需勾选包含项目）。',
    '  - 按日树木生长与满额前陶盆：每棵树按种植自然日呈现「初植 / 抽枝 / 展冠 / 成荫」4 阶段生长，入口陶盆柔和展示距下一棵树余量，绝不改变树木坐标。',
    '  - 漫步顶栏「回看」：按日期滑动/播放回望林地成长、按项目高亮共同培育双环与查看树牌明细；「光景」提供独立回退开关。',
    '• 木屋书房、个性布置、项目沙盘与桌面手账（v1.30）：',
    '  - 0 棵树即可推门进入林间木屋，窗角新增实木书房工作区；支持「晨光原木 / 雨夜书房 / 竹影清斋」3 套协调主题与 6 个精雕槽位布置（实时 3D 预览、撤销/重做、应用/取消/恢复推荐），所有本地布置与里程碑保存在独立 home-state.json 中，默认绝不进入云同步、AI 提示词或普通迁移包。',
    '  - 桌面三大固定互动：项目林桌（只读沙盘，支持周/月切换、按月钻取、共育双环、本周参与计数与 12 分钟零树日记录，一键跳往林间真实树木并可一键返回书桌）、桌面手账（默认合上，每次仅显「今天最重要的事」或「未完成计划」之一，联动原生手账与下轮预设编辑器）、木质进度架（支持快速插签、原生改名、删除与一步撤销）。',
    '  - 留影与明信片默认开启拍照隐私脱敏（自动合起手账并隐藏项目/里程碑文字）。',
    '• 动物生态与宠物陪伴（v1.31）：',
    '  - 壁炉边橘猫升级为全场唯一伙伴（开启时仅 1 只，关闭或安静模式即完全隐藏并停声），支持炉边蜷睡/醒来/伸懒腰/跃上窗沿看雨/轻抚呼噜/林径伴行与单列过桥避让/门廊按需呼唤/起飞与传送安全等待。',
    '  - 木屋门外梅花鹿礼貌避让、山雀枝头与门廊栖息、松鼠树干觅食；每日首次观察记入纸质自然笔记（纯观察记录，不加任何工时/树数/奖章，无饥饿/死亡/离线惩罚）。',
    '  - 一键安静模式与室内爪垫/室外落叶独立微声（防齐鸣与提醒/跟练/阅读自动避让，不改系统音量）；伙伴昵称与自然笔记仅留本机 home-state.json，默认绝不进入云同步、AI 或普通迁移包。',
    '• 东方山水、临水书院与记忆系统（v1.32）：',
    '  - 幽深竹海一侧新增独立临水书院微景（青石竹径 + 路边石刻题名 + 水榭单卡静览 + 临水书院案头主动回忆），绘卷地图支持一键「直达书院」与清晰「返回木屋」，原 12 处秘境、9 处地标与 6 条运镜路线完全不变；「山水风格」提供独立本地开关。',
    '  - 完整保留《坛经无相颂 · 般若品》《坛经无相颂 · 疑问品》与《阳明选读》，增补 4 首可核查底本的《山林清读》，严格区分原文、版本底本、异文说明与现代释义；改写卡片永不被版本更新覆盖。',
    '  - 书院案头支持「读原文 → 遮住下一句 → 自己回想 → 揭晓 → 自评」与温和间隔复习（1/3/7/14 天，默认每日 5 张可关闭，支持一步撤回），进入书院阅读时橘猫安静在檐下石台等候；与迷你悬浮窗共享收藏与显式「书院续读 / 在迷你窗继续此卡」接续，绝不改写计时任务、标签、三行日志或轮播偏好；自定义卡片与复习记录仅留本机 home-state.json。',
    '• 休息中点漫步，可直接窗边静赏或看本轮成果。地标数字能展开，飞行按 U 或 O 俯瞰。',
    '• 树牌可记住一棵树，从回看重访。旧树按日定位。打开纪念庭院可欣赏当天种的树。',
    '• 轻度休闲互动 · 泛舟、观鱼轻钓与林间骑行',
    '  - 樱花湖畔静湾木码头可登舟泛湖（单人划桨与静水自动漫游双模式、水纹尾迹与星光倒影，冰封水域自动提示静候解冻，随时零延迟回岸）；近岸木栈台支持「纯观鱼」与「轻抛竿」双模式（纯自然静赏记录，零奖章、零倒计时催促、零失败惩罚）。',
    '  - 山谷主干道石铺车棚支持跨上复古单车林间骑行（单手把顺滑跟随道路曲率、轻按清脆车铃、低耗帧率稳态与减弱动态开关）；泛舟、观鱼与骑行开启时橘猫在码头/栈台/车棚干地安静守候，退出即回到干地并同步归位。',
    '  - 休息结束提醒拥有绝对最高优先级（任何活动均立即无阻塞让位于休息结束提示）；活动偏好与静赏图鉴仅保存在本机 home-state.json，默认绝不进入云同步、AI 提示词或普通迁移包。',
    '• 在「林间小憩」查看休息提示或大字倒计时。动作示范尚待专业复核，暂未开放。',
    '',
    '【升级与无损回退】',
    '• 首次写入漫游偏好前会留存 upgrade-backups\\before-1.33 快照。旧版可能无法显示较新的书院和漫游记录。',
    '• 升级前建议保留旧版 Forestime.exe 副本，或先在「月历 → 复盘日志 → 数据管理 → 导出迁移包」导出 .zip 备份。',
    '• 新旧版本 state.json 与 three-lines.json 保持向后兼容（旅人进阶造型、飞行模式偏好与收藏视角仅留在本机）；如需回退，从托盘退出森时并运行旧版 Forestime.exe 即可。',
    '',
    '【如何导入旧数据 / 跨设备迁移（支持 Windows ⇄ macOS 互通）】',
    '1. 导出：在旧版森时点击「月历 → 复盘日志 → 数据管理 → 导出迁移包」，得到 .zip 文件。',
    '2. 导入：在新版或分享版中点击「月历 → 复盘日志 → 数据管理 → 导入数据…」，选择 .zip 迁移包或旧版 state.json。',
    '   * 导入前会自动将本机现有数据完整备份到 import-backups 目录，不会丢失记录；导入后自动重启载入全部树林、日志与 3D 探索进度。',
    '   * Windows 导出的迁移包默认不包含项目资料（可在导出对话框按需勾选包含）、本机加密的 API 密钥、坚果云密码，以及仅本机保存的旅人进阶造型、飞行模式偏好与「喜欢的休息视角」，换电脑后按需重设即可。',
    '',
    '【源码与第三方许可】',
    '• 随包附带 licenses/ 目录（Three.js MIT 许可、Microsoft Edge WebView2 许可与声明、自然环境音 CC0 录音出处）。',
    ''
  ].join('\r\n');

  const winPrefix = prefix + types[0] + '/';
  const examples=['LICENSE','THIRD_PARTY_NOTICES.md','PRIVACY.md','SECURITY.md','CHANGELOG.md','extensions/README.md','extensions/spirits/iris.json','extensions/worlds/tea.json'];
  const winZipPath = path.join(RELEASE_DIR, 'Forestime-Community-Windows-绿色分享版.zip');
  const winEntries = [
    { name: winPrefix + 'Forestime.exe', data: exe, store: false },
    { name: winPrefix + '便携模式启动.bat', data: Buffer.from(winPortableBat, 'utf8') },
    { name: winPrefix + '使用与迁移说明.txt', data: Buffer.from(winReadme, 'utf8') }
  ];
  for (const [srcRel, dstRel] of [
    ['新手指南.md', '新手指南.md'],
    ['使用说明.txt', '使用说明.txt'],
    ['vendor/three/LICENSE', 'licenses/three-LICENSE.txt'],
    ['vendor/webview2/LICENSE.txt', 'licenses/webview2-LICENSE.txt'],
    ['vendor/webview2/NOTICE.txt', 'licenses/webview2-NOTICE.txt'],
    ['assets/ambience/CREDITS.txt', 'licenses/ambience-CREDITS.txt']
  ]) {
    const full = path.join(ROOT, srcRel);
    winEntries.push({ name: winPrefix + dstRel, data: fs.readFileSync(full) });
  }

  for(const file of examples)winEntries.push({name:winPrefix+file,data:fs.readFileSync(path.join(ROOT,file))});
  // --- 2. 组装并生成零编译 macOS / 跨平台离线分享包 ---
  const macCommand = [
    '#!/bin/bash',
    'DIR="$(cd "$(dirname "$0")" && pwd)"',
    'cd "$DIR" || exit 1',
    '',
    'find_python() {',
    '  for p in /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do',
    '    if [ -x "$p" ]; then echo "$p"; return 0; fi',
    '  done',
    '  if xcode-select -p >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then',
    '    command -v python3; return 0',
    '  fi',
    '  return 1',
    '}',
    '',
    'find_node() {',
    '  for n in /opt/homebrew/bin/node /usr/local/bin/node; do',
    '    if [ -x "$n" ]; then echo "$n"; return 0; fi',
    '  done',
    '  if command -v node >/dev/null 2>&1; then command -v node; return 0; fi',
    '  return 1',
    '}',
    '',
    'PY="$(find_python)"',
    'if [ -n "$PY" ]; then',
    '  exec "$PY" "$DIR/app/server.py"',
    'fi',
    '',
    'NODE="$(find_node)"',
    'if [ -n "$NODE" ]; then',
    '  exec "$NODE" "$DIR/app/server.mjs"',
    'fi',
    '',
    'echo "============================================="',
    'echo "  Forestime Community · 离线分享版"',
    'echo "  当前 Mac 尚未安装 Python 3 或 Node.js 运行时。"',
    'echo "  任意安装其中之一即可立即双击使用（零编译）："',
    'echo "  方式 1：打开终端运行  xcode-select --install"',
    'echo "  方式 2：访问 https://www.python.org 或 https://nodejs.org 下载安装"',
    'echo "============================================="',
    'read -r -p "按回车键关闭窗口..." _',
    ''
  ].join('\n');

  const macWinBat = [
    '@echo off',
    'chcp 65001 >nul',
    'cd /d "%~dp0"',
    'where node >nul 2>&1 && (node "app\\server.mjs" & goto :eof)',
    'py -3 --version >nul 2>&1 && (py -3 "app\\server.py" & goto :eof)',
    'python --version >nul 2>&1 && (python "app\\server.py" & goto :eof)',
    'echo 请先安装 Node.js 或 Python 3，或直接使用 Windows 原生绿色分享版 Forestime.exe。',
    'pause',
    ''
  ].join('\r\n');

  const macReadme = [
    'Forestime Community · macOS / 跨平台零编译离线分享版',
    '================================================',
    '',
    '【社区版】',
    ...sourceInfo,
    '• 浏览器版可离线读碑和书信。设置 → 界面语言可切换英文。升级前先导出原有网页资料，新版默认使用独立目录。',
    '【macOS 启动方式】',
    '1. 解压整个文件夹到任意位置（如「桌面」或「文稿」）。',
    '2. 双击「双击启动-macOS.command」即可自动在 Safari / Chrome 打开森时，全程 100% 本地离线运行。',
    '   * 若 macOS 首次提示“无法打开，因为来自身份不明的开发者”：',
    '     请右键点击「双击启动-macOS.command」→ 选择「打开」→ 再次点「打开」即可放行（或到「系统设置 → 隐私与安全性」点「仍要打开」）。',
    '3. 关闭终端窗口即可退出森时，所有记录都已实时保存在本文件夹内的 community-web-data/ 目录中。',
    '',
    '【Windows 也可以运行此版】',
    '• 双击「双击启动-Windows浏览器版.bat」即可在浏览器体验同款离线版本。',
    '',
    '【Windows ⇄ macOS 数据无缝互导】',
    '1. 从 Windows 导入到 Mac：',
    '   • 在 Windows 版森时点「月历 → 复盘日志 → 数据管理 → 导出迁移包」，得到 .zip 文件（或直接拷贝 %LOCALAPPDATA%\\ForestimeCommunity\\state.json）。',
    '   • 在 Mac 分享版点顶栏「迁移与设置 → 选择迁移包 (.zip) 或 state.json 导入…」，核对树数/日志/秘境后点「确认导入」。',
    '2. 从 Mac 导回 Windows：',
    '   • 在 Mac 分享版点「迁移与设置 → 导出完整迁移包 (.zip)」（默认不含项目资料，按需勾选后可保留支持的项目字段）。',
    '   • 在 Windows 版点「月历 → 复盘日志 → 数据管理 → 导入数据…」，选择该 .zip 即可导入工时、树林、三行日志、21 处秘境与开放世界地标印章、四季拾遗与归途风铃！',
    '',
    '【离线浏览器版能力说明】',
    '• 「回看 → 飞过本周」可按项目看新树。伙伴可以引路。自然笔记支持重访与书架陈列，木屋书房能保存三套布置。',
    '• 休息时进入窗边静赏。树牌可记住本机书签和预览纪念庭院。缺少来源时仅按日期重访。',
    '• 支持轻度休闲互动（v1.33）：樱花湖畔木码头泛舟（手划/自动漫游，冰封自动退让）、近岸木栈台观鱼与轻钓（纯观鱼/轻抛竿，零倒计时与失败惩罚）、山谷车棚林间单车骑行（清脆车铃、独立减弱动态与随时回干地）；活动期间橘猫于干地安静等候，休息结束提醒绝对优先让位；偏好与静赏图鉴仅保存在本机 home-state.json，默认绝不含于迁移包。',
    '• 支持东方山水、临水书院三层阅读空间（石刻题名 / 水榭单卡静览 / 案头遮句主动回忆与 1/3/7/14 天温和间隔复习、一步撤回、独立山水开关与「直达书院 / 返回木屋」），阅读收藏与复习记录仅保存在本机 home-state.json，默认不含于迁移包。',
    '• 支持橘猫伙伴陪伴（陪我/自己玩/回窝/门廊呼唤/一键安静模式/书院檐下安静等候）、林间动物生态（门外小鹿礼貌避让/山雀/松鼠）与纸质自然笔记离线保存；伙伴昵称与自然笔记仅保存在本机 home-state.json，默认不含于迁移包。',
    '• 支持木屋书房 3 套主题与 6 槽位离线布置、项目林桌只读沙盘、桌面手账、木质进度架及 home-state.json 无损读写与高版本只读保护；导出迁移包默认不包含项目资料与木屋/伙伴扩展，可在迁移页按需勾选。',
    '• 支持按日树木生长（初植/抽枝/展冠/成荫）与 3D 时光回溯。',
    '• 当导入包含完整精确时间片（Work.Timeline.Spans）且含项目资料的 Windows 迁移包时，支持按项目只读筛选；若来源数据未包含完整项目时间片，则自动降级为「仅按日回看」，绝不虚构项目归属，且导入/保存/导出全程无损保留原有项目字段。',
    '• 社区版不启用休息跟练，普通休息与林间漫步照常完整可用。',
    '',
    '【3D 林间漫步快捷操作】',
    '• 十大区域开放世界：晨曦山谷、樱花湖畔、幽深竹海、金秋高原、雪山温泉、海滨小镇、萤火湿地、云上群岛、地下世界、古老遗迹，步行/飞行自由往返',
    '• W A S D 行走 · Shift 疾走 · 拖动鼠标转向 · F 展翼起飞/降落（[ / ] 或飞行中按 X 切换自由/滑翔/御风/御剑/巡游 5 种飞行模式，P 巡航，O 俯瞰，U 斜俯视） · V 切换第一/第三人称',
    '• 「光景」支持 4 档画质（极致省电/均衡/精美/电影）与 6 档天气氛围（含雨后彩虹）；底栏「动作 (X)」触发 7 种林间动作，更多菜单提供 7 条自动运镜路线（含山海全景巡游）',
    '• M 打开《森时山谷绘卷 · 开放世界》2D 大地图，支持十大区域一键跳转与风铃传送 · 1～6 随身行囊（1 提灯 / 2 罗盘 / 3 观景镜 / 4 陶笛 Z X C V B / 5 折纸滑翔机 / 6 随地茶席）',
    '• Q 轻晃树枝或打水漂 · L 夜晚放河灯或孔明灯 · K 保存纯画面留影 · Shift+K 生成林间明信片（更多图文说明见同目录《新手指南.md》）',
    ''
  ].join('\n');

  // 同步准备一份可本地直接运行校验的 web-share/dist 目录，同时打入 macOS 分享包 zip
  const macEntries = [];
  const macPrefix = prefix + types[1] + '/';
  const addMacFile = (relPath, data, opts = {}) => {
    const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const stageFile = path.join(WEB_STAGE, relPath);
    if (!build) {
      fs.mkdirSync(path.dirname(stageFile), { recursive: true });
      fs.writeFileSync(stageFile, buf);
    }
    macEntries.push({ name: macPrefix + relPath.replace(/\\/g, '/'), data: buf, ...opts });
  };

  addMacFile('双击启动-macOS.command', macCommand, { exec: true });
  addMacFile('双击启动-Windows浏览器版.bat', macWinBat);
  addMacFile('使用与数据迁移说明.txt', macReadme);
  for(const file of examples)addMacFile(file,fs.readFileSync(path.join(ROOT,file)));
  if (fs.existsSync(path.join(ROOT, '新手指南.md'))) {
    addMacFile('新手指南.md', fs.readFileSync(path.join(ROOT, '新手指南.md')));
  }
  addMacFile('community-web-data/.keep', '');

  for (const f of ['server.py', 'server.mjs', 'index.html', 'style.css', 'app.js']) {
    const src = path.join(ROOT, 'web-share', 'app', f);
    let data = fs.readFileSync(src);
    if (f === 'server.py' || f === 'server.mjs') {
      data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    }
    addMacFile('app/' + f, data, { exec: f === 'server.py' });
  }

  // 注入 bridge.js 到 walk/index.html（不改动 src/walk 原始文件）
  const rawWalkHtml = fs.readFileSync(path.join(ROOT, 'src', 'walk', 'index.html'), 'utf8');
  const walkScriptTag = '<script type="module" src="walk.js"></script>';
  if (!rawWalkHtml.includes(walkScriptTag)) {
    throw new Error('src/walk/index.html 缺少 walk.js 模块标签，无法注入 bridge.js');
  }
  const bridgedWalkHtml = rawWalkHtml.replace(
    walkScriptTag,
    '<script src="bridge.js"></script>\n  <script type="module" src="walk.js"></script>'
  );
  addMacFile('app/walk/index.html', bridgedWalkHtml);
  addMacFile('app/walk/bridge.js', fs.readFileSync(path.join(ROOT, 'web-share', 'app', 'walk-bridge.js')));

  const walkSrcDir = path.join(ROOT, 'src', 'walk');
  for (const reqFile of ['sages.js','sages.css','sageart.js','sageinscriptions.js','sagereadings.js','walklang.js','openworld.js', 'regions.js', 'growth.js', 'grove.js', 'replay.js', 'groveview.js', 'grovepanel.js', 'coachrig.js', 'coachclips.js', 'coach.js', 'modehub.js', 'home.js', 'study.js', 'petmotion.js', 'companion.js', 'ecology.js', 'shanshui.js', 'academy.js', 'leisurenav.js', 'watercraft.js', 'angling.js', 'cycling.js', 'leisureui.js', 'treegarden.js', 'treejourney.js']) {
    if (!fs.existsSync(path.join(walkSrcDir, reqFile))) {
      throw new Error('缺少林间漫步模块：src/walk/' + reqFile);
    }
  }
  for (const file of fs.readdirSync(walkSrcDir).sort()) {
    if (file === 'index.html' || file.startsWith('.') || !readable.has('src/walk/'+file)) continue;
    if (file.endsWith('.js') || file.endsWith('.css')) {
      addMacFile('app/walk/' + file, fs.readFileSync(path.join(walkSrcDir, file)));
    }
  }
  for (const file of ['three.module.min.js', 'three.core.min.js', 'LICENSE']) {
    addMacFile('app/walk/' + file, fs.readFileSync(path.join(ROOT, 'vendor', 'three', file)));
  }
  for (const file of ['wind.ogg', 'birds.ogg', 'insects.ogg', 'hearth.ogg', 'rain.ogg', 'piano.ogg', 'brook.ogg', 'waves.ogg', 'CREDITS.txt']) {
    addMacFile('app/walk/' + file, fs.readFileSync(path.join(ROOT, 'assets', 'ambience', file)), { store: file.endsWith('.ogg') });
  }
  for (const [srcRel, dstRel] of [
    ['vendor/three/LICENSE', 'licenses/three-LICENSE.txt'],
    ['assets/ambience/CREDITS.txt', 'licenses/ambience-CREDITS.txt']
  ]) {
    const full = path.join(ROOT, srcRel);
    if (fs.existsSync(full)) addMacFile(dstRel, fs.readFileSync(full));
  }

  const macZipPath = path.join(RELEASE_DIR, 'Forestime-Community-macOS-离线分享版.zip');
  if (publish) {
    install([makeZip(winEntries), makeZip(macEntries), sourcePackage()]);
  } else {
    fs.mkdirSync(RELEASE_DIR, { recursive: true });
    fs.writeFileSync(winZipPath, makeZip(winEntries));
    fs.writeFileSync(macZipPath, makeZip(macEntries));
    console.log('Built:', winZipPath, macZipPath);
  }
}

// 只读取构建材料和文档引用的配图，不递归收集工程、运行数据或验收目录。
function sourcePackage() {
  const files = releaseFiles;
  const base = prefix + types[2] + '/';
  const entries = [...files].map(rel => {
    const src = path.join(ROOT, rel);
    if (path.relative(ROOT, fs.realpathSync(src)).split(path.sep).join('/') !== rel) throw new Error('异常源码路径：' + rel);
    return { name: base + rel, data: fs.readFileSync(src), exec: rel.endsWith('/server.py'), store: /\.(ogg|png)$/i.test(rel) };
  });
  entries.push({ name: base + 'candidate/Forestime.exe', data: exe });
  return makeZip(entries);
}

// 在同一卷暂存并校验，失败时恢复原文件。只管理三个约定包名，保留用户其他文件。
function install(packs) {
  for (const dir of [official, share]) {
    fs.mkdirSync(dir, { recursive: true });
    if (fs.lstatSync(dir).isSymbolicLink()) throw new Error('发布目录不能是链接：' + dir);
  }
  const outputs = new Map(packs.map((data, i) => [path.join(share, prefix + types[i] + '.zip'), data]));
  for (let i = 0; i < 2; i++) outputs.set(path.join(official, 'Forestime-Community-' + types[i] + '.zip'), packs[i]);
  const live = path.join(official, 'Forestime.exe');
  if (from || build) outputs.set(live, exe);
  const stage = path.join(ROOT, '.forestime-publishing');
  fs.mkdirSync(stage); // 互斥，同一时间只允许一次发布
  const backups = [], written = [];
  let keep = false;
  try {
    if (!from && !build && sha(fs.readFileSync(live)) !== sha(exe)) throw new Error('打包期间程序已变化');
    const queue = [];
    for (const [target, data] of outputs) {
      if (fs.existsSync(target)) {
        if (!fs.lstatSync(target).isFile()) throw new Error('目标不是普通文件：' + target);
        if (sha(fs.readFileSync(target)) === sha(data)) continue;
      }
      const tmp = path.join(stage, 'new-' + queue.length);
      fs.writeFileSync(tmp, data);
      if (sha(fs.readFileSync(tmp)) !== sha(data)) throw new Error('写入校验失败：' + target);
      queue.push([target, tmp]);
    }
    const old = fs.readdirSync(share, { withFileTypes: true })
      .filter(f => f.isFile() && /^Forestime-Community-v\d+\.\d+\.\d+(?:\.\d+)?-(Windows-绿色分享版|macOS-离线分享版|应用与源码)\.zip$/.test(f.name))
      .map(f => path.join(share, f.name)).filter(file => !outputs.has(file));
    for (const target of [...old, ...queue.map(([file]) => file)]) {
      if (!fs.existsSync(target)) continue;
      const bak = path.join(stage, 'old-' + backups.length);
      fs.renameSync(target, bak);
      backups.push([target, bak]);
    }
    for (const [target, tmp] of queue) {
      fs.renameSync(tmp, target);
      written.push(target);
    }
    for (const [file, data] of outputs) {
      if (sha(fs.readFileSync(file)) !== sha(data)) throw new Error('发布后校验失败：' + file);
    }
  } catch (error) {
    try {
      for (const file of written.reverse()) fs.unlinkSync(file);
      for (const [file, bak] of backups.reverse()) fs.renameSync(bak, file);
    } catch (rollback) {
      keep = true;
      console.error('请保留恢复文件：', stage, rollback);
    }
    throw error;
  } finally {
    if (!keep) {
      for (const name of fs.readdirSync(stage)) {
        if (!/^(new|old)-\d+$/.test(name)) continue;
        const file = path.join(stage, name);
        try { fs.unlinkSync(file); }
        catch(error) {
          // Windows 允许已加载的旧映像改名，但可能不允许删除。只处理本次发布已备份的旧 EXE。
          if (!['EPERM','EBUSY','EACCES'].includes(error.code) || !backups.some(([original,bak])=>original===live&&bak===file)) throw error;
          const kept = path.join(ROOT, '.forestime-previous-' + Date.now() + '.bin');
          fs.renameSync(file,kept);
          console.warn('旧程序仍在使用，已保留备份。正常退出并重新打开森时后启用新版。',kept);
        }
      }
      fs.rmdirSync(stage);
    }
  }
  console.log('Forestime', tag, '已更新 Windows、macOS 及应用与源码三包：', share);
}
