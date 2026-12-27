import AVFoundation
import CommonCrypto
import GoogleSignIn
import Speech
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = Green79Controller()
        self.window = window
        window.makeKeyAndVisible()
        return true
    }

    func application(_ application: UIApplication, open url: URL,
                     options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        GIDSignIn.sharedInstance.handle(url)
    }
}

final class BundledPages: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "green79://local/index.html")!

    static func contains(_ url: URL?) -> Bool {
        url?.scheme == "green79" && url?.host == "local" && url?.port == nil
    }

    private let mime = [
        "html": "text/html; charset=utf-8", "js": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "mp4": "video/mp4", "woff2": "font/woff2"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, Self.contains(url) else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let name = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let assetPattern = #"^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?(?:/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?)*$"#
        guard name.range(of: assetPattern, options: .regularExpression) != nil,
              let bundleRoot = Bundle.main.resourceURL?.appendingPathComponent("Web"),
              let data = try? Data(contentsOf: bundleRoot.appendingPathComponent(name), options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }

        let ext = (name as NSString).pathExtension
        var headers = ["Content-Type": mime[ext] ?? "application/octet-stream"]
        var status = 200
        var content = data
        if ext == "mp4" {
            headers["Accept-Ranges"] = "bytes"
            if let range = task.request.value(forHTTPHeaderField: "Range") {
                if let bytes = Self.interval(range, count: data.count) {
                    content = data.subdata(in: bytes)
                    headers["Content-Range"] = "bytes \(bytes.lowerBound)-\(bytes.upperBound - 1)/\(data.count)"
                    status = 206
                } else {
                    headers["Content-Range"] = "bytes */\(data.count)"
                    content = Data()
                    status = 416
                }
            }
        }
        headers["Content-Length"] = String(content.count)
        guard let response = HTTPURLResponse(url: url, statusCode: status,
                                             httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        if task.request.httpMethod != "HEAD", !content.isEmpty {
            task.didReceive(content)
        }
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private static func interval(_ header: String, count: Int) -> Range<Int>? {
        guard header.hasPrefix("bytes="), count > 0 else { return nil }
        let fields = header.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard fields.count == 2 else { return nil }
        if fields[0].isEmpty {
            guard let last = Int(fields[1]), last > 0 else { return nil }
            return max(0, count - last)..<count
        }
        guard let first = Int(fields[0]), first >= 0, first < count else { return nil }
        if fields[1].isEmpty { return first..<count }
        guard let last = Int(fields[1]), last >= first else { return nil }
        return first..<(min(last, count - 1) + 1)
    }
}

final class Green79Controller: UIViewController, WKNavigationDelegate, WKUIDelegate,
    WKScriptMessageHandler, UIDocumentPickerDelegate {
    private var web: WKWebView!
    private var export: (id: Int, temporaryDirectory: URL)?
    private var dictation: Dictation?
    private let drive = DriveIOS()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 16 / 255, green: 40 / 255, blue: 31 / 255, alpha: 1)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.setURLSchemeHandler(BundledPages(), forURLScheme: "green79")
        configuration.userContentController.add(self, name: "green79")
        if DriveIOS.clientID != nil {
            configuration.userContentController.addUserScript(WKUserScript(source: "window.Green79IOSDrive = true",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = WKWebView(frame: .zero, configuration: configuration)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])
        web.load(URLRequest(url: BundledPages.home))
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if BundledPages.contains(action.request.url) {
            if action.targetFrame == nil {
                webView.load(action.request)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
            return
        }
        if let frame = action.targetFrame, !frame.isMainFrame, Self.isVideoEmbed(action.request.url) {
            decisionHandler(.allow)
            return
        }
        if action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https" {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    /// Hosts used by the official YouTube embedded player (www.youtube-nocookie.com/embed).
    private static func isVideoEmbed(_ url: URL?) -> Bool {
        guard let url, url.scheme == "https", let host = url.host?.lowercased() else { return false }
        if host == "guillermogiraldofac-lab.github.io" { return true }  // página publicada que aloja el reproductor
        return ["youtube-nocookie.com", "youtube.com", "google.com"].contains { host == $0 || host.hasSuffix("." + $0) }
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if BundledPages.contains(action.request.url) {
            webView.load(action.request)
        } else if action.navigationType == .linkActivated,
                  let url = action.request.url, url.scheme == "https" {
            UIApplication.shared.open(url)
        }
        return nil
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(frame.isMainFrame && BundledPages.contains(frame.request.url) && type == .camera ? .prompt : .deny)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, BundledPages.contains(message.frameInfo.request.url),
              let raw = message.body as? String, raw.utf8.count <= 12_100_000,
              let request = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [String: Any],
              let id = request["id"] as? Int, let method = request["method"] as? String else { return }
        switch method {
        case "saveFile": save(id: id, request: request)
        case "speech": startDictation(id: id)
        case "profileHash": deriveProfileHash(id: id, request: request)
        default:
            drive.perform(method, payload: request, presenting: self) { [weak self] result in
                self?.complete(id, result)
            }
        }
    }

    private func deriveProfileHash(id: Int, request: [String: Any]) {
        let failure = ["error": "No se pudo verificar la contraseña."]
        guard let password = request["password"] as? String, (8...128).contains(password.utf16.count),
              let encodedSalt = request["salt"] as? String, encodedSalt.utf8.count == 32 else {
            complete(id, failure)
            return
        }
        let characters = Array(encodedSalt.utf8)
        let salt = stride(from: 0, to: characters.count, by: 2).compactMap {
            UInt8(String(decoding: characters[$0..<($0 + 2)], as: UTF8.self), radix: 16)
        }
        guard salt.count == 16 else {
            complete(id, failure)
            return
        }
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let length = 32
            var hash = [UInt8](repeating: 0, count: length)
            let status = password.withCString { bytes in
                CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2), bytes, password.utf8.count,
                                     salt, salt.count, CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),
                                     600_000, &hash, length)
            }
            let result = status == kCCSuccess ? ["hash": hash.map { String(format: "%02x", $0) }.joined()] : failure
            DispatchQueue.main.async { [weak self] in self?.complete(id, result) }
        }
    }

    private func complete(_ id: Int, _ result: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: result),
              let json = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.Green79Host?.complete(\(id), \(json))")
    }

    private func save(id: Int, request: [String: Any]) {
        guard export == nil, presentedViewController == nil,
              let name = request["name"] as? String,
              name.range(of: #"^green79-[A-Za-z0-9-]+\.(json|csv)$"#, options: .regularExpression) != nil,
              let contents = request["text"] as? String, contents.utf8.count <= 12_000_000 else {
            complete(id, ["error": "No se pudo preparar el archivo."])
            return
        }
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let file = directory.appendingPathComponent(name)
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try Data(contents.utf8).write(to: file)
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            export = (id, directory)
            present(picker, animated: true)
        } catch {
            try? FileManager.default.removeItem(at: directory)
            complete(id, ["error": "No se pudo preparar el archivo."])
        }
    }

    private func finishExport(_ saved: Bool) {
        guard let export else { return }
        self.export = nil
        try? FileManager.default.removeItem(at: export.temporaryDirectory)
        complete(export.id, ["saved": saved])
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        finishExport(!urls.isEmpty)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finishExport(false)
    }

    private func startDictation(id: Int) {
        guard dictation == nil, presentedViewController == nil else {
            complete(id, ["error": "Ya hay un dictado o un archivo en curso."])
            return
        }
        let session = Dictation(presenter: self) { [weak self] result in
            self?.dictation = nil
            self?.complete(id, result)
        }
        dictation = session
        session.start()
    }
}

private final class Dictation {
    private weak var presenter: UIViewController?
    private let engine = AVAudioEngine()
    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "es-CO"))
    private let request = SFSpeechAudioBufferRecognitionRequest()
    private var task: SFSpeechRecognitionTask?
    private var tap = false
    private var activeAudio = false
    private weak var alert: UIAlertController?
    private var transcript = ""
    private var completion: (([String: Any]) -> Void)?

    init(presenter: UIViewController, completion: @escaping ([String: Any]) -> Void) {
        self.presenter = presenter
        self.completion = completion
    }

    func start() {
        SFSpeechRecognizer.requestAuthorization { [weak self] allowed in
            DispatchQueue.main.async {
                guard let self, self.completion != nil else { return }
                guard allowed == .authorized else {
                    self.finish(["error": "Activa el reconocimiento de voz o usa el dictado del teclado."])
                    return
                }
                AVAudioSession.sharedInstance().requestRecordPermission { [weak self] microphone in
                    DispatchQueue.main.async {
                        guard let self, self.completion != nil else { return }
                        if microphone { self.record() }
                        else { self.finish(["error": "Activa el micrófono o escribe la frase."]) }
                    }
                }
            }
        }
    }

    private func record() {
        guard let recognizer, recognizer.isAvailable, let presenter, presenter.presentedViewController == nil else {
            finish(["error": "El dictado no está disponible. Puedes escribir la frase."])
            return
        }

        do {
            let audio = AVAudioSession.sharedInstance()
            try audio.setCategory(.record, mode: .measurement, options: .duckOthers)
            try audio.setActive(true)
            activeAudio = true
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.channelCount > 0, format.sampleRate > 0 else {
                finish(["error": "El micrófono no está disponible."])
                return
            }
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { [request] buffer, _ in
                request.append(buffer)
            }
            tap = true
            engine.prepare()
            try engine.start()
            request.shouldReportPartialResults = true
            let dialog = UIAlertController(title: "Dictado de Green79",
                                           message: "Dicta tu golpe o marcador. Toca Listo al terminar.",
                                           preferredStyle: .alert)
            dialog.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { [weak self] _ in
                self?.finish(["text": ""])
            })
            dialog.addAction(UIAlertAction(title: "Listo", style: .default) { [weak self] _ in
                self?.finish(["text": self?.transcript ?? ""])
            })
            alert = dialog
            presenter.present(dialog, animated: true)
            task = recognizer.recognitionTask(with: request) { [weak self] result, error in
                DispatchQueue.main.async {
                    guard let self, self.completion != nil else { return }
                    if let result { self.transcript = result.bestTranscription.formattedString }
                    if result?.isFinal == true {
                        self.finish(["text": self.transcript])
                    } else if error != nil {
                        self.finish(self.transcript.isEmpty
                            ? ["error": "No se pudo reconocer la frase. Puedes usar el teclado."]
                            : ["text": self.transcript])
                    }
                }
            }
        } catch {
            finish(["error": "No se pudo iniciar el micrófono."])
        }
    }

    private func finish(_ result: [String: Any]) {
        guard let completion else { return }
        self.completion = nil
        engine.stop()
        if tap { engine.inputNode.removeTap(onBus: 0) }
        request.endAudio()
        task?.cancel()
        if activeAudio { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        alert?.dismiss(animated: true)
        completion(result)
    }
}
