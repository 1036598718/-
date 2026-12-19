import Foundation
import UIKit
import UserNotifications

final class NotificationManager: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NotificationManager()

    private var emitHandler: ((String, Any) -> Void)?
    private var pendingTapPayload: [String: Any]?

    private override init() {
        super.init()
    }

    func configure() {
        UNUserNotificationCenter.current().delegate = self
    }

    func attachEmitHandler(_ handler: @escaping (String, Any) -> Void) {
        self.emitHandler = handler
    }

    func flushPendingTap() {
        guard let payload = pendingTapPayload else { return }
        pendingTapPayload = nil
        emitHandler?("onNotificationTap", payload)
    }

    func checkPermission(completion: @escaping (String) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let status: String
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                status = "granted"
            case .denied:
                status = "denied"
            case .notDetermined:
                status = "notDetermined"
            @unknown default:
                status = "notDetermined"
            }
            DispatchQueue.main.async {
                completion(status)
            }
        }
    }

    func requestPermission(completion: @escaping (String) -> Void) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            if settings.authorizationStatus == .denied {
                DispatchQueue.main.async {
                    completion("denied")
                }
                return
            }
            center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
                DispatchQueue.main.async {
                    completion(granted ? "granted" : "denied")
                }
            }
        }
    }

    func openSystemSettings() {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
            if UIApplication.shared.canOpenURL(url) {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
            }
        }
    }

    func schedule(
        id: String,
        title: String,
        body: String,
        seconds: Double,
        loop: Bool,
        patientId: String,
        completion: @escaping (String) -> Void
    ) {
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else {
                DispatchQueue.main.async { completion("denied") }
                return
            }

            center.getPendingNotificationRequests { pending in
                let prefix = "\(id)#"
                let existingIds = pending
                    .map { $0.identifier }
                    .filter { $0 == id || $0.hasPrefix(prefix) }
                if !existingIds.isEmpty {
                    center.removePendingNotificationRequests(withIdentifiers: existingIds)
                }

                let interval = max(1.0, seconds)
                let makeContent: () -> UNMutableNotificationContent = {
                    let content = UNMutableNotificationContent()
                    content.title = title
                    content.body = body
                    content.sound = .default
                    content.userInfo = [
                        "timerId": id,
                        "patientId": patientId,
                        "loop": loop
                    ]
                    if #available(iOS 15.0, *) {
                        content.interruptionLevel = .timeSensitive
                        content.relevanceScore = 1.0
                    }
                    return content
                }

                if loop && interval >= 60.0 {
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: true)
                    let req = UNNotificationRequest(identifier: id, content: makeContent(), trigger: trigger)
                    center.add(req, withCompletionHandler: nil)
                } else if loop && interval < 60.0 {
                    // iOS rejects repeating UNTimeIntervalNotificationTrigger < 60s; stagger 12 reminders offline.
                    for i in 1...12 {
                        let reqId = "\(id)#\(i)"
                        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval * Double(i), repeats: false)
                        let req = UNNotificationRequest(identifier: reqId, content: makeContent(), trigger: trigger)
                        center.add(req, withCompletionHandler: nil)
                    }
                } else {
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
                    let req = UNNotificationRequest(identifier: id, content: makeContent(), trigger: trigger)
                    center.add(req, withCompletionHandler: nil)
                }

                DispatchQueue.main.async { completion("granted") }
            }
        }
    }

    func cancel(id: String) {
        let center = UNUserNotificationCenter.current()
        let prefix = "\(id)#"
        center.getPendingNotificationRequests { pending in
            let ids = pending
                .map { $0.identifier }
                .filter { $0 == id || $0.hasPrefix(prefix) }
            if !ids.isEmpty {
                center.removePendingNotificationRequests(withIdentifiers: ids)
            }
        }
        center.getDeliveredNotifications { delivered in
            let ids = delivered
                .map { $0.request.identifier }
                .filter { $0 == id || $0.hasPrefix(prefix) }
            if !ids.isEmpty {
                center.removeDeliveredNotifications(withIdentifiers: ids)
            }
        }
    }

    // MARK: - UNUserNotificationCenterDelegate

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        if #available(iOS 14.0, *) {
            completionHandler([.banner, .list, .sound, .badge])
        } else {
            completionHandler([.alert, .sound, .badge])
        }
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let info = response.notification.request.content.userInfo
        let timerId = (info["timerId"] as? String) ?? response.notification.request.identifier
        let patientId = (info["patientId"] as? String) ?? ""
        let payload: [String: Any] = [
            "timerId": timerId,
            "patientId": patientId
        ]
        DispatchQueue.main.async {
            if let emit = self.emitHandler {
                emit("onNotificationTap", payload)
            } else {
                self.pendingTapPayload = payload
            }
        }
        completionHandler()
    }
}
