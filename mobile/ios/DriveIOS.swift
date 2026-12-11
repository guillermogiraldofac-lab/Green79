import CryptoKit
import Foundation
import GoogleSignIn
import UIKit

final class DriveIOS: NSObject, URLSessionTaskDelegate {
    private let scope = "https://www.googleapis.com/auth/drive.file"
    private let limit = 4_600_000
    private var accessToken: String?
    private var consentPending = false

    static var clientID: String? {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String,
              id.range(of: #"^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$"#, options: .regularExpression) != nil else {
            return nil
        }
        return id
    }

    lazy private var session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 20
        return URLSession(configuration: configuration, delegate: self, delegateQueue: nil)
    }()

    func perform(_ method: String, payload: [String: Any], presenting: UIViewController,
                 finish: @escaping ([String: Any]) -> Void) {
        switch method {
        case "driveAuthorize": authorize(presenting: presenting, finish: finish)
        case "driveDisconnect":
            accessToken = nil
            if Self.clientID != nil { GIDSignIn.sharedInstance.signOut() }
            finish(["disconnected": true])
        case "driveHash":
            let text = (payload["text"] as? String) ?? ""
            guard text.utf8.count <= limit else { finish(["error": "La copia es demasiado grande."]); return }
            let hash = SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
            finish(["digest": hash, "uuid": UUID().uuidString.lowercased()])
        case "driveRequest": send(payload, finish: finish)
        default: finish(["error": "Esta acción no está disponible."])
        }
    }

    private func authorize(presenting: UIViewController, finish: @escaping ([String: Any]) -> Void) {
        guard let client = Self.clientID, !consentPending else {
            finish(["error": "La conexión con Google aún no está disponible."])
            return
        }
        consentPending = true
        accessToken = nil
        let google = GIDSignIn.sharedInstance
        google.configuration = GIDConfiguration(clientID: client)
        google.signOut()
        google.signIn(withPresenting: presenting, hint: nil, additionalScopes: [scope]) { [weak self] result, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                self.consentPending = false
                guard let user = result?.user, user.grantedScopes?.contains(self.scope) == true else {
                    finish(["error": "Elige tu cuenta de Google y autoriza el acceso a las copias de Green79."])
                    return
                }
                let expiration = Int(user.accessToken.expirationDate?.timeIntervalSinceNow ?? 2700)
                guard expiration > 0 else {
                    finish(["error": "Vuelve a conectar tu Google Drive."])
                    return
                }
                self.accessToken = user.accessToken.tokenString
                finish(["expires_in": expiration])
            }
        }
    }

    private func send(_ payload: [String: Any], finish: @escaping ([String: Any]) -> Void) {
        guard let token = accessToken else {
            finish(["error": "Conecta tu Google Drive."])
            return
        }
        let method = (payload["method"] as? String) ?? ""
        let mime = (payload["contentType"] as? String) ?? ""
        let body = Data(((payload["body"] as? String) ?? "").utf8)
        guard body.count <= limit, let target = payload["url"] as? String,
              let url = URL(string: target), url.scheme == "https", url.host == "www.googleapis.com",
              url.user == nil, url.password == nil, url.port == nil, url.fragment == nil,
              allowed(method: method, path: url.path, mime: mime, size: body.count) else {
            finish(["error": "Dirección de Google Drive no admitida."])
            return
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        if method == "POST" {
            request.setValue(mime, forHTTPHeaderField: "Content-Type")
            request.httpBody = body
        }
        session.dataTask(with: request) { [weak self] data, response, _ in
            DispatchQueue.main.async {
                guard let self, self.accessToken == token else {
                    finish(["error": "La cuenta de Drive cambió."])
                    return
                }
                guard let reply = response as? HTTPURLResponse, let data, data.count <= self.limit else {
                    finish(["error": "Drive no respondió. Verifica tu conexión."])
                    return
                }
                finish(["status": reply.statusCode, "body": String(decoding: data, as: UTF8.self)])
            }
        }.resume()
    }

    private func allowed(method: String, path: String, mime: String, size: Int) -> Bool {
        if method == "GET" {
            return size == 0 && (path == "/drive/v3/about" || path == "/drive/v3/files"
                || path.range(of: #"^/drive/v3/files/[A-Za-z0-9_-]{8,120}$"#, options: .regularExpression) != nil)
        }
        return method == "POST" && ((path == "/drive/v3/files" && mime == "application/json")
            || (path == "/upload/drive/v3/files"
                && mime.range(of: #"^multipart/related; boundary=green79-[A-Fa-f0-9-]+$"#, options: .regularExpression) != nil))
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
