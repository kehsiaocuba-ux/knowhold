package io.github.kehsiaocuba_ux.knowhold;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Gives the WebView the game's files, which are inside the app (assets/web, put there by npm run android).
 *
 * The page is opened at https://appassets.androidplatform.net/ — an address Google keeps for this, which never
 * goes out to the internet. Every request for it is answered here from the app's own files, so the game has a
 * proper web address (its saved games are kept per address) without any connection.
 */
class GameFiles extends WebViewClient {
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/index.html";

    private final MainActivity activity;
    private final AssetManager assets;

    GameFiles(MainActivity activity) {
        this.activity = activity;
        this.assets = activity.getAssets();
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!ours(uri)) return null;
        return response(uri.getPath());
    }

    /**
     * A link the player follows. (The older way of asking, which every Android from 5 on understands: the newer
     * one needs Android 7.)
     */
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, String url) {
        Uri uri = Uri.parse(url);
        String path = uri.getPath();
        if (ours(uri)) {
            // The player's guide is a PDF: a reader of the phone shows it, as the WebView cannot.
            if (path != null && path.endsWith(".pdf")) {
                activity.openAsset(path);
                return true;
            }
            return false;
        }
        activity.openOutside(uri);
        return true;
    }

    /** The page itself could not be shown: tell the player, so the window is not simply empty. */
    @Override
    public void onReceivedError(WebView view, int code, String message, String failingUrl) {
        activity.showProblem();
    }

    /** True for the game's own address. */
    static boolean ours(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost());
    }

    /** One file of the game, read from the app's assets. A file that is not there gives a plain 404. */
    WebResourceResponse response(String path) {
        String name = assetName(path);
        String type = mime(name);
        try {
            // ACCESS_STREAMING reads the file bit by bit, so even the biggest one is no trouble.
            return new WebResourceResponse(type, charset(type), 200, "OK", headers(), assets.open(name, AssetManager.ACCESS_STREAMING));
        } catch (IOException missing) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers(), new ByteArrayInputStream(new byte[0]));
        }
    }

    /** The name of the asset for a web path: /assets/app.js becomes web/assets/app.js. */
    static String assetName(String path) {
        String clean = path == null || path.isEmpty() ? "/" : path;
        if (clean.contains("..")) clean = "/";
        if (clean.endsWith("/")) clean = clean + "index.html";
        return "web" + clean;
    }

    /** Everything written as text is written in UTF-8 (the accents of Spanish and French); pictures have none. */
    private static String charset(String type) {
        return type.startsWith("text/") || type.equals("application/json") || type.equals("application/manifest+json") || type.equals("image/svg+xml")
            ? "utf-8"
            : null;
    }

    private static Map<String, String> headers() {
        Map<String, String> headers = new HashMap<String, String>();
        // The files change when the app is updated, so the WebView should not keep old ones.
        headers.put("Cache-Control", "no-cache");
        return headers;
    }

    /** What kind of file a name is, by its ending. */
    static String mime(String name) {
        String lower = name == null ? "" : name.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".txt") || lower.endsWith(".md")) return "text/plain";
        return "application/octet-stream";
    }
}
