import UIKit
import PhotosUI
import Vision

final class NativeOCRHelper: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate, PHPickerViewControllerDelegate {
    static let shared = NativeOCRHelper()

    private var currentMode: String = "lab"
    private var completion: (([String: Any]) -> Void)?

    func startOCR(mode: String, source: String, completion: @escaping ([String: Any]) -> Void) {
        self.currentMode = mode
        self.completion = completion

        DispatchQueue.main.async {
            guard let presenter = Self.topViewController() else {
                completion(["ok": false, "error": "无法找到当前视图控制器"])
                return
            }

            if source == "camera" {
                guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
                    completion(["ok": false, "error": "当前设备不支持相机，请使用相册选图"])
                    return
                }
                let picker = UIImagePickerController()
                picker.sourceType = .camera
                picker.delegate = self
                presenter.present(picker, animated: true)
            } else {
                var config = PHPickerConfiguration(photoLibrary: .shared())
                config.filter = .images
                config.selectionLimit = 1
                let picker = PHPickerViewController(configuration: config)
                picker.delegate = self
                presenter.present(picker, animated: true)
            }
        }
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        picker.dismiss(animated: true) {
            self.completion?(["ok": false, "cancelled": true])
            self.completion = nil
        }
    }

    func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        let img = info[.originalImage] as? UIImage
        picker.dismiss(animated: true) {
            if let img = img {
                self.processImage(img)
            } else {
                self.completion?(["ok": false, "error": "未获取到图像"])
                self.completion = nil
            }
        }
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let provider = results.first?.itemProvider, provider.canLoadObject(ofClass: UIImage.self) else {
            self.completion?(["ok": false, "cancelled": true])
            self.completion = nil
            return
        }
        provider.loadObject(ofClass: UIImage.self) { object, error in
            DispatchQueue.main.async {
                if let img = object as? UIImage {
                    self.processImage(img)
                } else {
                    self.completion?(["ok": false, "error": error?.localizedDescription ?? "图片读取失败"])
                    self.completion = nil
                }
            }
        }
    }

    private func processImage(_ image: UIImage) {
        let normalized = Self.fixOrientationAndResize(image, maxDimension: 1400)
        guard let cgImage = normalized.cgImage else {
            self.completion?(["ok": false, "error": "图像转换失败"])
            self.completion = nil
            return
        }

        let mode = self.currentMode
        let jpegData = normalized.jpegData(compressionQuality: 0.72)
        let dataUrl = jpegData.map { "data:image/jpeg;base64," + $0.base64EncodedString() } ?? ""

        DispatchQueue.global(qos: .userInitiated).async {
            let request = VNRecognizeTextRequest { req, error in
                DispatchQueue.main.async {
                    if let error = error {
                        self.completion?(["ok": false, "error": "Vision OCR 识别出错: \(error.localizedDescription)"])
                        self.completion = nil
                        return
                    }
                    let observations = (req.results as? [VNRecognizedTextObservation]) ?? []
                    let rows = Self.reconstructRows(observations)
                    let text = rows.joined(separator: "\n")
                    self.completion?([
                        "ok": true,
                        "mode": mode,
                        "text": text,
                        "rowCount": rows.count,
                        "imageDataUrl": dataUrl
                    ])
                    self.completion = nil
                }
            }
            request.recognitionLanguages = ["zh-Hans", "en-US"]
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = true

            let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
            do {
                try handler.perform([request])
            } catch {
                DispatchQueue.main.async {
                    self.completion?(["ok": false, "error": "Vision 执行异常: \(error.localizedDescription)"])
                    self.completion = nil
                }
            }
        }
    }

    /// 按文本块中心 Y 坐标与高度合并同一行，并按 X 从左到右拼接（适配化验单多栏对齐）
    private static func reconstructRows(_ observations: [VNRecognizedTextObservation]) -> [String] {
        struct Piece {
            let text: String
            let box: CGRect
        }
        var pieces: [Piece] = []
        for obs in observations {
            guard let top = obs.topCandidates(1).first else { continue }
            let trimmed = top.string.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                pieces.append(Piece(text: trimmed, box: obs.boundingBox))
            }
        }
        // Vision boundingBox 原点在左下角，按 midY 降序即从上到下
        pieces.sort { $0.box.midY > $1.box.midY }

        var rows: [[Piece]] = []
        for p in pieces {
            if let lastIdx = rows.indices.last,
               let anchor = rows[lastIdx].first {
                let tol = max(anchor.box.height, p.box.height, 0.012) * 0.65
                if abs(anchor.box.midY - p.box.midY) <= tol {
                    rows[lastIdx].append(p)
                    continue
                }
            }
            rows.append([p])
        }

        return rows.map { row in
            row.sorted { $0.box.minX < $1.box.minX }
                .map { $0.text }
                .joined(separator: "  ")
        }
    }

    private static func fixOrientationAndResize(_ image: UIImage, maxDimension: CGFloat) -> UIImage {
        let size = image.size
        let maxSide = max(size.width, size.height)
        let scale = maxSide > maxDimension ? (maxDimension / maxSide) : 1.0
        let targetSize = CGSize(width: floor(size.width * scale), height: floor(size.height * scale))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: targetSize, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
    }

    static func topViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let root = scenes.flatMap { $0.windows }.first(where: { $0.isKeyWindow })?.rootViewController
        var top = root
        while let presented = top?.presentedViewController {
            top = presented
        }
        return top
    }
}
