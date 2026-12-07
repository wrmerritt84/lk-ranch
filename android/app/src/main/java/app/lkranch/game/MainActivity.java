package app.lkranch.game;

import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.InputStream;
import java.util.Scanner;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // an in-app plugin must be named before the bridge starts
        registerPlugin(UpdaterPlugin.class);
        super.onCreate(savedInstanceState);

        // Play whichever game is newer: the one downloaded by an update, or the
        // one inside this app. Not simply "the download if it exists": a newer
        // APK does not touch the downloaded folder, and serving that older copy
        // forever makes the game re-download the same update on every open.
        SharedPreferences prefs = getSharedPreferences(UpdaterPlugin.PREFS, 0);
        String path = prefs.getString("gamePath", null);
        if (path == null) return;
        File dir = new File(path);
        if (new File(dir, "index.html").exists()
                && buildOf(readFile(new File(dir, "version.json"))) >= buildOf(readAsset("public/version.json"))) {
            getBridge().setServerBasePath(path);
        } else {
            UpdaterPlugin.deleteTree(dir);
            prefs.edit().remove("gamePath").apply();
        }
    }

    /** The build number out of a version.json, or 0 when there is none. */
    private static long buildOf(String json) {
        if (json == null) return 0;
        int i = json.indexOf("\"build\"");
        if (i < 0) return 0;
        StringBuilder digits = new StringBuilder();
        for (int j = i + 7; j < json.length(); j++) {
            char c = json.charAt(j);
            if (Character.isDigit(c)) digits.append(c);
            else if (digits.length() > 0) break;
        }
        try { return Long.parseLong(digits.toString()); } catch (Exception e) { return 0; }
    }

    private static String readFile(File f) {
        try (Scanner s = new Scanner(f).useDelimiter("\\A")) { return s.hasNext() ? s.next() : null; }
        catch (Exception e) { return null; }
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); Scanner s = new Scanner(in).useDelimiter("\\A")) {
            return s.hasNext() ? s.next() : null;
        } catch (Exception e) { return null; }
    }
}
