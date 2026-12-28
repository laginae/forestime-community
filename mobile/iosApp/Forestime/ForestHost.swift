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
    private var english = false

    override init() {
        super.init()
        bells.onError = { [weak self] message in self?.error(message) }
        speech.usesApplicationAudioSession = false
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(resume(_:)),
                           name: UIApplication.significantTimeChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(resume(_:)),
                           name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(goingAway(_:)),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    func attach(_ view: WKWebView) {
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
        speech.stopSpeaking(at: .immediate)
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
        case "test":
            bells.test(english: english)
        case "import":
            chooseFile()
        case "export":
            guard let name = args["name"] as? String, let data = args["base64"] as? String else { return }
            export(data, name: name)
        case "speak":
            guard let phrase = args["text"] as? String, !phrase.isEmpty, phrase.count <= 512,
                  UIApplication.shared.applicationState == .active else { return }
            speech.stopSpeaking(at: .immediate)
            let utterance = AVSpeechUtterance(string: phrase)
            utterance.voice = AVSpeechSynthesisVoice(language: english ? "en-US" : "zh-CN")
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
        let file = folder.appendingPathComponent("Forestime-Community-" + String(Int(Date().timeIntervalSince1970)) + "." + ext)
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
        if outgoing != nil { emit(["type":"export", "ok":false]) }
        finishFile()
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard fileOperation else { return }
        if outgoing != nil {
            emit(["type":"export", "ok":!urls.isEmpty])
            finishFile()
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
