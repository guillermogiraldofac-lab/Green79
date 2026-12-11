package app.green79.golf;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collections;
import java.util.Locale;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;

/** The Google access token stays in this activity's memory. */
final class NativeDrive {
    private static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    private static final String REQUIRED = "Elige una cuenta de Google y concede acceso a las copias de Green79.";
    private static final int CHOOSE_ACCOUNT = 90, CONSENT = 91, MAX_BYTES = 4_600_000;
    interface Receiver { void receive(int id, JSONObject result); }

    private final Activity activity;
    private final Receiver receiver;
    private volatile String token;
    private Integer pendingId;

    NativeDrive(Activity activity, Receiver receiver) {
        this.activity = activity;
        this.receiver = receiver;
    }

    void perform(int id, String method, JSONObject payload) {
        switch (method) {
            case "driveAuthorize": choose(id); break;
            case "driveDisconnect": token = null; complete(id, "disconnected", true); break;
            case "driveHash": hash(id, payload.optString("text")); break;
            case "driveRequest": request(id, payload); break;
            default: complete(id, "error", "Esta acción no está disponible.");
        }
    }

    private void choose(int id) {
        if (pendingId != null) {
            complete(id, "error", "Ya hay una conexión en curso.");
            return;
        }
        token = null;
        Intent choice = AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"},
                null, null, null, null);
        try {
            pendingId = id;
            activity.startActivityForResult(choice, CHOOSE_ACCOUNT);
        } catch (RuntimeException failure) {
            fail("Actualiza los servicios de Google Play y vuelve a intentarlo.");
        }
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
            AuthorizationRequest request = AuthorizationRequest.builder()
                    .setAccount(new Account(account, "com.google"))
                    .setRequestedScopes(Collections.singletonList(new Scope(SCOPE)))
                    .setOptOutIncludingGrantedScopes(true)
                    .build();
            Identity.getAuthorizationClient(activity).authorize(request)
                    .addOnSuccessListener(activity, this::accept)
                    .addOnFailureListener(activity, error -> fail("Google rechazó la conexión. Comprueba si tu cuenta tiene acceso a Green79."));
        } else {
            try {
                accept(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data));
            } catch (ApiException error) {
                fail(REQUIRED);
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
        String access = result.getAccessToken();
        if (access == null || access.isEmpty() || !result.getGrantedScopes().contains(SCOPE)) {
            fail(REQUIRED);
            return;
        }
        token = access;
        int id = pendingId;
        pendingId = null;
        // Google provides a short-lived access token and returns 401 when it expires.
        complete(id, "expires_in", 2700);
    }

    private void fail(String message) {
        if (pendingId == null) return;
        int id = pendingId;
        pendingId = null;
        token = null;
        complete(id, "error", message);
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

    private void request(int id, JSONObject payload) {
        String current = token;
        if (current == null) {
            complete(id, "error", "Conecta tu cuenta de Google Drive.");
            return;
        }
        String method = payload.optString("method");
        String contentType = payload.optString("contentType");
        byte[] body = payload.optString("body").getBytes(StandardCharsets.UTF_8);
        URI uri;
        try {
            uri = URI.create(payload.optString("url"));
        } catch (IllegalArgumentException error) {
            uri = null;
        }
        if (!allowed(uri, method, contentType, body.length)) {
            complete(id, "error", "Dirección de Google Drive no admitida.");
            return;
        }
        URI destination = uri;
        new Thread(() -> fetch(id, current, destination, method, contentType, body)).start();
    }

    private static boolean allowed(URI url, String method, String mime, int size) {
        if (url == null || !"https".equals(url.getScheme()) || !"www.googleapis.com".equals(url.getHost())
                || url.getPort() != -1 || url.getUserInfo() != null || url.getFragment() != null || size > MAX_BYTES) return false;
        String path = url.getRawPath();
        if ("GET".equals(method)) {
            return size == 0 && (path.equals("/drive/v3/about") || path.equals("/drive/v3/files")
                    || path.matches("/drive/v3/files/[A-Za-z0-9_-]{8,120}"));
        }
        return "POST".equals(method) && ((path.equals("/drive/v3/files") && mime.equals("application/json"))
                || (path.equals("/upload/drive/v3/files") && mime.matches("multipart/related; boundary=green79-[a-fA-F0-9-]+")));
    }

    private void fetch(int id, String current, URI uri, String method, String mime, byte[] body) {
        HttpsURLConnection connection = null;
        try {
            URL url = uri.toURL();
            connection = (HttpsURLConnection) url.openConnection();
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(20000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Authorization", "Bearer " + current);
            if ("POST".equals(method)) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", mime);
                connection.setFixedLengthStreamingMode(body.length);
                try (java.io.OutputStream output = connection.getOutputStream()) { output.write(body); }
            }
            int status = connection.getResponseCode();
            InputStream input = status < 400 ? connection.getInputStream() : connection.getErrorStream();
            String text = readBounded(input);
            JSONObject result = new JSONObject().put("status", status).put("body", text);
            activity.runOnUiThread(() -> {
                if (token != current) complete(id, "error", "La cuenta de Drive cambió.");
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
