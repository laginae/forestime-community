<img src="docs/images/forestime.png" alt="Forestime leaf" width="76" align="right">

# Forestime Community

**Grow a forest you can walk through, 25 minutes at a time.**

English · [简体中文](README.zh-CN.md)　｜　[Product tour](https://laginae.github.io/forestime-community/?lang=en) · [Download for Windows](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows.zip) · [All downloads](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0)

Forestime is a local-first focus timer. Name a task, start a countdown or use the stopwatch. Each 25 minutes of focused work grows a tree. On your break, walk the paths, visit your cabin or take off above the treetops. The timer, journal and forest work offline without an account.

[![Flying over the spring valley in Forestime Community](docs/images/flight.gif)](https://laginae.github.io/forestime-community/?lang=en#flight)

[Watch the full flight in the product tour](https://laginae.github.io/forestime-community/?lang=en#flight) · [Silent MP4](docs/images/flight.mp4) · [Still image](docs/images/flight.jpg)

## Get started

**v1.44.0 stable**　Forestime Community is open source under the [Mozilla Public License 2.0](LICENSE) (MPL 2.0). The downloads and corresponding source below come from the same release tag. [Release notes](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0) · [SHA-256 checksums](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/SHA256SUMS.txt)

| Edition | Getting started |
| --- | --- |
| [Windows 10 / 11](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows.zip) | Extract the whole folder and open `Forestime.exe`. Requires .NET Framework 4.8. The 3D view uses WebView2. This build is unsigned. |
| [Desktop browser](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-desktop-web.zip) | Extract and run `python3 app/server.py` or `node app/server.mjs` in the folder. Keep the local server open. Tested on Windows with both servers. macOS hardware testing is pending. |
| [Mobile web preview](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-mobile-web.zip) | Host the included `forestime-community/` folder at the root of a dedicated HTTPS site. Keep the page in the foreground for reminders. |
| [v1.44.0 source](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip) | The corresponding source for this release, including desktop, web and mobile projects. |
| [Windows with source](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-Windows-with-source.zip) | The same Windows executable in `candidate/Forestime.exe`, plus the sources and build scripts. |
| [Android and iOS source](mobile/README.md) | Android 8+ and iOS 16+ projects are included. No production mobile installer is published. The iOS project still needs an Xcode build and device testing. |

To change the Windows interface language, choose **外观 → 界面语言 → English**. The pages below show the desktop browser edition with a sample garden project.

## One tree, two sessions

Suppose you have 15 minutes to sketch a garden path. Start a timer and write down the next step. Later, spend another 10 minutes choosing plants. The two sessions add up to one tree. You can pick your own session length.

<img src="docs/images/focus-en.jpg" alt="A 25-minute timer beside a two-step plan for a spring garden" width="760">

- **Plan and review.** Check off what you finished and leave the rest for the next round. On Windows, group work by project, compare planned and actual time, and use the calendar to trace a tree back to the sessions that grew it.
- **Keep a three-line journal.** Note one thing you’re grateful for, something you could improve, and the most important thing to do today.
- **Keep the timer nearby.** On Windows, switch to the mini timer or turn it into a small leaf or star companion.

<img src="docs/images/leaf.png" alt="Leaf companion" width="88"> <img src="docs/images/star.png" alt="Star companion" width="88">

## Take a walk

| Bamboo grove | Cherry bridge | Lighthouse island |
| --- | --- | --- |
| ![Autumn bamboo](docs/images/bamboospring-autumn.jpg) | ![Bridge at dawn](docs/images/sakurabridge-dawn.jpg) | ![An island at night](docs/images/beacon.jpg) |

Open the 3D forest. Press **M** for the map or **F** to fly. Visit the cabin for a look back at your week. At 12, 36, 72 and 120 trees, earn a wooden token to visit a retreat of your choice. Visiting leaves every tree standing. The inscriptions and letters are available offline.

<img src="docs/images/letter.jpg" alt="Reading a letter at the desk in the bamboo studio" width="760">

## Your data

Windows stores records under `%LOCALAPPDATA%\ForestimeCommunity`. Portable mode uses `community-data`. The desktop browser edition keeps its files in `community-web-data` beside the local server folder. Back up both profiles before importing records. An export may contain plain text.

Windows offers optional AI summaries and conversations, voice services and Nutstore sync. These require your own credentials and may incur charges. Review [what leaves your device](PRIVACY.md) before enabling them. Please report issues with sample records only. See [Security](SECURITY.md) for sensitive reports.

## Build and contribute

From the repository root in Windows PowerShell, build a local copy and run the core tests.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Build.ps1 -OutputDirectory qa/check -RunTests
.\qa\check\Forestime.exe
```

You can also build a map or a companion skin without compiling the app. Download the [source ZIP](https://github.com/laginae/forestime-community/releases/download/community-v1.44.0/Forestime-Community-v1.44.0-source.zip), open [the extension studio](tools/扩展工坊.html) locally and export your design as JSON before closing the page.

[Extension format](extensions/README.md) · [Contribution guide](CONTRIBUTING.md) · [Release checks](docs/RELEASING.md) · [User guide in Chinese](新手指南.md) · [Desktop reference in Chinese](桌面版参考.md)

## License

Forestime Community, including the [v1.44.0 release](https://github.com/laginae/forestime-community/releases/tag/community-v1.44.0), is open source under the [Mozilla Public License 2.0](LICENSE) (SPDX `MPL-2.0`). You may use, modify, sell and offer it as a commercial service without separate commercial permission from the maintainers.

- When distributing covered source files, including modifications, keep them under MPL 2.0 and preserve applicable notices. When distributing executables or minified scripts, make the corresponding covered source available to recipients and tell them how to get it.
- Independent files that contain no MPL-covered code can use other terms. Private changes and server-only use generally do not trigger distribution duties. Code delivered to a browser does. See the [Mozilla FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) and [third-party notices](THIRD_PARTY_NOTICES.md).
- Earlier versions keep their own terms. [1.44.0 RC1](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE) was released under Forestime Community License 1.0. [Commit 648f017](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE) used version 1.1. All default downloads above are for the MPL 2.0 release.

