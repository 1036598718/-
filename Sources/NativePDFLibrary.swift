import SwiftUI
import UIKit
import PDFKit
import UniformTypeIdentifiers

final class NativePDFLibrary: NSObject, UIDocumentPickerDelegate {
    static let shared = NativePDFLibrary()

    private var pendingImportSourceId: String?
    private var importCompletion: (([String: Any]) -> Void)?

    private var libraryDirectory: URL {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let dir = docs.appendingPathComponent("library", isDirectory: true)
        if !FileManager.default.fileExists(atPath: dir.path) {
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        }
        return dir
    }

    private func sanitizedId(_ raw: String) -> String {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_"))
        return raw.unicodeScalars.map { allowed.contains($0) ? Character($0) : "_" }.reduce("") { $0 + String($1) }
    }

    private func fileUrl(for sourceId: String) -> URL {
        libraryDirectory.appendingPathComponent("\(sanitizedId(sourceId)).pdf")
    }

    func listImported() -> [[String: Any]] {
        guard let urls = try? FileManager.default.contentsOfDirectory(
            at: libraryDirectory,
            includingPropertiesForKeys: [.fileSizeKey],
            options: [.skipsHiddenFiles]
        ) else {
            return []
        }
        var items: [[String: Any]] = []
        for u in urls where u.pathExtension.lowercased() == "pdf" {
            let sid = u.deletingPathExtension().lastPathComponent
            let size = (try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
            items.append(["sourceId": sid, "filename": u.lastPathComponent, "sizeBytes": size])
        }
        return items
    }

    func deletePdf(sourceId: String) -> Bool {
        let target = fileUrl(for: sourceId)
        if FileManager.default.fileExists(atPath: target.path) {
            try? FileManager.default.removeItem(at: target)
            return true
        }
        return false
    }

    func importPdf(sourceId: String, completion: @escaping ([String: Any]) -> Void) {
        self.pendingImportSourceId = sourceId
        self.importCompletion = completion

        DispatchQueue.main.async {
            guard let presenter = NativeOCRHelper.topViewController() else {
                completion(["ok": false, "error": "无法打开文件选择器"])
                return
            }
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf], asCopy: true)
            picker.allowsMultipleSelection = false
            picker.delegate = self
            presenter.present(picker, animated: true)
        }
    }

    func openPdf(sourceId: String, page: Int, title: String) -> Bool {
        let target = fileUrl(for: sourceId)
        guard FileManager.default.fileExists(atPath: target.path),
              let doc = PDFDocument(url: target) else {
            return false
        }
        DispatchQueue.main.async {
            guard let presenter = NativeOCRHelper.topViewController() else { return }
            let host = UIHostingController(rootView: PDFReaderModalView(
                title: title.isEmpty ? sourceId : title,
                document: doc,
                initialPage: max(1, page),
                onClose: { presenter.dismiss(animated: true) }
            ))
            host.modalPresentationStyle = .fullScreen
            presenter.present(host, animated: true)
        }
        return true
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        importCompletion?(["ok": false, "cancelled": true, "items": listImported()])
        importCompletion = nil
        pendingImportSourceId = nil
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let src = urls.first, let sid = pendingImportSourceId else {
            importCompletion?(["ok": false, "error": "未选取 PDF 文件", "items": listImported()])
            importCompletion = nil
            pendingImportSourceId = nil
            return
        }
        let dst = fileUrl(for: sid)
        do {
            if FileManager.default.fileExists(atPath: dst.path) {
                try FileManager.default.removeItem(at: dst)
            }
            try FileManager.default.copyItem(at: src, to: dst)
            importCompletion?(["ok": true, "sourceId": sid, "items": listImported()])
        } catch {
            importCompletion?(["ok": false, "error": error.localizedDescription, "items": listImported()])
        }
        importCompletion = nil
        pendingImportSourceId = nil
    }
}

private struct PDFReaderModalView: View {
    let title: String
    let document: PDFDocument
    let initialPage: Int
    let onClose: () -> Void

    @State private var searchText: String = ""
    @State private var matchCount: Int = 0
    @State private var matchIndex: Int = 0
    @State private var currentPageNum: Int = 1
    @State private var matches: [PDFSelection] = []
    @State private var jumpPageRequest: Int?

    var body: some View {
        NavigationView {
            VStack(spacing: 0) {
                HStack(spacing: 8) {
                    TextField("在文献内搜索关键词…", text: $searchText, onCommit: runSearch)
                        .textFieldStyle(.roundedBorder)
                        .font(.subheadline)
                    Button("搜") { runSearch() }
                        .buttonStyle(.borderedProminent)
                        .tint(Color(red: 22/255, green: 66/255, blue: 104/255))
                    if matchCount > 0 {
                        Button("<") { stepMatch(-1) }.buttonStyle(.bordered)
                        Button(">") { stepMatch(1) }.buttonStyle(.bordered)
                        Text("\(matchIndex + 1)/\(matchCount)")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(Color(UIColor.secondarySystemBackground))

                PDFKitRepresentable(
                    document: document,
                    initialPage: initialPage,
                    jumpPageRequest: $jumpPageRequest,
                    currentPageNum: $currentPageNum,
                    activeSelection: matches.indices.contains(matchIndex) ? matches[matchIndex] : nil
                )
            }
            .navigationTitle("\(title) (P.\(currentPageNum)/\(document.pageCount))")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("关闭", action: onClose)
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("回第\(initialPage)页") {
                        jumpPageRequest = initialPage
                    }
                    .font(.caption)
                }
            }
        }
        .navigationViewStyle(.stack)
        .onAppear {
            currentPageNum = min(max(1, initialPage), max(1, document.pageCount))
        }
    }

    private func runSearch() {
        let q = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            matches = []
            matchCount = 0
            matchIndex = 0
            return
        }
        let found = document.findString(q, withOptions: [.caseInsensitive])
        matches = found
        matchCount = found.count
        matchIndex = 0
    }

    private func stepMatch(_ delta: Int) {
        guard matchCount > 0 else { return }
        matchIndex = (matchIndex + delta + matchCount) % matchCount
    }
}

private struct PDFKitRepresentable: UIViewRepresentable {
    let document: PDFDocument
    let initialPage: Int
    @Binding var jumpPageRequest: Int?
    @Binding var currentPageNum: Int
    let activeSelection: PDFSelection?

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> PDFView {
        let view = PDFView()
        view.document = document
        view.autoScales = true
        view.displayMode = .singlePageContinuous
        view.displayDirection = .vertical
        let idx = min(max(0, initialPage - 1), max(0, document.pageCount - 1))
        if let p = document.page(at: idx) {
            DispatchQueue.main.async { view.go(to: p) }
        }
        NotificationCenter.default.addObserver(
            context.coordinator,
            selector: #selector(Coordinator.pageChanged(_:)),
            name: .PDFViewPageChanged,
            object: view
        )
        return view
    }

    func updateUIView(_ uiView: PDFView, context: Context) {
        if let req = jumpPageRequest {
            let idx = min(max(0, req - 1), max(0, document.pageCount - 1))
            if let p = document.page(at: idx) {
                uiView.go(to: p)
            }
            DispatchQueue.main.async { self.jumpPageRequest = nil }
        }
        if let sel = activeSelection {
            uiView.setCurrentSelection(sel, animate: true)
            uiView.scrollSelectionToVisible(sel)
        }
    }

    final class Coordinator: NSObject {
        let parent: PDFKitRepresentable
        init(_ parent: PDFKitRepresentable) { self.parent = parent }

        @objc func pageChanged(_ note: Notification) {
            guard let pv = note.object as? PDFView,
                  let cur = pv.currentPage,
                  let idx = pv.document?.index(for: cur) else { return }
            DispatchQueue.main.async {
                self.parent.currentPageNum = idx + 1
            }
        }
    }
}
