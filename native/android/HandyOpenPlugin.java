package dev.fabesa.handydocs;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.UUID;

@CapacitorPlugin(name = "HandyOpen")
public class HandyOpenPlugin extends Plugin {
    private static final long MAX_FILE = 20L * 1024 * 1024;
    private static final long MAX_CACHE = 100L * 1024 * 1024;
    private static final long EXPIRY = 24L * 60 * 60 * 1000;
    private static final int MAX_CHUNK = 128 * 1024;
    private File pending;
    private String session, mime;
    private int expected, written;

    private File directory() { return new File(getContext().getCacheDir(), "handy-open"); }
    private void cleanup() {
        File[] files = directory().listFiles();
        if (files == null) return;
        long now = System.currentTimeMillis();
        for (File file : files) {
            if (!file.equals(pending) && file.isFile() && now - file.lastModified() > EXPIRY) {
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".handyopen", file);
                getContext().revokeUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                file.delete();
            }
        }
    }
    @Override public void load() { cleanup(); }
    private void clear(boolean remove) {
        if (remove && pending != null) pending.delete();
        pending = null; session = null; mime = null; expected = written = 0;
    }
    private boolean authorized(PluginCall call) {
        return pending != null && session != null && session.equals(call.getString("session"));
    }
    @PluginMethod public synchronized void begin(PluginCall call) {
        if (pending != null) { call.reject("Busy", "OPEN_FAILED"); return; }
        String format = call.getString("format", "");
        String type;
        switch (format) {
            case "pdf": type = "application/pdf"; break;
            case "doc": type = "application/msword"; break;
            case "docx": type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; break;
            case "jpg": type = "image/jpeg"; break;
            case "png": type = "image/png"; break;
            case "webp": type = "image/webp"; break;
            default: call.reject("Unsupported type", "OPEN_FAILED"); return;
        }
        Integer size = call.getInt("size");
        if (size == null || size < 1 || size > MAX_FILE) { call.reject("Invalid size", "OPEN_FAILED"); return; }
        try {
            cleanup();
            File directory = directory();
            if (!directory.exists() && !directory.mkdirs()) throw new IOException("Cache unavailable");
            long total = 0;
            File[] files = directory.listFiles();
            if (files == null) throw new IOException("Cache unavailable");
            for (File f : files) total += f.length();
            if (total + size > MAX_CACHE) { call.reject("Temporary cache full; try later", "CACHE_FULL"); return; }
            session = UUID.randomUUID().toString();
            pending = new File(directory, session + "." + format);
            if (!pending.createNewFile()) throw new IOException("Cache creation failed");
            mime = type; expected = size; written = 0;
            JSObject result = new JSObject(); result.put("session", session); call.resolve(result);
        } catch (Exception e) { clear(true); call.reject("Cannot prepare file", "OPEN_FAILED"); }
    }

    @PluginMethod public synchronized void append(PluginCall call) {
        if (!authorized(call)) { call.reject("Invalid session", "OPEN_FAILED"); return; }
        String chunk = call.getString("data", "");
        if (chunk.length() == 0 || chunk.length() > ((MAX_CHUNK + 2) / 3) * 4) {
            clear(true); call.reject("Invalid chunk", "OPEN_FAILED"); return;
        }
        try {
            byte[] bytes = Base64.decode(chunk, Base64.NO_WRAP);
            if (bytes.length < 1 || bytes.length > MAX_CHUNK || written + bytes.length > expected) throw new IOException("Invalid chunk");
            try (FileOutputStream out = new FileOutputStream(pending, true)) { out.write(bytes); }
            written += bytes.length;
            call.resolve();
        } catch (Exception e) { clear(true); call.reject("Cannot copy file", "OPEN_FAILED"); }
    }

    @PluginMethod public synchronized void cancel(PluginCall call) {
        if (authorized(call)) clear(true);
        call.resolve();
    }

    @PluginMethod public synchronized void finish(PluginCall call) {
        if (!authorized(call) || written != expected) {
            if (authorized(call)) clear(true);
            call.reject("Invalid session or size", "OPEN_FAILED"); return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".handyopen", pending);
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime);
            view.setClipData(ClipData.newRawUri("Handy Docs", uri));
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (view.resolveActivity(getContext().getPackageManager()) == null) {
                clear(true); call.reject("No compatible app", "NO_VIEWER"); return;
            }
            Intent chooser = Intent.createChooser(view, call.getString("title", "Handy Docs"));
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            clear(false); // Keep cache file while the chosen app reads it; expire on next startup/open.
            call.resolve();
        } catch (ActivityNotFoundException e) {
            clear(true); call.reject("No compatible app", "NO_VIEWER");
        } catch (Exception e) { clear(true); call.reject("Cannot open file", "OPEN_FAILED"); }
    }
}
