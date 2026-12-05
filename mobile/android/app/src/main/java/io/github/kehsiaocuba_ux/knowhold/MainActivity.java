package io.github.kehsiaocuba_ux.knowhold;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.widget.TextView;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Knowhold on Android: the whole game (the web version, in the app's assets) shown in a WebView.
 *
 * The app asks for no permissions at all. Nothing is sent anywhere: GameFiles answers every request from the
 * files inside the app, and a link to anything else is handed to the phone's browser.
 */
public class MainActivity extends Activity {
    /** The request number of the file chooser (opening a saved game kept as a file). */
    private static final int PICK_FILE = 1;

    private WebView web;
    /** The page is waiting for the player to choose a file (null when it is not). */
    private ValueCallback<Uri[]> waitingForFile;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        try {
            startGame(saved);
        } catch (Throwable noWebView) {
            // A phone without the Android System WebView (very rare): say so instead of closing.
            TextView message = new TextView(this);
            message.setText(R.string.no_web_view);
            message.setPadding(48, 96, 48, 48);
            setContentView(message);
        }
    }

    private void startGame(Bundle saved) {
        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setBackgroundColor(0xFFEEF2FF);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        // The saved games, the Hall of Fame and the options are kept by the page itself, on this phone.
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setAllowFileAccess(false);
        web.setWebViewClient(new GameFiles(this));
        web.setWebChromeClient(new Chooser());
        // Only the game's own files are ever loaded (see GameFiles), so this bridge is only for the game.
        web.addJavascriptInterface(new Files(this), "KnowholdAndroid");
        web.setKeepScreenOn(true);
        // In a test build the game can be looked at from a computer (chrome://inspect); not in a real one.
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        setContentView(web);
        if (saved != null) {
            web.restoreState(saved);
        } else {
            web.loadUrl(GameFiles.START_URL);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    /** Something went wrong with the game's own files: say it instead of showing an empty window. */
    void showProblem() {
        Toast.makeText(this, R.string.cannot_start, Toast.LENGTH_LONG).show();
    }

    // ---------- files ----------

    /**
     * Files the game makes: the Hall of Fame as a PDF and saved games kept as files. The page calls
     * KnowholdAndroid.save(...) (see src/web/main.ts); the app writes the file and lets the player choose what
     * to do with it.
     */
    public static class Files {
        private final MainActivity activity;

        Files(MainActivity activity) {
            this.activity = activity;
        }

        @JavascriptInterface
        public void save(final String name, final String base64, final String type) {
            final byte[] data;
            try {
                data = Base64.decode(base64, Base64.DEFAULT);
            } catch (IllegalArgumentException broken) {
                return;
            }
            // The page calls this from its own thread; everything to do with windows happens on the main one.
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    File file = activity.write(name, data);
                    if (file != null) activity.share(file, type);
                }
            });
        }
    }

    /** Opens the player's guide (a PDF inside the app) with a PDF reader of the phone. */
    void openAsset(String path) {
        String asset = GameFiles.assetName(path);
        String name = asset.substring(asset.lastIndexOf('/') + 1);
        try {
            InputStream from = getAssets().open(asset);
            File file = copy(from, name);
            if (file != null) share(file, GameFiles.mime(name));
        } catch (IOException missing) {
            Toast.makeText(this, R.string.cannot_open, Toast.LENGTH_SHORT).show();
        }
    }

    /** A link to another website (the project page): the phone's own browser opens it. */
    void openOutside(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, R.string.cannot_open, Toast.LENGTH_SHORT).show();
        }
    }

    /** Writes a file the game made into the app's own folder, ready to be opened or shared. */
    File write(String name, byte[] data) {
        File file = new File(SavedFiles.folder(this), SavedFiles.safeName(name));
        OutputStream out = null;
        try {
            out = new FileOutputStream(file);
            out.write(data);
            return file;
        } catch (IOException failed) {
            Toast.makeText(this, R.string.cannot_save, Toast.LENGTH_SHORT).show();
            return null;
        } finally {
            close(out);
        }
    }

    private File copy(InputStream from, String name) {
        File file = new File(SavedFiles.folder(this), SavedFiles.safeName(name));
        OutputStream out = null;
        try {
            out = new FileOutputStream(file);
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = from.read(buffer)) > 0) out.write(buffer, 0, read);
            return file;
        } catch (IOException failed) {
            Toast.makeText(this, R.string.cannot_save, Toast.LENGTH_SHORT).show();
            return null;
        } finally {
            close(out);
            close(from);
        }
    }

    private static void close(java.io.Closeable stream) {
        if (stream == null) return;
        try {
            stream.close();
        } catch (IOException ignored) {
            // Nothing more can be done about a file that will not close.
        }
    }

    /** A PDF is opened by a reader; anything else (a saved game) is passed to another app to keep. */
    void share(File file, String type) {
        Uri uri = SavedFiles.uriFor(file);
        boolean view = "application/pdf".equals(type);
        Intent intent = new Intent(view ? Intent.ACTION_VIEW : Intent.ACTION_SEND);
        if (view) {
            intent.setDataAndType(uri, type);
        } else {
            intent.setType(type);
            intent.putExtra(Intent.EXTRA_STREAM, uri);
        }
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(Intent.createChooser(intent, getString(R.string.open_with)));
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, R.string.cannot_open, Toast.LENGTH_SHORT).show();
        }
    }

    // ---------- opening a saved game kept as a file ----------

    private class Chooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (waitingForFile != null) waitingForFile.onReceiveValue(null);
            waitingForFile = callback;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
            pick.addCategory(Intent.CATEGORY_OPENABLE);
            pick.setType("*/*");
            try {
                startActivityForResult(Intent.createChooser(pick, getString(R.string.choose_file)), PICK_FILE);
                return true;
            } catch (ActivityNotFoundException none) {
                waitingForFile = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE && waitingForFile != null) {
            waitingForFile.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            waitingForFile = null;
            return;
        }
        super.onActivityResult(request, result, data);
    }
}
