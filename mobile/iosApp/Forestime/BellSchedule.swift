// SPDX-License-Identifier: MPL-2.0
import Foundation
import UserNotifications

// 单次预约与可直接排程的本地日历规则。通知里不含任务、项目、日志或提醒正文。
struct ForestBell: Equatable {
    let id: String
    let kind: String
    let at: Int
    let sound: Bool
    let english: Bool
    private var wallMinute: Int?
    private var weekday: Int?

    init?(item: [String: Any]) {
        guard let name = item["id"] as? String, (1...340).contains(name.utf8.count),
              let kind = item["kind"] as? String,
              ["focus", "rest", "delay", "diary", "reminder"].contains(kind),
              let raw = item["at"] as? NSNumber, raw.doubleValue.isFinite,
              raw.doubleValue > 0, raw.doubleValue <= 253402300799999 else { return nil }
        self.id = name
        self.kind = kind
        self.at = raw.intValue
        self.sound = item["sound"] as? Bool ?? true
        self.english = item["en"] as? Bool ?? false
    }

    var title: String { english ? "Forestime Community" : "森时社区版" }
    var body: String {
        switch kind {
        case "focus": return english ? "Session complete. Take a short break." : "本轮专注结束，起来走走吧。"
        case "rest": return english ? "Your break is over." : "休息结束了。"
        case "delay": return english ? "Ready for a break?" : "现在休息一下吧。"
        case "diary": return english ? "A moment for your three lines." : "留一点时间，写下三行日志。"
        default: return english ? "You have a reminder." : "有一条提醒到时了。"
        }
    }

    var token: String {
        BellSchedule.prefix + "\(kind).\(at).\(weekday ?? -1).\(wallMinute ?? -1).\(sound ? 1 : 0).\(english ? 1 : 0).\(id)"
    }

    var repeats: Bool { wallMinute != nil }

    private var calendarTrigger: UNCalendarNotificationTrigger? {
        guard let m = wallMinute else { return nil }
        var date = DateComponents()
        date.calendar = Calendar(identifier: .gregorian)
        date.hour = m / 60
        date.minute = m % 60
        date.second = 0
        date.weekday = weekday
        return UNCalendarNotificationTrigger(dateMatching: date, repeats: true)
    }

    static func expand(_ item: [String: Any]) -> [ForestBell]? {
        guard let bell = ForestBell(item: item) else { return nil }
        guard bell.kind == "reminder", let rule = item["repeat"] as? String,
              rule != "once" else { return [bell] }
        let initial = Date(timeIntervalSince1970: Double(bell.at) / 1000)
        let calendar = Calendar(identifier: .gregorian)
        let fallback = calendar.component(.hour, from: initial) * 60 + calendar.component(.minute, from: initial)
        let minute = (item["minute"] as? NSNumber)?.intValue ?? fallback
        guard (0..<1440).contains(minute) else { return nil }
        let slots: [Int]
        switch rule {
        case "daily": slots = [-1]
        case "weekdays": slots = [1,2,3,4,5]
        case "weekly":
            let given = item["days"] as? [Int] ?? []
            guard given.allSatisfy({ (0...6).contains($0) }) else { return nil }
            slots = given.isEmpty ? [calendar.component(.weekday, from: initial) - 1] : Set(given).sorted()
        default: return nil
        }
        var result: [ForestBell] = []
        for jsWeekday in slots {
            var recurring = bell
            recurring.wallMinute = minute
            // JavaScript 从周日 0 开始，Foundation 从周日 1 开始。
            recurring.weekday = jsWeekday < 0 ? nil : jsWeekday + 1
            if let upcoming = recurring.calendarTrigger?.nextTriggerDate(), upcoming >= initial {
                result.append(recurring)
            } else {
                // 尚未到指定的起始日期时，直接设重复规则会提前响。
                // 先安排将来四周，下一次打开页面再确认是否可以转换为系统重复预约。
                let zero = calendar.startOfDay(for: initial)
                for delta in 0..<28 {
                    guard let d = calendar.date(byAdding: .day, value: delta, to: zero),
                          jsWeekday < 0 || calendar.component(.weekday, from: d) == jsWeekday + 1,
                          let due = calendar.date(bySettingHour: minute / 60, minute: minute % 60,
                                                  second: 0, of: d),
                          due >= initial, due > Date() else { continue }
                    var copy = item
                    copy["at"] = Int((due.timeIntervalSince1970 * 1000).rounded())
                    if let single = ForestBell(item: copy) { result.append(single) }
                }
            }
        }
        return result
    }

    func request() -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = sound ? .default : nil
        content.userInfo = ["id": id, "kind": kind]
        let seconds = Double(at) / 1000.0 - Date().timeIntervalSince1970
        if let trigger = calendarTrigger {
            return UNNotificationRequest(identifier: token, content: content, trigger: trigger)
        }
        let single = UNTimeIntervalNotificationTrigger(timeInterval: max(1.0, seconds), repeats: false)
        return UNNotificationRequest(identifier: token, content: content, trigger: single)
    }
}

// 串行处理系统异步通知队列。连续暂停、恢复、加时发生时，只排入最后版本。
final class BellSchedule {
    static let prefix = "forestime.community.mobile.v1."
    static let testID = "forestime.community.mobile.test"
    private let center = UNUserNotificationCenter.current()
    private var revision = 0
    private var writing = false
    private var wanted: [ForestBell] = []
    private var initialized = false
    var onError: ((String) -> Void)?

    func replace(_ raw: [[String: Any]]) {
        let groups = raw.compactMap { ForestBell.expand($0) }
        guard groups.count == raw.count else {
            onError?("无法安排部分提醒。 / Invalid reminder.")
            return
        }
        initialized = true
        let ordered = groups.flatMap { $0 }.sorted { $0.at < $1.at }
        var seen = Set<String>()
        var accepted = ordered.filter { seen.insert($0.token).inserted }
        // 保留主计时，其他按到期顺序，预留测试通知容量。
        if accepted.count > 60 {
            let main = accepted.first { ["focus", "rest", "delay"].contains($0.kind) }
            accepted = Array(accepted.prefix(60))
            if let main = main, !accepted.contains(main) { accepted[59] = main }
            onError?("已保留主计时和最近的提醒，请稍后再次打开森时社区版。 / Only the next 60 alerts are queued.")
        }
        wanted = accepted
        refresh()
    }

    func refresh() {
        // 页面读完存档之前不能用空数组覆盖已有系统预约。
        guard initialized else { return }
        revision &+= 1
        pump()
    }

    private func pump() {
        guard !writing else { return }
        writing = true
        let ticket = revision
        center.getPendingNotificationRequests { previous in
            DispatchQueue.main.async {
                if self.revision != ticket { self.finished(ticket); return }
                let now = Int(Date().timeIntervalSince1970 * 1000)
                let current = self.wanted.filter { $0.repeats || $0.at > now }
                let all = Set(current.map { $0.token })
                let registered = Set(previous.map { $0.identifier }.filter { $0.hasPrefix(Self.prefix) })
                let obsolete = registered.subtracting(all)
                if !obsolete.isEmpty {
                    self.center.removePendingNotificationRequests(withIdentifiers: Array(obsolete))
                }
                let additions = current.filter { !registered.contains($0.token) }
                if additions.isEmpty { self.finished(ticket); return }
                self.center.getNotificationSettings { settings in
                    DispatchQueue.main.async {
                        guard self.revision == ticket, Self.authorized(settings) else {
                            self.finished(ticket); return
                        }
                        self.add(additions, ticket: ticket)
                    }
                }
            }
        }
    }

    private func add(_ bells: [ForestBell], ticket: Int) {
        let group = DispatchGroup()
        var failed = false
        for bell in bells where bell.repeats || bell.at > Int(Date().timeIntervalSince1970 * 1000) {
            group.enter()
            center.add(bell.request()) { error in
                DispatchQueue.main.async {
                    if error != nil { failed = true }
                    group.leave()
                }
            }
        }
        group.notify(queue: .main) {
            if failed && ticket == self.revision {
                self.onError?("系统未接受全部提醒。 / Some notifications could not be scheduled.")
            }
            self.finished(ticket)
        }
    }

    private func finished(_ ticket: Int) {
        writing = false
        if revision != ticket { pump() }
    }

    static func authorized(_ settings: UNNotificationSettings) -> Bool {
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral: return true
        default: return false
        }
    }

    func test(english: Bool) {
        let content = UNMutableNotificationContent()
        content.title = english ? "Forestime Community" : "森时社区版"
        content.body = english ? "Notification test" : "系统提醒测试"
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 2.0, repeats: false)
        center.add(UNNotificationRequest(identifier: Self.testID, content: content, trigger: trigger)) { error in
            if error != nil {
                DispatchQueue.main.async {
                    self.onError?("请检查通知权限。 / Check notification permissions.")
                }
            }
        }
    }
}
