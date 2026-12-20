import SwiftUI
import WebKit
import UIKit
import UserNotifications

final class LocalBundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let webRootURL: URL

    init(webRootURL: URL) {
        self.webRootURL = webRootURL.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "HBApp", code: 400))
            return
        }

        var relPath = url.path
        if relPath.isEmpty || relPath == "/" {
            relPath = "index.html"
        } else if relPath.hasPrefix("/") {
            relPath.removeFirst()
        }

        let targetURL = webRootURL.appendingPathComponent(relPath).standardizedFileURL
        guard targetURL.path.hasPrefix(webRootURL.path),
              FileManager.default.fileExists(atPath: targetURL.path),
              let data = try? Data(contentsOf: targetURL) else {
            let notFound = HTTPURLResponse(
                url: url,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain; charset=utf-8"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let mime = mimeType(for: targetURL.pathExtension.lowercased())
        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache",
                "Access-Control-Allow-Origin": "*"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js": return "application/javascript; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        default: return "application/octet-stream"
        }
    }
}

struct WebViewContainer: UIViewRepresentable {
    @Binding var isDark: Bool

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true

        let controller = WKUserContentController()
        let handlers = ["haptic", "theme", "notify", "cancelNotify", "checkNotifyPerm", "requestNotifyPerm", "openAppSettings", "ocr", "openPdf", "importPdf", "listPdfs", "deletePdf"]
        for name in handlers {
            controller.add(context.coordinator, name: name)
        }
        config.userContentController = controller

        if let webRoot = Bundle.main.url(forResource: "web", withExtension: nil) {
            config.setURLSchemeHandler(LocalBundleSchemeHandler(webRootURL: webRoot), forURLScheme: "hbapp")
        }

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = true
        webView.isOpaque = false
        let initialBg = isDark
            ? UIColor(red: 20/255, green: 23/255, blue: 26/255, alpha: 1)
            : UIColor(red: 245/255, green: 244/255, blue: 240/255, alpha: 1)
        webView.backgroundColor = initialBg
        webView.scrollView.backgroundColor = initialBg
        webView.navigationDelegate = context.coordinator
        context.coordinator.webView = webView
        let coord = context.coordinator
        NotificationManager.shared.attachEmitHandler { [weak coord] name, payload in
            coord?.emitJS(name, payload: payload)
        }

        if let startURL = URL(string: "hbapp://local/index.html#/emergency") {
            webView.load(URLRequest(url: startURL))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        let bg = isDark
            ? UIColor(red: 20/255, green: 23/255, blue: 26/255, alpha: 1)
            : UIColor(red: 245/255, green: 244/255, blue: 240/255, alpha: 1)
        uiView.backgroundColor = bg
        uiView.scrollView.backgroundColor = bg
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let parent: WebViewContainer
        weak var webView: WKWebView?

        init(_ parent: WebViewContainer) {
            self.parent = parent
        }

        fileprivate func emitJS(_ callbackName: String, payload: Any) {
            guard let webView = webView,
                  let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
                  let json = String(data: data, encoding: .utf8) else { return }
            let js = "window.HB && window.HB.\(callbackName) && window.HB.\(callbackName)(\(json));"
            DispatchQueue.main.async {
                webView.evaluateJavaScript(js, completionHandler: nil)
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            NotificationManager.shared.flushPendingTap()
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            switch message.name {
            case "haptic":
                guard let kind = message.body as? String else { return }
                DispatchQueue.main.async {
                    switch kind {
                    case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
                    case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
                    }
                }

            case "theme":
                guard let mode = message.body as? String else { return }
                DispatchQueue.main.async {
                    self.parent.isDark = (mode == "dark")
                }

            case "notify":
                guard let dict = message.body as? [String: Any] else { return }
                let id = (dict["id"] as? String) ?? UUID().uuidString
                let title = (dict["title"] as? String) ?? "床旁提醒"
                let body = (dict["body"] as? String) ?? "计时已到点"
                let seconds = max(1, (dict["seconds"] as? Double) ?? 60)
                let loop = (dict["loop"] as? Bool) ?? false
                let patientId = (dict["patientId"] as? String) ?? ""
                NotificationManager.shared.schedule(
                    id: id,
                    title: title,
                    body: body,
                    seconds: seconds,
                    loop: loop,
                    patientId: patientId
                ) { status in
                    self.emitJS("onNotifyPermStatus", payload: ["status": status, "native": true])
                }

            case "cancelNotify":
                if let id = message.body as? String {
                    NotificationManager.shared.cancel(id: id)
                }

            case "checkNotifyPerm":
                NotificationManager.shared.checkPermission { status in
                    self.emitJS("onNotifyPermStatus", payload: ["status": status, "native": true])
                }

            case "requestNotifyPerm":
                NotificationManager.shared.requestPermission { status in
                    self.emitJS("onNotifyPermStatus", payload: ["status": status, "native": true])
                }

            case "openAppSettings":
                NotificationManager.shared.openSystemSettings()

            case "ocr":
                let dict = message.body as? [String: Any] ?? [:]
                let mode = (dict["mode"] as? String) ?? "lab"
                let source = (dict["source"] as? String) ?? "library"
                NativeOCRHelper.shared.startOCR(mode: mode, source: source) { result in
                    self.emitJS("onNativeOcrResult", payload: result)
                }

            case "openPdf":
                let dict = message.body as? [String: Any] ?? [:]
                let sourceId = (dict["sourceId"] as? String) ?? ""
                let page = (dict["page"] as? Int) ?? 1
                let title = (dict["title"] as? String) ?? sourceId
                let opened = NativePDFLibrary.shared.openPdf(sourceId: sourceId, page: page, title: title)
                if !opened {
                    emitJS("onNativePdfMissing", payload: ["sourceId": sourceId, "page": page, "title": title])
                }

            case "importPdf":
                let dict = message.body as? [String: Any] ?? [:]
                let sourceId = (dict["sourceId"] as? String) ?? ""
                NativePDFLibrary.shared.importPdf(sourceId: sourceId) { result in
                    self.emitJS("onNativePdfList", payload: result)
                }

            case "listPdfs":
                emitJS("onNativePdfList", payload: ["ok": true, "items": NativePDFLibrary.shared.listImported()])

            case "deletePdf":
                if let sourceId = message.body as? String {
                    _ = NativePDFLibrary.shared.deletePdf(sourceId: sourceId)
                    emitJS("onNativePdfList", payload: ["ok": true, "items": NativePDFLibrary.shared.listImported()])
                }

            default:
                break
            }
        }
    }
}
