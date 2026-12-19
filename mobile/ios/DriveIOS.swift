import CryptoKit
import Foundation
import GoogleSignIn
import UIKit

/// Google Drive and Sheets for the web view. The access token stays in memory here; JavaScript only
/// remembers the account e-mail per Green79 profile and sends it back in driveRestore.
final class DriveIOS: NSObject, URLSessionTaskDelegate {
    private let scope = "https://www.googleapis.com/auth/drive.file"
    private let limit = 4_600_000
    private let chunkLimit = 4 * 1024 * 1024
    private let videoLimit = 300 * 1024 * 1024
    private let identifier = "[A-Za-z0-9_-]{8,120}"
    private let rejected = "Dirección de Google Drive no admitida."
    private var accessToken: String?
    /// E-mail of the Google account that owns accessToken.
    private var owner: String?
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
        case "driveAuthorize":
            authorize(hint: payload["account"] as? String, presenting: presenting, finish: finish)
        case "driveRestore":
            restore(account: payload["account"] as? String, finish: finish)
        case "driveStatus":
            finish(["connected": accessToken != nil, "account": owner ?? ""])
        case "driveDisconnect":
            accessToken = nil
            owner = nil
            // forget=false (closing a Green79 profile) keeps the Google session for a silent restore.
            if (payload["forget"] as? Bool) ?? true, Self.clientID != nil { GIDSignIn.sharedInstance.signOut() }
            finish(["disconnected": true])
        case "driveHash":
            let text = (payload["text"] as? String) ?? ""
            guard text.utf8.count <= limit else { finish(["error": "La copia es demasiado grande."]); return }
            let hash = SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
            finish(["digest": hash, "uuid": UUID().uuidString.lowercased()])
        case "driveRequest": send(payload, finish: finish)
        case "driveUpload": upload(payload, finish: finish)
        default: finish(["error": "Esta acción no está disponible."])
        }
    }

    // MARK: - Authorization

    private func validEmail(_ value: String?) -> String? {
        guard let value, value.count <= 254,
              value.range(of: #"^[^\s@"'<>]+@[^\s@"'<>]+$"#, options: .regularExpression) != nil else { return nil }
        return value
    }

    private func granted(_ user: GIDGoogleUser) -> Bool {
        user.grantedScopes?.contains(scope) == true
    }

    private func same(_ user: GIDGoogleUser, _ email: String) -> Bool {
        user.profile?.email.lowercased() == email.lowercased()
    }

    /// Keeps the token in memory and describes it for JavaScript (never the token itself).
    private func adopt(_ user: GIDGoogleUser) -> [String: Any]? {
        let expiration = Int(user.accessToken.expirationDate?.timeIntervalSinceNow ?? 3000)
        guard expiration > 0, let email = user.profile?.email else { return nil }
        accessToken = user.accessToken.tokenString
        owner = email
        return ["expires_in": expiration, "selectedAccount": email]
    }

    private func authorize(hint: String?, presenting: UIViewController, finish: @escaping ([String: Any]) -> Void) {
        guard let client = Self.clientID, !consentPending else {
            finish(["error": "La conexión con Google aún no está disponible."])
            return
        }
        consentPending = true
        accessToken = nil
        owner = nil
        let google = GIDSignIn.sharedInstance
        google.configuration = GIDConfiguration(clientID: client)
        let done: (GIDGoogleUser?) -> Void = { [weak self] user in
            DispatchQueue.main.async {
                guard let self else { return }
                self.consentPending = false
                guard let user, self.granted(user), let result = self.adopt(user) else {
                    finish(["error": "Elige tu cuenta de Google y autoriza el acceso a las copias de Green79."])
                    return
                }
                finish(result)
            }
        }
        let remembered = validEmail(hint)
        if let remembered, let user = google.currentUser, same(user, remembered) {
            // Same account as before: no account picker. Ask only for the missing permission.
            if granted(user) {
                user.refreshTokensIfNeeded { fresh, _ in done(fresh) }
            } else {
                user.addScopes([scope], presenting: presenting) { result, _ in done(result?.user) }
            }
            return
        }
        // A different or unknown account: start clean so Google shows the account picker.
        google.signOut()
        google.signIn(withPresenting: presenting, hint: remembered, additionalScopes: [scope]) { result, _ in
            done(result?.user)
        }
    }

    /// Reconnects without any Google screen: the current or previous Google session must belong to
    /// the remembered account and already include the Drive permission.
    private func restore(account: String?, finish: @escaping ([String: Any]) -> Void) {
        guard let client = Self.clientID, !consentPending, let email = validEmail(account) else {
            finish(["restored": false])
            return
        }
        let google = GIDSignIn.sharedInstance
        google.configuration = GIDConfiguration(clientID: client)
        let resume: (GIDGoogleUser?) -> Void = { [weak self] user in
            guard let self, let user, self.same(user, email), self.granted(user) else {
                finish(["restored": false])
                return
            }
            user.refreshTokensIfNeeded { fresh, error in
                DispatchQueue.main.async {
                    guard error == nil, let fresh, self.granted(fresh), !self.consentPending,
                          var result = self.adopt(fresh) else {
                        finish(["restored": false])
                        return
                    }
                    result["restored"] = true
                    finish(result)
                }
            }
        }
        if let user = google.currentUser {
            resume(user)
        } else if google.hasPreviousSignIn() {
            google.restorePreviousSignIn { user, _ in
                DispatchQueue.main.async { resume(user) }
            }
        } else {
            finish(["restored": false])
        }
    }

    /// Refreshes the access token when it is close to expiring (GoogleSignIn decides) before a request.
    private func freshToken(_ body: @escaping (String?, String?) -> Void) {
        guard accessToken != nil, let email = owner, let user = GIDSignIn.sharedInstance.currentUser, same(user, email) else {
            body(nil, nil)
            return
        }
        user.refreshTokensIfNeeded { [weak self] fresh, error in
            DispatchQueue.main.async {
                guard let self, self.owner == email, error == nil, let fresh else {
                    body(nil, nil)
                    return
                }
                self.accessToken = fresh.accessToken.tokenString
                body(self.accessToken, email)
            }
        }
    }

    // MARK: - Requests

    private func send(_ payload: [String: Any], finish: @escaping ([String: Any]) -> Void) {
        let method = (payload["httpMethod"] as? String) ?? ""
        let mime = (payload["contentType"] as? String) ?? ""
        let body = Data(((payload["body"] as? String) ?? "").utf8)
        guard accessToken != nil else {
            finish(["error": "Conecta tu Google Drive."])
            return
        }
        guard body.count <= limit, let target = payload["url"] as? String, let url = URL(string: target),
              allowed(method: method, url: url, mime: mime, size: body.count) else {
            finish(["error": rejected])
            return
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        if method == "POST" {
            request.setValue(mime, forHTTPHeaderField: "Content-Type")
            request.httpBody = body
        }
        dispatch(request, upload: false, finish: finish)
    }

    /// One chunk of a resumable video upload, received as base64 because the bridge carries strings.
    private func upload(_ payload: [String: Any], finish: @escaping ([String: Any]) -> Void) {
        guard accessToken != nil else {
            finish(["error": "Conecta tu Google Drive."])
            return
        }
        let encoded = (payload["data"] as? String) ?? ""
        let range = (payload["contentRange"] as? String) ?? ""
        guard encoded.utf8.count <= (chunkLimit / 3 + 1) * 4,
              let body = encoded.isEmpty ? Optional(Data()) : Data(base64Encoded: encoded),
              let target = payload["url"] as? String, let url = URL(string: target),
              uploadSession(url), uploadRange(range, length: body.count) else {
            finish(["error": rejected])
            return
        }
        var request = URLRequest(url: url)
        request.httpMethod = "PUT"
        request.timeoutInterval = 60
        request.setValue(range, forHTTPHeaderField: "Content-Range")
        request.httpBody = body
        dispatch(request, upload: true, finish: finish)
    }

    private func dispatch(_ request: URLRequest, upload: Bool, finish: @escaping ([String: Any]) -> Void) {
        freshToken { [weak self] token, email in
            guard let self else { return }
            guard let token, let email else {
                finish(["error": "Conecta tu Google Drive."])
                return
            }
            var request = request
            request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
            self.session.dataTask(with: request) { [weak self] data, response, _ in
                DispatchQueue.main.async {
                    guard let self, self.accessToken != nil, self.owner == email else {
                        finish(["error": "La cuenta de Drive cambió."])
                        return
                    }
                    guard let reply = response as? HTTPURLResponse, let data, data.count <= self.limit else {
                        finish(["error": "Drive no respondió. Verifica tu conexión."])
                        return
                    }
                    var result: [String: Any] = ["status": reply.statusCode, "body": String(decoding: data, as: UTF8.self)]
                    if let location = reply.value(forHTTPHeaderField: "Location"), let next = URL(string: location),
                       self.uploadSession(next) {
                        result["location"] = location
                    }
                    if upload {
                        let range = reply.value(forHTTPHeaderField: "Range") ?? ""
                        result["range"] = range.range(of: #"^bytes=0-\d{1,10}$"#, options: .regularExpression) != nil ? range : ""
                    }
                    finish(result)
                }
            }.resume()
        }
    }

    // MARK: - Whitelist

    private func matches(_ value: String, _ pattern: String) -> Bool {
        value.range(of: "^" + pattern + "$", options: .regularExpression) != nil
    }

    /// Exactly the Google endpoints Green79 uses: Drive files, folders and permissions, multipart
    /// backups, resumable upload sessions, and Sheets on the app's own workbook.
    private func allowed(method: String, url: URL, mime: String, size: Int) -> Bool {
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil, url.fragment == nil,
              let host = url.host else { return false }
        let path = url.path
        let query = url.query
        if host == "sheets.googleapis.com" {
            if method == "GET" {
                return size == 0 && (matches(path, "/v4/spreadsheets/" + identifier)
                    || matches(path, "/v4/spreadsheets/" + identifier + "/values:batchGet"))
            }
            return method == "POST" && mime == "application/json"
                && matches(path, "/v4/spreadsheets/" + identifier + ":batchUpdate")
        }
        guard host == "www.googleapis.com" else { return false }
        switch method {
        case "GET":
            return size == 0 && (path == "/drive/v3/about" || path == "/drive/v3/files"
                || matches(path, "/drive/v3/files/" + identifier)
                || matches(path, "/drive/v3/files/" + identifier + "/permissions"))
        case "POST":
            if path == "/drive/v3/files" || matches(path, "/drive/v3/files/" + identifier + "/permissions") {
                return mime == "application/json"
            }
            guard path == "/upload/drive/v3/files" else { return false }
            if mime == "application/json" { return query == "uploadType=resumable" }
            return matches(mime, "multipart/related; boundary=green79-[A-Fa-f0-9-]+")
        case "DELETE":
            return size == 0 && matches(path, "/drive/v3/files/" + identifier + "/permissions/[A-Za-z0-9_-]{1,120}")
        default:
            return false
        }
    }

    private func uploadSession(_ url: URL) -> Bool {
        guard url.scheme == "https", url.host == "www.googleapis.com", url.user == nil, url.password == nil,
              url.port == nil, url.fragment == nil, url.path == "/upload/drive/v3/files", let query = url.query else {
            return false
        }
        return matches(query, "(?:uploadType=resumable&)?upload_id=[A-Za-z0-9_.-]{8,512}")
    }

    private func uploadRange(_ range: String, length: Int) -> Bool {
        guard length <= chunkLimit,
              let pattern = try? NSRegularExpression(pattern: #"^bytes (?:(\d{1,10})-(\d{1,10})|\*)/(\d{1,10})$"#),
              let match = pattern.firstMatch(in: range, range: NSRange(range.startIndex..., in: range)),
              let totalRange = Range(match.range(at: 3), in: range), let total = Int(range[totalRange]),
              total > 0, total <= videoLimit else { return false }
        guard let startRange = Range(match.range(at: 1), in: range), let endRange = Range(match.range(at: 2), in: range),
              let start = Int(range[startRange]), let end = Int(range[endRange]) else {
            return length == 0
        }
        return start <= end && end < total && end - start + 1 == length
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
