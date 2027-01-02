<img src="docs/images/forestime.png" alt="Forestime" width="72" align="right">

# Forestime Community · v2.0.1

English · [简体中文](README.zh-CN.md) · [What's new](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Build and verify](docs/RELEASING.md)

**Plan the day. Grow a forest as you work.** Start with one task and a timer. Every 25 minutes of recorded focus adds a tree you can revisit, even offline.

**[Download for Windows](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows.zip)** · [Website and flight demo](https://laginae.github.io/forestime-community/?lang=en) · [v2.0.1 release notes](https://github.com/laginae/forestime-community/releases/tag/community-v2.0.1) · [SHA-256 checksums](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/SHA256SUMS.txt)

**Fixed in v2.0.1** · On Windows, OpenRouter report progress and the suggestions heading in new reports now show the selected model. Existing reports keep their original text.

Turn a quarterly goal into today’s next step. Start a timer from My plans, take a short movement break or fly to the future grove, then switch calendar views to compare what you planned with what you finished.

## Try one session

1. Extract the Windows archive and start Forestime.exe. Windows 10 or 11 and .NET Framework 4.8 are required. The 3D world and workout demos use WebView2. The Windows files are unsigned.
2. Pick a task in My plans, or set a countdown. Carry unfinished steps into the next round. Keep working counts only the extra time you explicitly start.
3. Compare plans with actual time on the calendar. Completed work and gratitude use the first entry of the *next* day's journal. Check what is visible before screen sharing.
4. Open the forest. Use M for the map, F for flight and J for the future grove. Five guides offer offline readings. Press Ctrl+K for commands and F1 for the local guide.

## Optional features

- The timer, planner, calendar and forest work without an account. Text services include MiMo, DeepSeek and OpenRouter. Save your own credential under AI reports → Connection. Check what you are sending and confirm the provider. Voice keys are separate. Online requests can incur charges.
- OpenRouter options are [GPT-5.4 mini](https://openrouter.ai/openai/gpt-5.4-mini), [Gemini 3.5 Flash Lite](https://openrouter.ai/google/gemini-3.5-flash-lite) and [Gemini 3.8 Flash](https://openrouter.ai/google/gemini-3.8-flash). Select a model explicitly. Its availability depends on the route and your account. If no compatible provider is available, the app stops without switching providers. Review automatic reports again after changing models.
- Open Community labs from F1 or Ctrl+K. Workouts and AI coaching are experimental. Opt in locally and restart the Community app. Demo timing is not proof of exercise. Baduanjin, Tai Chi and standing meditation can be inaccurate. Do not copy them exactly. Learn from qualified instructors and reliable instructional videos.
- Light is experimental. Open it from the header to preview settings. On a remote connection, adjust the local viewing device. Avoid using multiple dimmers at once. The optional Mac utility uses its own identifier, is ad hoc signed and not notarized. It has not been tested on a physical Mac.
- Windows, desktop browser and mobile editions have separate storage and features. Manual transfer is optional. Never share your working folder or personal backups. Read [security guidance](SECURITY.md).

## Packages

| Download | What you get |
|---|---|
| [Windows desktop](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows.zip) | Full app with Windows Light. Extract and open `Forestime.exe`. |
| [Desktop browser](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-desktop-web.zip) | Run locally with Node.js 20+ or Python 3.10+ for the timer, notes and forest. |
| [Mobile web](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-mobile-web.zip) | Serve `forestime-community/` on a dedicated HTTPS site. Keep the tab active for reminders. |
| [Source code](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-source.zip) | Windows, Android and iOS projects with build instructions. |
| [Windows with source](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-Windows-with-source.zip) | Launch `Windows/Forestime.exe`. Includes the matching source. |
| [Mac Light · Experimental](https://github.com/laginae/forestime-community/releases/download/community-v2.0.1/Forestime-Community-v2.0.1-macOS-Light-experimental.zip) | Standalone dimmer for Intel and Apple silicon. Ad hoc signed, unnotarized and untested on Mac hardware. |

The Windows files are unsigned. Verify the source and checksums, then extract to a new folder. The editions store records separately. You can transfer plans and workouts manually. No phone installer is included. See [mobile instructions](mobile/README.md).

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

Open the 3D forest. Press **M** for the map or **F** to fly. Visit the cabin for a look back at your week. At 12, 36, 72, 120 and 180 trees, earn a wooden token to visit a retreat of your choice. Kant’s study is one of the five destinations. Visiting leaves every tree standing. The inscriptions and letters are available offline.

<img src="docs/images/letter.jpg" alt="Reading a letter at the desk in the bamboo studio" width="760">

## Contributing

Build in a fresh directory. Run the inventory check before testing. See [releasing](docs/RELEASING.md) and [contributing](CONTRIBUTING.md). Use fictional fixtures only.

## License

Original Community code is under [MPL 2.0](LICENSE). Corresponding source is supplied in Forestime-Community-v2.0.1-source.zip. See [third-party notices](THIRD_PARTY_NOTICES.md).

- When distributing covered source files, including modifications, keep them under MPL 2.0 and preserve applicable notices. When distributing executables or minified scripts, make the corresponding covered source available to recipients and tell them how to get it.
- Independent files that contain no MPL-covered code can use other terms. Private changes and server-only use generally do not trigger distribution duties. Code delivered to a browser does. See the [Mozilla FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) and [third-party notices](THIRD_PARTY_NOTICES.md).
- Earlier versions keep their own terms. [1.44.0 RC1](https://github.com/laginae/forestime-community/blob/community-v1.44.0-rc.1/LICENSE) was released under Forestime Community License 1.0. [Commit 648f017](https://github.com/laginae/forestime-community/blob/648f01783bbfaa434d9d377cf32d35219df28a21/LICENSE) used version 1.1. Version 2.0.1 uses MPL 2.0.
