package com.veotrans.nativemodules;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;
import android.webkit.URLUtil;
import androidx.core.content.FileProvider;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;
import java.io.File;

/**
 * Módulo nativo para descarga e instalación de APKs
 * Compatible con Android 4.4 (API 19) en adelante
 */
public class InstallApkModule extends ReactContextBaseJavaModule {
    private static final String TAG = "InstallApkModule";
    private final ReactApplicationContext reactContext;
    private long downloadId = -1;

    public InstallApkModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @Override
    public String getName() {
        return "InstallApkModule";
    }

    /**
     * Verifica si la app puede instalar APKs
     * Android 8+ requiere permiso especial
     */
    @ReactMethod
    public void canInstallApks(Promise promise) {
        try {
            boolean canInstall = true;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                PackageManager pm = reactContext.getPackageManager();
                canInstall = pm.canRequestPackageInstalls();
            }

            promise.resolve(canInstall);
        } catch (Exception e) {
            Log.e(TAG, "Error checking install permission", e);
            promise.reject("ERROR", e.getMessage());
        }
    }

    /**
     * Abre la configuración para habilitar instalación de APKs (Android 8+)
     */
    @ReactMethod
    public void requestInstallPermission(Promise promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!reactContext.getPackageManager().canRequestPackageInstalls()) {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                    intent.setData(Uri.parse("package:" + reactContext.getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    reactContext.startActivity(intent);
                    promise.resolve("Settings opened");
                    return;
                }
            }
            promise.resolve("Permission already granted");
        } catch (Exception e) {
            Log.e(TAG, "Error requesting install permission", e);
            promise.reject("ERROR", e.getMessage());
        }
    }

    /**
     * Descarga un APK desde una URL
     */
    @ReactMethod
    public void downloadApk(String url, String fileName, Promise promise) {
        try {
            if (!URLUtil.isValidUrl(url)) {
                promise.reject("INVALID_URL", "Invalid download URL");
                return;
            }

            // Usar DownloadManager del sistema
            DownloadManager downloadManager = (DownloadManager) reactContext.getSystemService(Context.DOWNLOAD_SERVICE);

            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle("VeoTrans Update");
            request.setDescription("Downloading app update...");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);

            // Guardar en Downloads externos
            File downloadDir = reactContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (downloadDir != null && !downloadDir.exists()) {
                downloadDir.mkdirs();
            }

            // Cleanup old APKs before downloading
            cleanupOldApks(downloadDir);

            request.setDestinationInExternalFilesDir(reactContext, Environment.DIRECTORY_DOWNLOADS, fileName);
            request.setMimeType("application/vnd.android.package-archive");

            downloadId = downloadManager.enqueue(request);

            // Construct expected file path for return
            File destinationFile = new File(downloadDir, fileName);
            String filePath = destinationFile.getAbsolutePath();

            WritableMap result = Arguments.createMap();
            result.putDouble("downloadId", downloadId);
            result.putString("filePath", filePath);
            promise.resolve(result);

        } catch (Exception e) {
            Log.e(TAG, "Error downloading APK", e);
            promise.reject("DOWNLOAD_ERROR", e.getMessage());
        }
    }

    /**
     * Obtiene el progreso de descarga
     */
    @ReactMethod
    public void getDownloadProgress(double downloadIdDouble, Promise promise) {
        try {
            long downloadId = (long) downloadIdDouble;
            DownloadManager downloadManager = (DownloadManager) reactContext.getSystemService(Context.DOWNLOAD_SERVICE);

            DownloadManager.Query query = new DownloadManager.Query();
            query.setFilterById(downloadId);

            Cursor cursor = downloadManager.query(query);
            if (cursor != null && cursor.moveToFirst()) {
                int statusIndex = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
                int bytesIndex = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                int totalIndex = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);

                int status = cursor.getInt(statusIndex);
                long bytesDownloaded = cursor.getLong(bytesIndex);
                long bytesTotal = cursor.getLong(totalIndex);

                WritableMap result = Arguments.createMap();
                result.putInt("status", status);
                result.putDouble("bytesDownloaded", bytesDownloaded);
                result.putDouble("bytesTotal", bytesTotal);
                result.putInt("progress", bytesTotal > 0 ? (int) ((bytesDownloaded * 100) / bytesTotal) : 0);

                // Add local URI if successfully downloaded
                try {
                    int uriIndex = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI);
                    if (uriIndex != -1) {
                        String localUri = cursor.getString(uriIndex);
                        if (localUri != null) {
                            result.putString("localUri", localUri);
                        }
                    }
                } catch (Exception e) {
                    // Ignore URI fetch errors
                }

                cursor.close();
                promise.resolve(result);
            } else {
                promise.reject("NOT_FOUND", "Download not found");
            }
        } catch (Exception e) {
            Log.e(TAG, "Error getting download progress", e);
            promise.reject("ERROR", e.getMessage());
        }
    }

    /**
     * Instala un APK desde su ruta
     */
    @ReactMethod
    public void install(String path, Promise promise) {
        try {
            File file = new File(path);

            if (!file.exists()) {
                promise.reject("FILE_NOT_FOUND", "APK file not found at path: " + path);
                return;
            }

            // Verificar permisos de instalación en Android 8+
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!reactContext.getPackageManager().canRequestPackageInstalls()) {
                    promise.reject("NO_PERMISSION", "Install permission not granted");
                    return;
                }
            }

            // Set file permissions
            try {
                String cmd = "chmod 644 " + path;
                Runtime.getRuntime().exec(cmd);
            } catch (Exception e) {
                Log.w(TAG, "Could not set file permissions", e);
            }

            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Uri apkUri;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                // Android 7.0+ requires FileProvider
                String authority = reactContext.getPackageName() + ".fileprovider";
                apkUri = FileProvider.getUriForFile(reactContext, authority, file);
            } else {
                // Android 6.0 and below
                apkUri = Uri.fromFile(file);
            }

            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");

            if (reactContext.getCurrentActivity() == null) {
                promise.reject("NO_ACTIVITY", "No activity available to install APK");
                return;
            }

            reactContext.getCurrentActivity().startActivity(intent);
            Log.d(TAG, "Installation intent started for: " + path);
            promise.resolve("Installation started successfully");

        } catch (Exception e) {
            Log.e(TAG, "Error installing APK", e);
            promise.reject("INSTALL_ERROR", "Failed to install APK: " + e.getMessage(), e);
        }
    }

    /**
     * Elimina APKs antiguos del directorio de descargas
     */
    private void cleanupOldApks(File directory) {
        try {
            if (directory != null && directory.exists() && directory.isDirectory()) {
                File[] files = directory.listFiles();
                if (files != null) {
                    for (File file : files) {
                        // Eliminar si es un archivo y termina en .apk o comienza con VeoTrans
                        if (file.isFile()
                                && (file.getName().endsWith(".apk") || file.getName().startsWith("VeoTrans"))) {
                            boolean deleted = file.delete();
                            if (deleted) {
                                Log.d(TAG, "Deleted old APK: " + file.getName());
                            }
                        }
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to cleanup old APKs", e);
        }
    }
}