package app.green79.golf;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

public final class Green79Activity extends Activity {
    private static final String LOCAL_HOST = "appassets.androidplatform.net";
    private static final String LOCAL_URL = "https://" + LOCAL_HOST + "/";
    private static final Pattern ASSET = Pattern.compile("[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)?(?:/[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)?)*");
    private static final Pattern EXPORT = Pattern.compile("green79-[a-zA-Z0-9-]+\\.(json|csv)");
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private static final int PICK = 71, CAPTURE = 72, SPEECH = 73, SAVE = 74, CAMERA = 75;

    private WebView page;
    private NativeDrive drive;
    private ValueCallback<Uri[]> fileSelection;
    private PermissionRequest cameraRequest;
    private Integer speechId;
    private SaveFile saveFile;

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        FrameLayout layout = new FrameLayout(this);
        layout.setBackgroundColor(0xff0e2a20);
        layout.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        page = new WebView(this);
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setDomStorageEnabled(true);
        page.getSettings().setMediaPlaybackRequiresUserGesture(false);
        // The YouTube player (served from the published Green79 page) needs its own cookies.
        android.webkit.CookieManager.getInstance().setAcceptCookie(true);
        android.webkit.CookieManager.getInstance().setAcceptThirdPartyCookies(page, true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        page.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView webView, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isLocal(url)) return false;
                if (!request.isForMainFrame() && isVideoEmbed(url)) return false;
                if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException error) {
                        Toast.makeText(Green79Activity.this, "Activa un navegador para abrir el enlace.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView webView, WebResourceRequest request) {
                if (isLocal(request.getUrl())) return localResponse(request);
                // The official YouTube player loads inside an iframe; let the WebView fetch it directly.
                if (isVideoEmbed(request.getUrl())) return null;
                return emptyResponse(403, "Forbidden", Collections.emptyMap());
            }
        });
        page.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileSelection != null) fileSelection.onReceiveValue(null);
                fileSelection = callback;
                Intent picker = params.createIntent();
                if (params.isCaptureEnabled()) {
                    try {
                        startActivityForResult(new Intent(MediaStore.ACTION_VIDEO_CAPTURE), CAPTURE);
                        return true;
                    } catch (ActivityNotFoundException ignored) {
                        // Devices without a camera app can still choose an existing video.
                    }
                }
                try {
                    startActivityForResult(picker, PICK);
                } catch (ActivityNotFoundException error) {
                    fileSelection = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String video = PermissionRequest.RESOURCE_VIDEO_CAPTURE;
                if (!isLocal(request.getOrigin()) || request.getResources().length != 1
                        || !video.equals(request.getResources()[0]) || cameraRequest != null) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[]{video});
                } else {
                    cameraRequest = request;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
                }
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (cameraRequest == request) cameraRequest = null;
            }
        });
        drive = new NativeDrive(this, this::respond);
        page.addJavascriptInterface(new Host(), "Green79Android");
        layout.addView(page, new FrameLayout.LayoutParams(-1, -1));
        setContentView(layout);
        layout.requestApplyInsets();
        if (savedState == null || page.restoreState(savedState) == null) page.loadUrl(LOCAL_URL);
    }

    /** Published Green79 page that hosts the YouTube player with an identifiable web origin. */
    private static final String PAGES_HOST = "guillermogiraldofac-lab.github.io";
    private static final String[] VIDEO_HOSTS = {"youtube-nocookie.com", "youtube.com", "ytimg.com",
            "googlevideo.com", "ggpht.com", "gstatic.com", "google.com", "googleapis.com",
            PAGES_HOST};

    /** Hosts used by the official YouTube embedded player (www.youtube-nocookie.com/embed). */
    private static boolean isVideoEmbed(Uri url) {
        String host = url.getHost();
        if (!"https".equals(url.getScheme()) || host == null) return false;
        for (String allowed : VIDEO_HOSTS) {
            if (host.equals(allowed) || host.endsWith("." + allowed)) return true;
        }
        return false;
    }

    private static boolean isLocal(Uri url) {
        return "https".equals(url.getScheme()) && LOCAL_HOST.equals(url.getAuthority());
    }

    private WebResourceResponse localResponse(WebResourceRequest request) {
        String path = request.getUrl().getPath();
        String name = path == null || path.equals("/") ? "index.html" : path.substring(1);
        if (!ASSET.matcher(name).matches()) return emptyResponse(404, "Not Found", Collections.emptyMap());
        String extension = name.substring(name.lastIndexOf('.') + 1);
        String mime = extension.equals("js") ? "application/javascript"
                : extension.equals("woff2") ? "font/woff2"
                : MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
        if (mime == null) mime = "application/octet-stream";
        String encoding = mime.startsWith("text/") || extension.equals("js") ? "UTF-8" : null;
        try {
            InputStream stream = getAssets().open("web/" + name);
            if (!extension.equals("mp4")) return new WebResourceResponse(mime, encoding, stream);
            byte[] bytes;
            try (InputStream media = stream; ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[8192];
                for (int count; (count = media.read(chunk)) != -1;) buffer.write(chunk, 0, count);
                bytes = buffer.toByteArray();
            }
            return videoResponse(bytes, request.getRequestHeaders());
        } catch (IOException error) {
            return emptyResponse(404, "Not Found", Collections.emptyMap());
        }
    }

    private static WebResourceResponse videoResponse(byte[] data, Map<String,String> requestHeaders) {
        Map<String,String> responseHeaders = new HashMap<>();
        responseHeaders.put("Accept-Ranges", "bytes");
        String range = null;
        for (Map.Entry<String,String> entry : requestHeaders.entrySet()) {
            if ("range".equalsIgnoreCase(entry.getKey())) range = entry.getValue();
        }
        if (range == null) {
            responseHeaders.put("Content-Length", Integer.toString(data.length));
            return new WebResourceResponse("video/mp4", null, 200, "OK", responseHeaders, new ByteArrayInputStream(data));
        }
        Matcher match = RANGE.matcher(range.trim());
        if (match.matches()) {
            try {
                String first = match.group(1), last = match.group(2);
                long start = first.isEmpty() ? Math.max(0, data.length - Long.parseLong(last)) : Long.parseLong(first);
                long end = first.isEmpty() || last.isEmpty() ? data.length - 1
                        : Math.min(data.length - 1, Long.parseLong(last));
                if (start <= end && end < data.length) {
                    int length = (int) (end - start + 1);
                    responseHeaders.put("Content-Range", "bytes " + start + "-" + end + "/" + data.length);
                    responseHeaders.put("Content-Length", Integer.toString(length));
                    return new WebResourceResponse("video/mp4", null, 206, "Partial Content",
                            responseHeaders, new ByteArrayInputStream(data, (int) start, length));
                }
            } catch (NumberFormatException ignored) {
                // Out-of-range values get the same response as invalid byte intervals.
            }
        }
        responseHeaders.put("Content-Range", "bytes */" + data.length);
        return emptyResponse(416, "Range Not Satisfiable", responseHeaders);
    }

    private static WebResourceResponse emptyResponse(int code, String reason, Map<String,String> headers) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason, headers, new ByteArrayInputStream(new byte[0]));
    }

    private final class Host {
        @JavascriptInterface
        public boolean supportsDrive() { return true; }

        @JavascriptInterface
        public void postMessage(String body) {
            if (body == null || body.length() > 12_100_000) return;
            try {
                JSONObject request = new JSONObject(body);
                int id = request.getInt("id");
                runOnUiThread(() -> {
                    if (isFinishing() || page == null || page.getUrl() == null || !isLocal(Uri.parse(page.getUrl()))) return;
                    String method = request.optString("method");
                    switch (method) {
                        case "speech": startDictation(id); break;
                        case "saveFile": chooseDestination(id, request); break;
                        case "profileHash": deriveProfileHash(id, request); break;
                        default: drive.perform(id, method, request);
                    }
                });
            } catch (JSONException ignored) {}
        }
    }

    private void deriveProfileHash(int id, JSONObject request) {
        String password = request.optString("password");
        String encodedSalt = request.optString("salt");
        if (password.length() < 8 || password.length() > 128 || !encodedSalt.matches("[a-f0-9]{32}")) {
            respond(id, "error", "No se pudo verificar la contraseña.");
            return;
        }
        byte[] salt = new byte[16];
        for (int index = 0; index < salt.length; index++) {
            salt[index] = (byte) Integer.parseInt(encodedSalt.substring(index * 2, index * 2 + 2), 16);
        }
        char[] characters = password.toCharArray();
        new Thread(() -> {
            PBEKeySpec spec = new PBEKeySpec(characters, salt, 600_000, 256);
            try {
                byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
                StringBuilder text = new StringBuilder(64);
                for (byte value : hash) {
                    text.append(Character.forDigit((value & 255) >>> 4, 16));
                    text.append(Character.forDigit(value & 15, 16));
                }
                runOnUiThread(() -> respond(id, "hash", text.toString()));
            } catch (GeneralSecurityException error) {
                runOnUiThread(() -> respond(id, "error", "Este Android no pudo proteger la contraseña."));
            } finally {
                spec.clearPassword();
                Arrays.fill(characters, '\0');
            }
        }, "Green79-profile").start();
    }

    private void startDictation(int id) {
        if (speechId != null) {
            respond(id, "error", "Ya hay un dictado en curso.");
            return;
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-CO")
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            speechId = id;
            startActivityForResult(intent, SPEECH);
        } catch (ActivityNotFoundException error) {
            speechId = null;
            respond(id, "error", "Usa el micrófono de tu teclado o escribe la frase.");
        }
    }

    private static final class SaveFile {
        final int id;
        final byte[] bytes;
        SaveFile(int id, byte[] bytes) { this.id = id; this.bytes = bytes; }
    }

    private void chooseDestination(int id, JSONObject request) {
        String name = request.optString("name");
        byte[] bytes = request.optString("text").getBytes(StandardCharsets.UTF_8);
        if (!EXPORT.matcher(name).matches() || bytes.length > 12_000_000 || saveFile != null) {
            respond(id, "error", "No se pudo preparar el archivo.");
            return;
        }
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(name.endsWith(".csv") ? "text/csv" : "application/json")
                .putExtra(Intent.EXTRA_TITLE, name);
        try {
            saveFile = new SaveFile(id, bytes);
            startActivityForResult(create, SAVE);
        } catch (ActivityNotFoundException error) {
            saveFile = null;
            respond(id, "error", "Activa el selector de archivos del celular.");
        }
    }

    private void respond(int id, String key, Object value) {
        try { respond(id, new JSONObject().put(key, value)); } catch (JSONException ignored) {}
    }

    private void respond(int id, JSONObject result) {
        if (page == null || isFinishing()) return;
        page.evaluateJavascript("window.Green79Host?.complete(" + id + "," + result + ")", null);
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (drive.onActivityResult(code, result, data)) return;
        if ((code == PICK || code == CAPTURE) && fileSelection != null) {
            ValueCallback<Uri[]> callback = fileSelection;
            fileSelection = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        } else if (code == SPEECH && speechId != null) {
            int id = speechId;
            speechId = null;
            ArrayList<String> alternatives = result == RESULT_OK && data != null
                    ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            respond(id, "text", alternatives == null || alternatives.isEmpty() ? "" : alternatives.get(0));
        } else if (code == SAVE && saveFile != null) {
            SaveFile file = saveFile;
            saveFile = null;
            Uri destination = result == RESULT_OK && data != null ? data.getData() : null;
            if (destination == null) {
                respond(file.id, "saved", false);
                return;
            }
            new Thread(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(destination)) {
                    if (output == null) throw new IOException("No output stream");
                    output.write(file.bytes);
                } catch (IOException | SecurityException error) {
                    runOnUiThread(() -> respond(file.id, "error", "No se pudo guardar el archivo."));
                    return;
                }
                runOnUiThread(() -> respond(file.id, "saved", true));
            }).start();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != CAMERA || cameraRequest == null) return;
        PermissionRequest request = cameraRequest;
        cameraRequest = null;
        if (results.length != 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        } else request.deny();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        page.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override
    public void onBackPressed() {
        if (page.canGoBack()) page.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (fileSelection != null) fileSelection.onReceiveValue(null);
        if (cameraRequest != null) cameraRequest.deny();
        WebView old = page;
        page = null;
        old.removeJavascriptInterface("Green79Android");
        ((FrameLayout) old.getParent()).removeView(old);
        old.destroy();
        super.onDestroy();
    }
}
