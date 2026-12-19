package app.green79.golf;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;
import android.util.Base64;

import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;

import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collections;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/**
 * Google Drive and Sheets for the WebView. The access token stays in this activity's memory and is
 * never sent to JavaScript or stored. JavaScript remembers only the account e-mail per Green79
 * profile and passes it back in driveRestore, so the app can reconnect without showing Google screens.
 */
final class NativeDrive {
    private static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    private static final String REQUIRED = "Elige una cuenta de Google y concede acceso a las copias de Green79.";
    private static final String REJECTED = "Dirección de Google Drive no admitida.";
    private static final int CHOOSE_ACCOUNT = 90, CONSENT = 91, MAX_BYTES = 4_600_000, MAX_CHUNK = 4 * 1024 * 1024;
    private static final long MAX_VIDEO = 300L * 1024 * 1024;
    /** AuthorizationResult does not report the token lifetime (usually one hour); JS refreshes before this. */
    private static final int TOKEN_SECONDS = 3000;
    private static final Pattern EMAIL = Pattern.compile("[^\\s@\"'<>]{1,200}@[^\\s@\"'<>]{1,200}");
    private static final String ID = "[A-Za-z0-9_-]{8,120}";
    private static final Pattern CONTENT_RANGE = Pattern.compile("bytes (?:(\\d{1,10})-(\\d{1,10})|\\*)/(\\d{1,10})");
    interface Receiver { void receive(int id, JSONObject result); }

    private final Activity activity;
    private final Receiver receiver;
    private volatile String token;
    /** E-mail of the account that owns {@link #token}. */
    private volatile String owner;
    private Integer pendingId;
    private String pendingAccount;
    private boolean pendingHinted;

    NativeDrive(Activity activity, Receiver receiver) {
        this.activity = activity;
        this.receiver = receiver;
    }

    void perform(int id, String method, JSONObject payload) {
        switch (method) {
            case "driveAuthorize": choose(id, payload.optString("account")); break;
            case "driveRestore": restore(id, payload.optString("account"), payload.optBoolean("invalidate")); break;
            case "driveStatus": status(id); break;
            case "driveDisconnect":
                token = null;
                owner = null;
                if (pendingId != null) fail("Se cerró la conexión con Google.");
                complete(id, "disconnected", true);
                break;
            case "driveHash": hash(id, payload.optString("text")); break;
            case "driveRequest": request(id, payload); break;
            case "driveUpload": upload(id, payload); break;
            default: complete(id, "error", "Esta acción no está disponible.");
        }
    }

    private static boolean validEmail(String value) {
        return value != null && EMAIL.matcher(value).matches();
    }

    private static AuthorizationRequest authorization(String account) {
        return AuthorizationRequest.builder()
                .setAccount(new Account(account, "com.google"))
                .setRequestedScopes(Collections.singletonList(new Scope(SCOPE)))
                .setOptOutIncludingGrantedScopes(true)
                .build();
    }

    private static boolean granted(AuthorizationResult result) {
        String access = result.getAccessToken();
        return !result.hasResolution() && access != null && !access.isEmpty()
                && result.getGrantedScopes() != null && result.getGrantedScopes().contains(SCOPE);
    }

    private boolean playServicesReady() {
        return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity) == ConnectionResult.SUCCESS;
    }

    /** Interactive connection. With a remembered account it skips the account chooser. */
    private void choose(int id, String hint) {
        if (pendingId != null) {
            complete(id, "error", "Ya hay una conexión en curso.");
            return;
        }
        token = null;
        owner = null;
        if (!playServicesReady()) {
            complete(id, "error", "Google Drive necesita los Servicios de Google Play activos y actualizados en este Android.");
            return;
        }
        pendingId = id;
        if (validEmail(hint)) {
            pendingHinted = true;
            authorizeAccount(hint);
        } else {
            showChooser();
        }
    }

    private void showChooser() {
        pendingHinted = false;
        Intent choice = AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"},
                null, null, null, null);
        try {
            activity.startActivityForResult(choice, CHOOSE_ACCOUNT);
        } catch (RuntimeException failure) {
            fail("Actualiza los servicios de Google Play y vuelve a intentarlo.");
        }
    }

    private void authorizeAccount(String account) {
        pendingAccount = account;
        Identity.getAuthorizationClient(activity).authorize(authorization(account))
                .addOnSuccessListener(activity, this::accept)
                .addOnCanceledListener(activity, () -> fail(REQUIRED))
                .addOnFailureListener(activity, error -> {
                    // The remembered account may no longer be on this device: let the person choose.
                    if (pendingHinted && pendingId != null) showChooser();
                    else fail(authorizationError(error));
                });
    }

    boolean onActivityResult(int code, int result, Intent data) {
        if (code != CHOOSE_ACCOUNT && code != CONSENT) return false;
        if (pendingId == null) return true;
        if (result != Activity.RESULT_OK || data == null) {
            fail(REQUIRED);
            return true;
        }
        if (code == CHOOSE_ACCOUNT) {
            String account = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
            if (account == null || account.isEmpty()) {
                fail(REQUIRED);
                return true;
            }
            pendingHinted = false;
            authorizeAccount(account);
        } else {
            try {
                accept(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data));
            } catch (ApiException error) {
                fail(authorizationError(error));
            }
        }
        return true;
    }

    private void accept(AuthorizationResult result) {
        if (pendingId == null) return;
        if (result.hasResolution()) {
            try {
                activity.startIntentSenderForResult(result.getPendingIntent().getIntentSender(), CONSENT,
                        null, 0, 0, 0);
            } catch (IntentSender.SendIntentException error) {
                fail(REQUIRED);
            }
            return;
        }
        if (!granted(result)) {
            fail(REQUIRED);
            return;
        }
        int id = pendingId;
        String account = pendingAccount;
        pendingId = null;
        pendingAccount = null;
        pendingHinted = false;
        token = result.getAccessToken();
        owner = account;
        try {
            receiver.receive(id, new JSONObject().put("expires_in", TOKEN_SECONDS).put("selectedAccount", account));
        } catch (JSONException error) {
            token = null;
            owner = null;
            complete(id, "error", REQUIRED);
        }
    }

    /**
     * Silent re-authorization for the given account. When the grant already exists, Google Play
     * services returns a token without UI. If consent is needed, it answers restored=false and
     * never opens a screen. With invalidate=true the current token is cleared from the Play
     * services cache first (after a 401).
     */
    private void restore(int id, String account, boolean invalidate) {
        if (!validEmail(account) || pendingId != null || !playServicesReady()) {
            restored(id);
            return;
        }
        String stale = invalidate ? token : null;
        if (stale == null) {
            authorizeSilently(id, account);
            return;
        }
        new Thread(() -> {
            try {
                GoogleAuthUtil.clearToken(activity, stale);
            } catch (Exception ignored) {
                // Best effort: a fresh authorize() still runs.
            }
            activity.runOnUiThread(() -> authorizeSilently(id, account));
        }, "Green79-token").start();
    }

    private void authorizeSilently(int id, String account) {
        Identity.getAuthorizationClient(activity).authorize(authorization(account))
                .addOnSuccessListener(activity, result -> {
                    if (pendingId != null || !granted(result)) {
                        restored(id);
                        return;
                    }
                    token = result.getAccessToken();
                    owner = account;
                    try {
                        receiver.receive(id, new JSONObject().put("restored", true)
                                .put("expires_in", TOKEN_SECONDS).put("selectedAccount", account));
                    } catch (JSONException error) {
                        restored(id);
                    }
                })
                .addOnCanceledListener(activity, () -> restored(id))
                .addOnFailureListener(activity, error -> restored(id));
    }

    private void restored(int id) {
        complete(id, "restored", false);
    }

    private void status(int id) {
        try {
            String account = owner;
            receiver.receive(id, new JSONObject().put("connected", token != null)
                    .put("account", account == null ? "" : account));
        } catch (JSONException error) {
            complete(id, "error", "Esta acción no está disponible.");
        }
    }

    private void fail(String message) {
        if (pendingId == null) return;
        int id = pendingId;
        pendingId = null;
        pendingAccount = null;
        pendingHinted = false;
        token = null;
        owner = null;
        complete(id, "error", message);
    }

    private static String authorizationError(Exception error) {
        if (!(error instanceof ApiException)) return REQUIRED;
        int code = ((ApiException) error).getStatusCode();
        switch (code) {
            case CommonStatusCodes.NETWORK_ERROR:
                return "Google no pudo completar la conexión. Comprueba internet y vuelve a intentarlo.";
            case CommonStatusCodes.DEVELOPER_ERROR:
                return "Google rechazó el registro de este APK (código 10). Hace falta revisar la configuración de Green79 en Google Cloud.";
            case CommonStatusCodes.SIGN_IN_REQUIRED:
                return "Inicia sesión con tu cuenta de Google en este Android y vuelve a conectar Drive.";
            case CommonStatusCodes.CANCELED:
                return REQUIRED;
            default:
                return "Google no autorizó la conexión con Drive (código " + code + "). Elige tu cuenta y comprueba el permiso de Green79.";
        }
    }

    private void hash(int id, String text) {
        byte[] content = text.getBytes(StandardCharsets.UTF_8);
        if (content.length > MAX_BYTES) {
            complete(id, "error", "La copia es demasiado grande.");
            return;
        }
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(content);
            StringBuilder hex = new StringBuilder(64);
            for (byte value : digest) hex.append(String.format(Locale.ROOT, "%02x", value & 255));
            receiver.receive(id, new JSONObject().put("digest", hex.toString()).put("uuid", UUID.randomUUID().toString()));
        } catch (NoSuchAlgorithmException | JSONException error) {
            complete(id, "error", "No se pudo preparar la copia.");
        }
    }

    private static URI parse(String value) {
        try {
            return value == null ? null : URI.create(value);
        } catch (IllegalArgumentException error) {
            return null;
        }
    }

    private void request(int id, JSONObject payload) {
        String current = token, account = owner;
        if (current == null) {
            complete(id, "error", "Conecta tu cuenta de Google Drive.");
            return;
        }
        String method = payload.optString("httpMethod");
        String contentType = payload.optString("contentType");
        byte[] body = payload.optString("body").getBytes(StandardCharsets.UTF_8);
        URI uri = parse(payload.optString("url"));
        if (!allowed(uri, method, contentType, body.length)) {
            complete(id, "error", REJECTED);
            return;
        }
        new Thread(() -> fetch(id, current, account, uri, method, contentType, null, body), "Green79-drive").start();
    }

    /** One chunk of a resumable video upload: PUT with Content-Range to the session URI. */
    private void upload(int id, JSONObject payload) {
        String current = token, account = owner;
        if (current == null) {
            complete(id, "error", "Conecta tu cuenta de Google Drive.");
            return;
        }
        String data = payload.optString("data");
        String range = payload.optString("contentRange");
        URI uri = parse(payload.optString("url"));
        byte[] body;
        try {
            if (data.length() > (MAX_CHUNK / 3 + 1) * 4) throw new IllegalArgumentException("Chunk too large");
            body = data.isEmpty() ? new byte[0] : Base64.decode(data, Base64.NO_WRAP);
        } catch (IllegalArgumentException error) {
            complete(id, "error", REJECTED);
            return;
        }
        if (!uploadSession(uri) || !uploadRange(range, body.length)) {
            complete(id, "error", REJECTED);
            return;
        }
        final byte[] chunk = body;
        new Thread(() -> fetch(id, current, account, uri, "PUT", "", range, chunk), "Green79-upload").start();
    }

    /**
     * Exactly the Google endpoints Green79 uses: Drive files, folders and permissions,
     * multipart backups, resumable upload sessions, and Sheets on the app's own workbook.
     */
    private static boolean allowed(URI url, String method, String mime, int size) {
        if (url == null || !"https".equals(url.getScheme()) || url.getPort() != -1 || url.getUserInfo() != null
                || url.getFragment() != null || url.getRawPath() == null || size > MAX_BYTES) return false;
        String host = url.getHost(), path = url.getRawPath(), query = url.getRawQuery();
        if ("sheets.googleapis.com".equals(host)) {
            if ("GET".equals(method)) {
                return size == 0 && (path.matches("/v4/spreadsheets/" + ID)
                        || path.matches("/v4/spreadsheets/" + ID + "/values:batchGet"));
            }
            return "POST".equals(method) && mime.equals("application/json")
                    && path.matches("/v4/spreadsheets/" + ID + ":batchUpdate");
        }
        if (!"www.googleapis.com".equals(host)) return false;
        switch (method) {
            case "GET":
                return size == 0 && (path.equals("/drive/v3/about") || path.equals("/drive/v3/files")
                        || path.matches("/drive/v3/files/" + ID) || path.matches("/drive/v3/files/" + ID + "/permissions"));
            case "POST":
                if (path.equals("/drive/v3/files") || path.matches("/drive/v3/files/" + ID + "/permissions")) {
                    return mime.equals("application/json");
                }
                if (!path.equals("/upload/drive/v3/files")) return false;
                if (mime.equals("application/json")) return "uploadType=resumable".equals(query);
                return mime.matches("multipart/related; boundary=green79-[a-fA-F0-9-]+");
            case "DELETE":
                return size == 0 && path.matches("/drive/v3/files/" + ID + "/permissions/[A-Za-z0-9_-]{1,120}");
            default:
                return false;
        }
    }

    private static boolean uploadSession(URI url) {
        if (url == null || !"https".equals(url.getScheme()) || !"www.googleapis.com".equals(url.getHost())
                || url.getPort() != -1 || url.getUserInfo() != null || url.getFragment() != null
                || !"/upload/drive/v3/files".equals(url.getRawPath())) return false;
        String query = url.getRawQuery();
        return query != null && query.matches("(?:uploadType=resumable&)?upload_id=[A-Za-z0-9_.-]{8,512}");
    }

    private static boolean uploadRange(String range, int length) {
        Matcher match = CONTENT_RANGE.matcher(range == null ? "" : range);
        if (!match.matches() || length > MAX_CHUNK) return false;
        long total = Long.parseLong(match.group(3));
        if (total <= 0 || total > MAX_VIDEO) return false;
        if (match.group(1) == null) return length == 0;
        long start = Long.parseLong(match.group(1)), end = Long.parseLong(match.group(2));
        return start <= end && end < total && end - start + 1 == length;
    }

    private void fetch(int id, String current, String account, URI uri, String method, String mime,
                       String contentRange, byte[] body) {
        HttpsURLConnection connection = null;
        try {
            URL url = uri.toURL();
            connection = (HttpsURLConnection) url.openConnection();
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(contentRange == null ? 20000 : 60000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Authorization", "Bearer " + current);
            if (contentRange != null) connection.setRequestProperty("Content-Range", contentRange);
            if ("POST".equals(method) || "PUT".equals(method)) {
                connection.setDoOutput(true);
                if (!mime.isEmpty()) connection.setRequestProperty("Content-Type", mime);
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream output = connection.getOutputStream()) { output.write(body); }
            }
            int status = connection.getResponseCode();
            // 308 is "resume incomplete" for uploads; it and 204 carry no body we need.
            String text = status == 204 || status == 308 ? ""
                    : readBounded(status < 400 ? connection.getInputStream() : connection.getErrorStream());
            JSONObject result = new JSONObject().put("status", status).put("body", text);
            String location = connection.getHeaderField("Location");
            if (location != null && uploadSession(parse(location))) result.put("location", location);
            if (contentRange != null) {
                String range = connection.getHeaderField("Range");
                result.put("range", range != null && range.matches("bytes=0-\\d{1,10}") ? range : "");
            }
            activity.runOnUiThread(() -> {
                String now = owner;
                if (token == null || now == null || !now.equals(account)) complete(id, "error", "La cuenta de Drive cambió.");
                else receiver.receive(id, result);
            });
        } catch (IOException | JSONException error) {
            activity.runOnUiThread(() -> complete(id, "error", "Drive no respondió. Verifica tu conexión."));
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static String readBounded(InputStream input) throws IOException {
        if (input == null) return "";
        try (InputStream stream = input; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            for (int count; (count = stream.read(buffer)) != -1;) {
                if (output.size() + count > MAX_BYTES) throw new IOException("Response too large");
                output.write(buffer, 0, count);
            }
            return new String(output.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void complete(int id, String key, Object value) {
        try { receiver.receive(id, new JSONObject().put(key, value)); } catch (JSONException ignored) {}
    }
}
