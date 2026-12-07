package app.lkranch.game;

import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Keeps LK Ranch up to date by itself (same approach as Heroes of Emberyn).
 *
 * applyGame: the usual update. The game is only web files, so a newer copy is
 * downloaded, unpacked beside the app, and the web view is pointed at it. No
 * installer, nothing to press. The copy that shipped inside the APK is never
 * touched, so there is always a working game to fall back to. The ranch save
 * lives in the web view's storage, which does not move, so it carries over.
 *
 * install: the rare update where this Java code itself changed. Android only
 * lets its own installer replace an app, so this downloads the APK and hands it
 * over; the person presses Install once.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    static final String PREFS = "lkranch";

    @PluginMethod
    public void applyGame(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null || url.isEmpty()) { call.reject("No address for the new version."); return; }
        new Thread(() -> {
            try {
                File staging = new File(getContext().getFilesDir(), "game-new");
                File live = new File(getContext().getFilesDir(), "game");
                deleteTree(staging);
                if (!staging.mkdirs()) throw new Exception("Could not make room for the update.");

                HttpURLConnection conn = open(url);
                ZipInputStream zip = new ZipInputStream(conn.getInputStream());
                ZipEntry e;
                byte[] buf = new byte[65536];
                while ((e = zip.getNextEntry()) != null) {
                    File out = new File(staging, e.getName());
                    // a zip entry may not climb out of the folder it unpacks into
                    if (!out.getCanonicalPath().startsWith(staging.getCanonicalPath() + File.separator)) {
                        throw new Exception("That download was not shaped like the game.");
                    }
                    if (e.isDirectory()) { out.mkdirs(); continue; }
                    File parent = out.getParentFile();
                    if (parent != null) parent.mkdirs();
                    try (FileOutputStream fo = new FileOutputStream(out)) {
                        int n;
                        while ((n = zip.read(buf)) > 0) fo.write(buf, 0, n);
                    }
                    zip.closeEntry();
                }
                zip.close();
                conn.disconnect();

                // never swap a working game for something that is not the game
                if (!new File(staging, "index.html").exists() || !new File(staging, "game.js").exists()
                        || !new File(staging, "version.json").exists()) {
                    deleteTree(staging);
                    throw new Exception("That download did not look like the game, so nothing changed.");
                }

                deleteTree(live);
                if (!staging.renameTo(live)) throw new Exception("Could not put the update in place.");
                getContext().getSharedPreferences(PREFS, 0).edit().putString("gamePath", live.getAbsolutePath()).apply();

                // Point the web view at the new folder from here. A plain page
                // reload would ask the old place for the old files again.
                final String where = live.getAbsolutePath();
                getActivity().runOnUiThread(() -> getBridge().setServerBasePath(where));
                call.resolve();
            } catch (Exception ex) {
                String why = ex.getMessage();
                call.reject(why == null || why.isEmpty() ? "The update did not work." : why);
            }
        }).start();
    }

    @PluginMethod
    public void install(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null || url.isEmpty()) { call.reject("No address for the new app."); return; }
        new Thread(() -> {
            try {
                // the cache folder is already shared with the installer (file_paths.xml)
                File apk = new File(getContext().getCacheDir(), "update.apk");
                if (apk.exists() && !apk.delete()) throw new Exception("Could not clear the last download.");
                HttpURLConnection conn = open(url);
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
                conn.disconnect();
                if (apk.length() < 500000) throw new Exception("That download did not look like the app.");

                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
                call.resolve();
            } catch (Exception ex) {
                String why = ex.getMessage();
                call.reject(why == null || why.isEmpty() ? "The update did not download." : why);
            }
        }).start();
    }

    private static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(30000);
        conn.setReadTimeout(60000);
        conn.connect();
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) throw new Exception("The download did not start (" + code + ")");
        return conn;
    }

    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }
}
