// SPDX-License-Identifier: MPL-2.0
import AVFoundation
import Darwin
import UIKit
import UniformTypeIdentifiers
import UserNotifications
import WebKit

// 网页只可访问随包的 www。文档选择器永远不将本机路径交给页面。
final class ForestHost: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private weak var browser: WKWebView?
    private let bells = BellSchedule()
    private let speech = AVSpeechSynthesizer()
    private let launch = UUID().uuidString
    private let entry = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www")
    private var loaded = false
    private var pendingOpen: [String: Any]?
    private var fileOperation = false
    private var outgoing: URL?
    private let maxBytes = 16 * 1024 * 1024
    private var screenTicket: Int?
    private var expiry: Timer?
    private var previousIdle = false
    private var english = false

    // 只从系统已提供的 Apple 音色里挑选。先试首选地区，再找同语言的其他地区。
    private static func localVoice(english: Bool) -> AVSpeechSynthesisVoice? {
        let preferred = english ? "en-us" : "zh-cn"
        let language = english ? "en" : "zh"
        let available = AVSpeechSynthesisVoice.speechVoices().filter {
            $0.identifier.hasPrefix("com.apple.")
        }
        func tag(_ voice: AVSpeechSynthesisVoice) -> String {
            voice.language.lowercased().replacingOccurrences(of: "_", with: "-")
        }
        return available.first { tag($0) == preferred }
            ?? available.first { tag($0) == language || tag($0).hasPrefix(language + "-") }
    }

    override init() {
        super.init()
        bells.onError = { [weak self] message in self?.error(message) }
        speech.usesApplicationAudioSession = false
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(goingAway(_:)),
                           name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(routeChanged(_:)),
                           name: AVAudioSession.routeChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(audioInterrupted(_:)),
                           name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(resume(_:)),
                           name: UIApplication.significantTimeChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(resume(_:)),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(goingAway(_:)),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    func attach(_ view: WKWebView) {
        releasePracticeScreen()
        loaded = false
        browser = view
        guard let index = entry else {
            let error = UILabel(frame: view.bounds)
            error.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            error.textAlignment = .center
            error.numberOfLines = 0
            error.text = "找不到随包的 www/index.html\nMissing local app resources"
            view.addSubview(error)
            return
        }
        view.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
    }

    func detach(_ view: WKWebView) {
        guard view === browser else { return }
        releasePracticeScreen()
        speech.stopSpeaking(at: .immediate)
        loaded = false
        browser = nil
    }

    private func releasePracticeScreen() {
        expiry?.invalidate()
        expiry = nil
        guard screenTicket != nil else { return }
        UIApplication.shared.isIdleTimerDisabled = previousIdle
        screenTicket = nil
    }

    // 心跳只来自前台播放。页面异常停止时也能退出临时常亮。
    private func practiceScreen(_ args: [String: Any]) {
        guard let ticket = args["id"] as? Int, ticket > 0 else { return }
        guard args["active"] as? Bool == true else {
            if ticket == screenTicket { releasePracticeScreen() }
            return
        }
        guard loaded, UIApplication.shared.applicationState == .active, browser?.window?.isKeyWindow == true else {
            releasePracticeScreen()
            emit(["type":"activityScreen", "id":ticket, "active":false])
            return
        }
        if screenTicket == nil { previousIdle = UIApplication.shared.isIdleTimerDisabled }
        screenTicket = ticket
        UIApplication.shared.isIdleTimerDisabled = true
        expiry?.invalidate()
        expiry = Timer.scheduledTimer(withTimeInterval: 15, repeats: false) { [weak self] _ in
            guard let self = self, self.screenTicket == ticket else { return }
            self.releasePracticeScreen()
            self.emit(["type":"activityScreen", "id":ticket, "active":false])
        }
        emit(["type":"activityScreen", "id":ticket, "active":true])
    }

    private func trusted(_ url: URL?) -> Bool {
        guard let index = entry, let url = url, url.isFileURL, url.host == nil || url.host?.isEmpty == true || url.host == "localhost" else { return false }
        return url.standardizedFileURL.path == index.standardizedFileURL.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let local = webView === browser && navigationAction.targetFrame?.isMainFrame == true &&
                    trusted(navigationAction.request.url)
        decisionHandler(local ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === browser, trusted(webView.url) else { return }
        loaded = true
        status()
        deliverOpen()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard webView === browser else { return }
        speech.stopSpeaking(at: .immediate)
        attach(webView)
    }

    // 仅为本次 App 进程提供持续时钟；冷重启后由共享逻辑使用 UTC 截止时刻恢复。
    private func clock(_ kind: String) -> [String: Any] {
        var conversion = mach_timebase_info_data_t()
        mach_timebase_info(&conversion)
        let ms = Double(mach_continuous_time()) * Double(conversion.numer) /
            Double(max(1, conversion.denom)) / 1_000_000
        return ["type": kind, "platform": "ios", "exact": false,
                "now": Int(Date().timeIntervalSince1970 * 1000), "elapsed": Int(ms), "boot": launch]
    }

    private func emit(_ detail: [String: Any]) {
        guard loaded, let view = browser, trusted(view.url) else { return }
        // 参数独立编码。即使备份文件名含引号，也不会拼入 JavaScript 源码。
        view.callAsyncJavaScript(
            "window.dispatchEvent(new CustomEvent('forest-community-native', {detail:payload})); return true;",
            arguments: ["payload": detail], in: nil, in: .page, completionHandler: nil)
    }

    private func error(_ message: String) {
        emit(["type": "error", "message": message])
    }

    private func status() {
        UNUserNotificationCenter.current().getNotificationSettings { [weak self] settings in
            DispatchQueue.main.async {
                guard let self = self else { return }
                var message = self.clock("status")
                message["activityVoice"] = true
                message["activityScreen"] = true
                message["notifications"] = BellSchedule.authorized(settings)
                message["soundAllowed"] = settings.soundSetting == .enabled
                message["alertsAllowed"] = settings.alertSetting == .enabled
                self.emit(message)
            }
        }
    }

    @objc private func resume(_ notification: Notification) {
        emit(clock("resume"))
        status()
        bells.refresh()
    }

    @objc private func goingAway(_ notification: Notification) {
        releasePracticeScreen()
        speech.stopSpeaking(at: .immediate)
        emit(["type":"interrupt"])
    }

    @objc private func routeChanged(_ notification: Notification) {
        guard let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: raw),
              reason == .oldDeviceUnavailable || reason == .newDeviceAvailable else { return }
        DispatchQueue.main.async { [weak self] in self?.goingAway(notification) }
    }

    @objc private func audioInterrupted(_ notification: Notification) {
        guard let reason = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              reason == AVAudioSession.InterruptionType.began.rawValue else { return }
        DispatchQueue.main.async { [weak self] in self?.goingAway(notification) }
    }

    func openNotification(id: String, kind: String) {
        pendingOpen = ["type": "open", "id": id, "kind": kind]
        deliverOpen()
    }

    private func deliverOpen() {
        guard loaded, let value = pendingOpen else { return }
        pendingOpen = nil
        emit(value)
    }

    private func permission() {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            if settings.authorizationStatus == .notDetermined {
                center.requestAuthorization(options: [.alert, .sound]) { _, _ in
                    DispatchQueue.main.async {
                        self.status()
                        self.bells.refresh()
                    }
                }
            } else {
                DispatchQueue.main.async {
                    self.status()
                    if !BellSchedule.authorized(settings),
                       let url = URL(string: UIApplication.openSettingsURLString) {
                        UIApplication.shared.open(url)
                    } else {
                        self.bells.refresh()
                    }
                }
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "forestimeCommunity", message.frameInfo.isMainFrame,
              let view = browser, view === message.webView, trusted(view.url),
              trusted(message.frameInfo.request.url),
              let args = message.body as? [String: Any], let type = args["type"] as? String else { return }
        if let lang = args["en"] as? Bool { english = lang }
        switch type {
        case "schedule":
            guard let events = args["alarms"] as? [[String: Any]] else { return }
            if let lang = events.first?["en"] as? Bool { english = lang }
            bells.replace(events)
        case "status", "exact":
            status()
        case "permission":
            permission()
        case "channel":
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case "activityScreen":
            practiceScreen(args)
        case "test":
            bells.test(english: english)
        case "import":
            chooseFile()
        case "export":
            guard let name = args["name"] as? String, let data = args["base64"] as? String else { return }
            export(data, name: name)
        case "activityCue":
            guard let phrase = args["text"] as? String, Self.trainingCues.contains(phrase),
                  UIApplication.shared.applicationState == .active else { return }
            speech.stopSpeaking(at: .immediate)
            guard let voice = Self.localVoice(english: english) else {
                emit(["type":"activityVoice","available":false])
                return
            }
            let next = AVSpeechUtterance(string: phrase)
            next.voice = voice
            speech.speak(next)
        case "speak":
            guard let phrase = args["text"] as? String, !phrase.isEmpty, phrase.count <= 512,
                  UIApplication.shared.applicationState == .active else { return }
            speech.stopSpeaking(at: .immediate)
            let readEnglish = (args["readEnglish"] as? Bool) ?? english
            guard let voice = Self.localVoice(english: readEnglish) else {
                error(english ? "Install a local voice for this language first." : "请先安装对应语言的本机语音。")
                return
            }
            let utterance = AVSpeechUtterance(string: phrase)
            utterance.voice = voice
            speech.speak(utterance)
        case "stopSpeak":
            speech.stopSpeaking(at: .immediate)
        default:
            break
        }
    }

    private func showPicker(_ picker: UIDocumentPickerViewController) {
        guard let owner = browser?.window?.rootViewController, owner.presentedViewController == nil else {
            finishFile()
            error(english ? "Please try again after closing the other view." : "请先关闭其他窗口，再选择文件。")
            return
        }
        picker.delegate = self
        picker.allowsMultipleSelection = false
        picker.modalPresentationStyle = .formSheet
        owner.present(picker, animated: true)
    }

    private func chooseFile() {
        guard !fileOperation else { return }
        fileOperation = true
        showPicker(UIDocumentPickerViewController(forOpeningContentTypes: [.json, .zip], asCopy: true))
    }

    private func export(_ payload: String, name: String) {
        guard !fileOperation else { return }
        let ext = (name as NSString).pathExtension.lowercased()
        guard ["json","zip","png"].contains(ext), payload.utf8.count <= ((maxBytes + 2) / 3) * 4 else {
            error(english ? "Check the export file type and size." : "请检查导出类型和文件大小。")
            return
        }
        fileOperation = true
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Forestime-Community-" + UUID().uuidString)
        let safe = name.range(of: #"^Forestime-Community-(?:(?:activity-|exercise-|Feedback-)?[0-9]{4}-[0-9]{2}-[0-9]{2}|recovery)\.(?:json|zip|png)\z"#, options: .regularExpression) != nil
        let file = folder.appendingPathComponent(safe ? name : "Forestime-Community-" + String(Int(Date().timeIntervalSince1970)) + "." + ext)
        outgoing = file
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                guard let bytes = Data(base64Encoded: payload), !bytes.isEmpty, bytes.count <= self.maxBytes else {
                    throw CocoaError(.fileWriteUnknown)
                }
                if ext == "png" && !bytes.starts(with: [137,80,78,71,13,10,26,10]) {
                    throw CocoaError(.fileWriteUnknown)
                }
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
                try bytes.write(to: file, options: [.atomic, .completeFileProtection])
                guard try Data(contentsOf: file) == bytes else { throw CocoaError(.fileWriteUnknown) }
                DispatchQueue.main.async {
                    self.showPicker(UIDocumentPickerViewController(forExporting: [file], asCopy: true))
                }
            } catch {
                DispatchQueue.main.async {
                    self.finishFile()
                    self.emit(["type":"export", "ok":false])
                    self.error(self.english ? "Export failed. Check available storage." : "导出失败，请检查剩余空间。")
                }
            }
        }
    }

    private func finishFile() {
        if let file = outgoing {
            try? FileManager.default.removeItem(at: file)
            // 只清理本次应用内生成的空目录，保留用户选择的外部导出副本。
            let dir = file.deletingLastPathComponent()
            if dir.lastPathComponent.hasPrefix("Forestime-Community-"),
               let contents = try? FileManager.default.contentsOfDirectory(atPath: dir.path), contents.isEmpty {
                try? FileManager.default.removeItem(at: dir)
            }
        }
        outgoing = nil
        fileOperation = false
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        emit(["type":outgoing != nil ? "export" : "import", "ok":false, "cancelled":true])
        finishFile()
    }

    private func verifyDestination(_ destination: URL, source: URL) {
        DispatchQueue.global(qos: .userInitiated).async {
            let scope = destination.startAccessingSecurityScopedResource()
            defer { if scope { destination.stopAccessingSecurityScopedResource() } }
            var result = "unavailable"
            if destination.isFileURL && destination.standardizedFileURL != source.standardizedFileURL,
               let handle = try? FileHandle(forReadingFrom: destination) {
                defer { try? handle.close() }
                do {
                    let expected = try Data(contentsOf: source)
                    var offset = 0
                    while let chunk = try handle.read(upToCount: 16384), !chunk.isEmpty {
                        let end = offset + chunk.count
                        if end > expected.count || expected[offset..<end] != chunk { offset = -1; break }
                        offset = end
                    }
                    result = offset == expected.count ? "verified" : "mismatch"
                } catch { result = "unavailable" }
            }
            let check = result
            DispatchQueue.main.async {
                guard self.outgoing == source else { return }
                self.finishFile()
                self.emit(["type":"export", "ok":check != "mismatch", "check":check])
            }
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard fileOperation else { return }
        if let source = outgoing {
            if let destination = urls.first { verifyDestination(destination, source: source) }
            else { documentPickerWasCancelled(controller) }
            return
        }
        guard let url = urls.first, url.isFileURL else { finishFile(); return }
        DispatchQueue.global(qos: .userInitiated).async {
            let scope = url.startAccessingSecurityScopedResource()
            defer { if scope { url.stopAccessingSecurityScopedResource() } }
            do {
                let values = try url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
                let ext = url.pathExtension.lowercased()
                guard values.isRegularFile == true, ["json","zip"].contains(ext),
                      let count = values.fileSize, count > 0, count <= self.maxBytes else {
                    throw CocoaError(.fileReadCorruptFile)
                }
                let data = try Data(contentsOf: url, options: .mappedIfSafe)
                guard data.count <= self.maxBytes, data.count == count else { throw CocoaError(.fileReadCorruptFile) }
                let encoded = data.base64EncodedString()
                DispatchQueue.main.async {
                    self.finishFile()
                    self.emit(["type":"import", "name":url.lastPathComponent, "base64":encoded])
                }
            } catch {
                DispatchQueue.main.async {
                    self.finishFile()
                    self.error(self.english ? "Choose a readable JSON or ZIP file up to 16 MiB." : "请选择不超过 16 MiB 的 JSON 或 ZIP 文件。")
                }
            }
        }
    }
}

// Generated training phrases from local assets only.
private extension ForestHost {
    static let trainingCues: Set<String> = [
        "Alternate heel raises.",
        "Alternate side raises.",
        "Alternating curls",
        "Alternating heel taps",
        "Alternating side reach",
        "Apparent closing.",
        "Baduanjin · Eight Brocades",
        "Baduanjin · Full counts",
        "Band above knees. Stand steady.",
        "Band external rotation",
        "Band on upper back, below neck.",
        "Band pull-apart",
        "Bend slowly. Set your foot down.",
        "Bend your elbows and lower slowly.",
        "Brush knee and step.",
        "Check both sides first.",
        "Check the band. Elbows soft, band away from your face.",
        "Check the band. Hold it firmly at waist level.",
        "Check your band. Bend your elbows and keep your wrists straight.",
        "Closing.",
        "Cloud hands.",
        "Come back to center. Now glance right.",
        "Cross hands.",
        "Cross your hands and press your palms up.",
        "Ease back. Keep the band under control.",
        "Ease off before switching.",
        "Ease off. Lower your hands.",
        "Ease the band back. Keep your grip.",
        "Easy march",
        "Elbow close. Extend slowly.",
        "Elbows at your sides. Pull out slowly.",
        "Elbows bent. Turn palms.",
        "Elbows in, alternate curls.",
        "Elbows tucked. Rotate your forearms out.",
        "Extend and switch legs.",
        "Face a solid wall at arm's length.",
        "Feet firm. Elbows tucked.",
        "Feet firmly planted. Elbows soft.",
        "Feet flat. Open your knees gently.",
        "Finish with your hands resting over your abdomen.",
        "Five.",
        "Flash arms.",
        "Forearm rotations",
        "Four.",
        "Front arm lifts",
        "Gentle side bends",
        "Gentle side bends.",
        "Gentle wrist bends",
        "Gently lift each knee.",
        "Gently open your arms.",
        "Gently turn and return.",
        "Grasp the sparrow’s tail, Left.",
        "Grasp the sparrow’s tail, Right.",
        "Grip ring squeeze",
        "Hands and knees steady. Align shoulders, hips and knees.",
        "Hands and toes steady. Keep your body straight.",
        "Hands on the wall. Back neutral.",
        "Heels down, toes up.",
        "High pat on horse.",
        "Hips back. Knees follow toes.",
        "Hold the wall. Check the loop band.",
        "Keep control. Return slowly.",
        "Keep forearms still.",
        "Keep the other foot still. Return gently.",
        "Keep your body straight. Bend your elbows slowly.",
        "Keep your wrist straight. Squeeze gently with your left hand.",
        "Kneeling push-up",
        "Land, then switch.",
        "Left, five.",
        "Left, one.",
        "Left, three.",
        "Left, two.",
        "Lift below the shoulders.",
        "Lift your hands slowly, as if holding a ball.",
        "Lift your heels gently. Settle before rising again.",
        "Lift your left palm and press down with the right.",
        "Loop band side steps",
        "Low band pull",
        "Lower both hands slowly.",
        "Lower gently.",
        "Lower gently. Keep wrists neutral.",
        "Lower slowly without shrugging.",
        "Lower slowly. Align your shoulders, hips and ankles.",
        "Lower slowly. Keep your upper arms still.",
        "Lower slowly. Relax your shoulders.",
        "Lower smoothly. Keep your trunk still.",
        "Lower your hands if you feel tired.",
        "Lower your knees first. Get steady before rising.",
        "Make soft fists, then open.",
        "March gently in place. Land softly.",
        "Needle at sea bottom.",
        "One.",
        "Open and close hands",
        "Open with soft elbows.",
        "Opening.",
        "Palm press",
        "Palms on the wall. Feet planted.",
        "Palms together. Relax shoulders.",
        "Part the horse’s mane.",
        "Pin the band under both feet. Relax your shoulders.",
        "Place both hands on the wall. Feet flat.",
        "Play the lute.",
        "Press back smoothly. Keep your elbows soft.",
        "Press back up smoothly. Keep breathing.",
        "Press gently. Keep elbows soft.",
        "Press left. Draw the bow with your right hand.",
        "Press lightly. Keep breathing.",
        "Pull out to the sides at chest height.",
        "Push up steadily. Breathe freely.",
        "Raise your arms, then slide down your legs. No need to reach your feet.",
        "Raise your heels gently. Lower slowly.",
        "Relax your shoulders and elbows. Breathe naturally.",
        "Relax your shoulders and pull apart.",
        "Repulse the monkey.",
        "Return slowly. Keep both hands supported.",
        "Return slowly. Release tension.",
        "Right heel kick.",
        "Right, four.",
        "Right, six.",
        "Right, three.",
        "Right, two.",
        "Rise slowly. Keep breathing.",
        "Roll your shoulders gently back.",
        "Rotate back slowly. Control the band.",
        "Seated band chest press",
        "Seated band curl",
        "Seated band front raise",
        "Seated band lateral raise",
        "Seated chest opener",
        "Seated heel and toe lifts",
        "Seated knee lifts",
        "Seated leg extensions",
        "Seated long-band pull-apart",
        "Seated loop knee extension",
        "Seated loop knee openings",
        "Seated loop march",
        "Seated rhythm march",
        "Seated single-arm extension",
        "Seated trunk turns",
        "Send your left fist forward. Bring it back slowly.",
        "Set both feet down and ease off the band.",
        "Set your foot down slowly. Stay upright.",
        "Set your heels down before letting go.",
        "Settle your foot before changing sides.",
        "Shallow knee bend",
        "Shift left. Keep the movement small.",
        "Shift your weight right. Turn gently.",
        "Shoulder blade squeeze",
        "Shoulder rolls",
        "Shoulders down. Draw back.",
        "Side toe taps",
        "Single whip.",
        "Sit safely. Remove the band.",
        "Sit securely. Place the loop above your knees.",
        "Sit steady. Hold band on thigh.",
        "Sit tall, shoulders relaxed.",
        "Sit tall. Keep both feet flat.",
        "Sit tall. Loop above your ankles.",
        "Sit tall. Loop above your knees.",
        "Sit tall. Swing arms.",
        "Six.",
        "Slow down. Return to center.",
        "Slow down. Settle both feet.",
        "Slowly bring your arms back.",
        "Slowly bring your knees back.",
        "Slowly lower your arms.",
        "Slowly relax your fingers.",
        "Small steps in place",
        "Small steps. Clear the floor.",
        "Snake creeps down and rises, Left.",
        "Snake creeps down and rises, Right.",
        "Soften your shoulders and glance left.",
        "Stand steady. Look ahead and relax your shoulders.",
        "Stand steady. Small bend.",
        "Stand steady. Soften the shoulders and round your arms.",
        "Stand steady. Watch first and breathe gently.",
        "Standard push-up",
        "Standing meditation",
        "Standing meditation · 60 s hold",
        "Standing meditation · 90 s hold",
        "Stay in control on the way down.",
        "Steady first. Avoid arching your back.",
        "Steady yourself and tap to the side.",
        "Steady yourself. Take your time getting up.",
        "Steady. Tap sideways.",
        "Step in. Don't cross your feet.",
        "Step sideways. Knees face front.",
        "Step softly. Let your arms swing.",
        "Step touch",
        "Strike with both fists.",
        "Switch to the right. Reach forward, then draw back.",
        "Switch to your right hand. Hold the ring, then squeeze gently.",
        "Switch. Lift the right palm and press down with the left.",
        "Switch. Press right and draw with your left hand.",
        "Tai Chi · 24 forms",
        "Tap heels ahead.",
        "Three.",
        "Turn and kick with left heel.",
        "Turn, deflect, parry and punch.",
        "Two.",
        "Wall push-up",
        "Wall-supported heel raises",
        "Wall-supported loop hip extension",
        "Wall-supported loop side taps",
        "Watch the full push-up first. Check your mat.",
        "Watch the knee push-up first. Check your mat.",
        "White crane spreads its wings.",
        "Work the shuttles.",
        "一。",
        "三。",
        "上臂贴身，交替弯肘。",
        "二。",
        "二十四式太极 · 示意",
        "云手。",
        "五。",
        "伸膝，收回再换边。",
        "低冲击侧并步",
        "侧并步，先看两边。",
        "先松力，再换边。",
        "先看标准俯卧撑示范，检查软垫。",
        "先看跪姿示范，检查脚下软垫。",
        "先落膝卸力，稳住再起身。",
        "八段锦 · 八式连贯示意",
        "八段锦 · 完整次数",
        "六。",
        "前臂稳，手腕动。",
        "十字手。",
        "单鞭。",
        "原地小步",
        "原地小步，脚下留空。",
        "原地慢踏步",
        "双峰贯耳。",
        "双手交叉，掌心向上托。",
        "双手慢慢抬起，轻轻抱圆。",
        "双手慢慢放下。",
        "双掌和双膝撑稳，肩髋膝成一直线。",
        "双脚站稳，先看示范，放松呼吸。",
        "双脚站稳，向前看，放松双肩。",
        "双脚站稳，放松环带。",
        "双脚站稳，松肩，双手抱圆。",
        "双脚踩稳，肘微屈。",
        "双脚踩稳，肘贴身。",
        "双脚踩稳，膝盖向外打开。",
        "双膝缓缓收回。",
        "双臂举起，再沿腿下行，不必碰脚。",
        "双臂前举不过肩。",
        "双臂慢慢收回。",
        "右下势独立。",
        "右揽雀尾。",
        "右蹬脚。",
        "右，三。",
        "右，二。",
        "右，六。",
        "右，四。",
        "四。",
        "回正，再慢慢向右看。",
        "在胸前向两侧拉开。",
        "地面改良版俯卧撑",
        "地面标准版俯卧撑",
        "坐姿交替伸膝",
        "坐姿交替抬膝",
        "坐姿前臂翻转",
        "坐姿左右转体",
        "坐姿手腕轻屈伸",
        "坐姿握拳展指",
        "坐姿脚跟脚尖交替",
        "坐姿节奏踏步",
        "坐姿轻柔开肩展胸",
        "坐直，交替抬膝。",
        "坐稳，交替摆臂。",
        "坐稳，双脚踩实地面。",
        "坐稳，带子按在大腿上。",
        "坐稳，沉肩放松。",
        "坐稳，环带在膝上。",
        "坐稳，环带在踝上。",
        "坐稳，环带放在膝盖上方。",
        "坐稳，轮流抬起脚跟。",
        "坐稳，轻转再回正。",
        "如封似闭。",
        "小步侧移，膝盖朝前。",
        "小步跟上，双脚不交叉。",
        "屈肘，翻转掌心。",
        "左下势独立。",
        "左右倒卷肱。",
        "左右搂膝拗步。",
        "左右穿梭。",
        "左右野马分鬃。",
        "左手推出，右手拉弓。",
        "左拳向前，慢慢收回。",
        "左掌上托，右掌下按。",
        "左揽雀尾。",
        "左，一。",
        "左，三。",
        "左，二。",
        "左，五。",
        "平稳推回，保持呼吸。",
        "平稳推回，手肘别锁死。",
        "平稳推起，别憋气。",
        "平稳放下，身体别晃。",
        "弹力带低位轻拉",
        "徒手静力推掌",
        "微曲肘，打开双臂。",
        "慢慢屈肘，降低上身。",
        "慢慢收回，再松带。",
        "慢慢收回，别突然卸力。",
        "慢慢收回，双手扶稳。",
        "慢慢收回，肩膀放松。",
        "慢慢放下双臂。",
        "慢慢放下，不要耸肩。",
        "慢慢放平。",
        "慢慢松力，放下手。",
        "慢慢松开手指。",
        "慢慢站回，别憋气。",
        "慢慢转回，控制好带子。",
        "手挥琵琶。",
        "手掌和前脚掌撑稳，身体保持平直。",
        "手掌贴稳，双脚别滑动。",
        "手肘靠身，缓慢伸肘。",
        "手腕摆正，先用左手轻握。",
        "扶好墙，检查环带位置。",
        "扶稳墙面，双脚平放。",
        "扶稳墙，腰背平直。",
        "换到右手，拿稳再轻握。",
        "换右拳，向前送，再收回。",
        "换边，右手推出，左手拉弓。",
        "换边，右掌上托，左掌下按。",
        "掌心相对，肩膀放松。",
        "控制下放，肩髋脚踝保持一线。",
        "控制回收，别突然松手。",
        "控制回程，别让带子弹回。",
        "控制带子，慢慢合拢。",
        "握力圈轻握与松开",
        "收势。",
        "收势，双掌叠放在腹前。",
        "放慢，两脚站稳。",
        "放慢，回到中间。",
        "放松肩膀，向两侧拉开。",
        "放松肩膀，轻轻向左看。",
        "放稳再换边。",
        "检查带子，双手在腰前握稳。",
        "检查带子，双肘弯曲，手腕平直。",
        "检查带子，手肘微弯，远离面部。",
        "沉肩，肩胛轻收。",
        "浅幅屈膝",
        "浅幅屈膝，先站稳。",
        "海底针。",
        "环带 · 侧向小步",
        "环带 · 坐姿伸膝",
        "环带 · 坐姿开膝",
        "环带 · 坐姿抬膝",
        "环带 · 扶墙侧点",
        "环带 · 扶墙后伸",
        "环带在膝上，先站稳。",
        "白鹤亮翅。",
        "稳住另一脚，轻轻收回。",
        "稳住后再放松，别急着起身。",
        "站姿交替侧点",
        "站姿交替弯举",
        "站姿交替点跟",
        "站姿侧向展臂",
        "站姿双臂前举",
        "站姿小幅肩部舒展",
        "站姿左右侧屈",
        "站姿肩胛轻收",
        "站桩 · 抱圆保持 60 秒",
        "站桩 · 抱圆保持 90 秒",
        "站桩 · 松肩抱圆",
        "站稳再换边，别塌腰。",
        "站稳坐下，再取环带。",
        "站稳，交替侧展。",
        "站稳，交替抬脚，轻轻落地。",
        "站稳，侧点收回。",
        "站稳，再向旁边轻点。",
        "站稳，手臂慢慢侧展。",
        "累了就先放下双手。",
        "继续慢放，手腕放平。",
        "缓慢屈膝，脚放稳。",
        "缓慢落脚，上身别晃。",
        "缓缓放下，上臂别晃。",
        "肘贴身侧，前臂向外转。",
        "肘贴身侧，慢慢向外拉。",
        "肩肘放松，自然呼吸。",
        "肩膀向后轻绕。",
        "脚放稳，再准备换边。",
        "脚跟向前轻点。",
        "脚跟放稳，再松开双手。",
        "脚跟着地，抬脚尖。",
        "起势。",
        "距实墙一臂站稳。",
        "踩稳长带，放松肩。",
        "身体保持平直，慢慢屈肘。",
        "转身左蹬脚。",
        "转身搬拦捶。",
        "轻推向前，手肘微屈。",
        "轻提脚跟，放稳再起。",
        "轻轻互推，保持呼吸。",
        "轻轻侧弯，再回正。",
        "轻轻提起脚跟，缓慢落下。",
        "轻轻握拳，慢慢展指。",
        "轻轻落脚，自然摆臂。",
        "重心向右，轻缓转动。",
        "重心向左，动作小一点。",
        "长带 · 坐姿侧举",
        "长带 · 坐姿前举",
        "长带 · 坐姿单臂伸肘",
        "长带 · 坐姿弯举",
        "长带 · 坐姿推胸",
        "长带 · 坐姿舒背",
        "长带 · 屈肘外旋",
        "长带 · 胸前拉开",
        "长带过上背，避开颈部。",
        "闪通臂。",
        "靠墙俯卧撑",
        "靠墙轻提踵",
        "髋向后，膝随脚尖。",
        "高探马。"
    ]
}
