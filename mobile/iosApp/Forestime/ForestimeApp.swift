// SPDX-License-Identifier: MPL-2.0
import SwiftUI
import UIKit
import UserNotifications
import WebKit

@main
struct ForestimeApp: App {
    @UIApplicationDelegateAdaptor(PhoneDelegate.self) private var phone

    var body: some Scene {
        WindowGroup {
            ForestScreen(host: phone.host)
                .ignoresSafeArea(.container, edges: .all)
        }
    }
}

// 启动前登记通知代理。轻触通知只打开页面，再按最新存档核对，不直接执行旧计时动作。
final class PhoneDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    let host = ForestHost()

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // 前台计时由共享引擎处理，避免两个铃声和两个到时卡。
        let testing = notification.request.identifier == BellSchedule.testID
        completionHandler(testing ? [.banner, .sound] : [])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let content = response.notification.request.content.userInfo
        if response.actionIdentifier == UNNotificationDefaultActionIdentifier,
           let id = content["id"] as? String, let kind = content["kind"] as? String {
            DispatchQueue.main.async {
                self.host.openNotification(id: id, kind: kind)
            }
        }
        completionHandler()
    }
}

struct ForestScreen: UIViewRepresentable {
    let host: ForestHost

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.userContentController.add(host, name: "forestimeCommunity")
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 0.96, green: 0.96, blue: 0.93, alpha: 1)
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.allowsLinkPreview = false
        view.allowsBackForwardNavigationGestures = false
        view.navigationDelegate = host
        view.uiDelegate = host
        host.attach(view)
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: ()) {
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "forestimeCommunity")
        uiView.navigationDelegate = nil
        uiView.uiDelegate = nil
    }
}
