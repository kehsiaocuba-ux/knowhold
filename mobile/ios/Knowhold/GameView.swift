// The game itself: a WKWebView that is given the game's files from inside the app.
//
// The files are served at knowhold://localhost/ instead of being opened as plain files, so that the game has one
// address of its own. iOS keeps the saved games, the Hall of Fame and the options per address, so they are
// still there the next time the app is opened.

import SwiftUI
import UIKit
import WebKit

struct GameView: UIViewRepresentable {
    func makeCoordinator() -> GameFiles {
        GameFiles()
    }

    func makeUIView(context: Context) -> WKWebView {
        let settings = WKWebViewConfiguration()
        settings.setURLSchemeHandler(context.coordinator, forURLScheme: GameFiles.scheme)
        settings.allowsInlineMediaPlayback = true
        settings.mediaTypesRequiringUserActionForPlayback = []
        // The page hands files to the app this way (see src/web/main.ts).
        settings.userContentController.add(context.coordinator, name: "knowholdSave")

        let web = WKWebView(frame: .zero, configuration: settings)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.scrollView.bounces = false
        web.backgroundColor = UIColor(red: 0.93, green: 0.95, blue: 1, alpha: 1)
        web.isOpaque = false
        context.coordinator.web = web
        if let start = URL(string: "\(GameFiles.scheme)://localhost/index.html") {
            web.load(URLRequest(url: start))
        }
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}
}

/// Answers every request of the game from the files inside the app, and keeps files the game makes.
final class GameFiles: NSObject, WKURLSchemeHandler, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    static let scheme = "knowhold"
    weak var web: WKWebView?

    // MARK: the game's files

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let folder = Bundle.main.url(forResource: "web", withExtension: nil) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        var path = url.path
        if path.isEmpty || path == "/" || path.hasSuffix("/") { path += "index.html" }
        if path.contains("..") { path = "/index.html" }
        let file = folder.appendingPathComponent(String(path.dropFirst()))
        guard let data = try? Data(contentsOf: file) else {
            let missing = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)
            if let missing { task.didReceive(missing) }
            task.didReceive(Data())
            task.didFinish()
            return
        }
        let headers = [
            "Content-Type": GameFiles.mime(file.pathExtension),
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache",
        ]
        if let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) {
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } else {
            task.didFailWithError(URLError(.cannotParseResponse))
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    /// What kind of file a name is, by its ending.
    static func mime(_ ending: String) -> String {
        switch ending.lowercased() {
        case "html": return "text/html"
        case "js", "mjs": return "text/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "pdf": return "application/pdf"
        case "txt", "md": return "text/plain"
        default: return "application/octet-stream"
        }
    }

    // MARK: links

    /// A link to another website (the project page) is opened by Safari; the game's own links stay here.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else {
            decisionHandler(.allow)
            return
        }
        if url.scheme == GameFiles.scheme {
            decisionHandler(.allow)
            return
        }
        if action.navigationType == .linkActivated {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.cancel)
    }

    /// A link that asks for a new window (the player's guide): show it in this one instead.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url {
            if url.scheme == GameFiles.scheme {
                webView.load(action.request)
            } else {
                UIApplication.shared.open(url)
            }
        }
        return nil
    }

    // MARK: files the game makes

    /// The page sends { name, base64, type }: the file is written and the usual iOS share sheet opens.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let name = body["name"] as? String,
              let base64 = body["base64"] as? String,
              let data = Data(base64Encoded: base64) else { return }
        let safe = name.replacingOccurrences(of: "/", with: "_")
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
        guard (try? data.write(to: file)) != nil else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        guard let view = web, let screen = view.window?.rootViewController else { return }
        // On an iPad the sheet needs a place to come from.
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        screen.present(sheet, animated: true)
    }
}
