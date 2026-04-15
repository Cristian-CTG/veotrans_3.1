package com.veotrans.nativemodules;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.os.Handler;
import android.os.Looper;
import android.net.wifi.WifiManager;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;

import com.veotrans.screenoff.ScreenOffAdminReceiver;

/**
 * Módulo unificado para gestión completa de pantalla en Android
 * Incluye: Brillo, Timeout, Bloqueo, Keep Awake
 * Compatible con Android 4.1 (API 16) en adelante
 */
public class ScreenManagementModule extends ReactContextBaseJavaModule {

    private static final String TAG = "ScreenManagement";
    private static final String MODULE_NAME = "ScreenManagementModule";

    private final ReactApplicationContext reactContext;
    private DevicePolicyManager devicePolicyManager;
    private ComponentName adminComponent;
    private PowerManager powerManager;
    private PowerManager.WakeLock wakeLock = null;
    private WifiManager.WifiLock wifiLock = null;
    private WifiManager.MulticastLock multicastLock = null;
    private boolean isUsingWindowFlag = false;

    // Tipos de WakeLock
    private static final int WAKELOCK_PARTIAL = PowerManager.PARTIAL_WAKE_LOCK;
    private static final int WAKELOCK_SCREEN_DIM = PowerManager.SCREEN_DIM_WAKE_LOCK;
    private static final int WAKELOCK_SCREEN_BRIGHT = PowerManager.SCREEN_BRIGHT_WAKE_LOCK;
    private static final int WAKELOCK_FULL = PowerManager.FULL_WAKE_LOCK;

    public ScreenManagementModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;

        try {
            devicePolicyManager = (DevicePolicyManager) reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE);
            adminComponent = new ComponentName(reactContext, ScreenOffAdminReceiver.class);
            powerManager = (PowerManager) reactContext.getSystemService(Context.POWER_SERVICE);
            Log.d(TAG, "ScreenManagementModule initialized successfully");
        } catch (Exception e) {
            Log.e(TAG, "Error initializing ScreenManagementModule", e);
        }
    }

    @Override
    public String getName() {
        return MODULE_NAME;
    }

    // ==================== SECCIÓN 0: FULLSCREEN / IMMERSIVE MODE
    // ====================

    /**
     * Establece el modo inmersivo (ocultar barras de navegación y estado)
     */
    @ReactMethod
    public void setImmersiveMode(final boolean enabled, final Promise promise) {
        try {
            final Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    View decorView = activity.getWindow().getDecorView();
                    if (enabled) {
                        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_FULLSCREEN;

                        // Immersive sticky only available on API 19+
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                            flags |= View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
                        }

                        decorView.setSystemUiVisibility(flags);
                    } else {
                        decorView.setSystemUiVisibility(
                                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
                    }
                    promise.resolve(enabled);
                }
            });
        } catch (Exception e) {
            Log.e(TAG, "setImmersiveMode: Error", e);
            promise.reject("ERROR", "Failed to set immersive mode: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 1: CONTROL DE BRILLO ====================

    /**
     * Obtiene el brillo actual de la pantalla (0-255)
     */
    @ReactMethod
    public void getBrightness(Promise promise) {
        try {
            int brightness = Settings.System.getInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS,
                    128 // Valor por defecto
            );
            Log.d(TAG, "getBrightness: " + brightness);
            promise.resolve(brightness);
        } catch (Exception e) {
            Log.e(TAG, "getBrightness: Error", e);
            promise.reject("ERROR", "Failed to get brightness: " + e.getMessage(), e);
        }
    }

    /**
     * Establece el brillo de la pantalla (0-255)
     */
    @ReactMethod
    public void setBrightness(int brightness, Promise promise) {
        try {
            // Verificar permisos
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(reactContext)) {
                promise.reject("PERMISSION_ERROR",
                        "WRITE_SETTINGS permission required. Call requestWriteSettingsPermission() first");
                return;
            }

            // Validar rango
            brightness = Math.max(0, Math.min(255, brightness));

            // Establecer brillo del sistema
            Settings.System.putInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS,
                    brightness);

            // INTENTO ROOT PARA CONTROL FORCE (Hardware)
            try {
                Runtime.getRuntime().exec(new String[] { "su", "-c",
                        "echo " + brightness + " > /sys/class/backlight/rk28_bl/brightness" });
            } catch (Exception ignored) {
                // Ignorar si no hay root o falla
            }

            // Aplicar inmediatamente a la ventana actual
            final int finalBrightness = brightness;
            Activity activity = getCurrentActivity();
            if (activity != null) {
                activity.runOnUiThread(() -> {
                    WindowManager.LayoutParams params = activity.getWindow().getAttributes();
                    params.screenBrightness = finalBrightness / 255.0f;
                    activity.getWindow().setAttributes(params);
                });
            }

            Log.d(TAG, "setBrightness: " + brightness);
            promise.resolve(brightness);
        } catch (Exception e) {
            Log.e(TAG, "setBrightness: Error", e);
            promise.reject("ERROR", "Failed to set brightness: " + e.getMessage(), e);
        }
    }

    /**
     * Reduce el brillo al valor especificado (0.0-1.0, solo para ventana actual)
     */
    @ReactMethod
    public void dimScreen(float brightness, Promise promise) {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            final float validBrightness = Math.max(0.0f, Math.min(1.0f, brightness));

            activity.runOnUiThread(() -> {
                WindowManager.LayoutParams params = activity.getWindow().getAttributes();
                params.screenBrightness = validBrightness;
                activity.getWindow().setAttributes(params);
            });

            Log.d(TAG, "dimScreen: " + validBrightness);
            promise.resolve("Screen dimmed to " + validBrightness);
        } catch (Exception e) {
            Log.e(TAG, "dimScreen: Error", e);
            promise.reject("ERROR", "Failed to dim screen: " + e.getMessage(), e);
        }
    }

    /**
     * Restaura el brillo al valor del sistema
     */
    @ReactMethod
    public void restoreBrightness(Promise promise) {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            activity.runOnUiThread(() -> {
                WindowManager.LayoutParams params = activity.getWindow().getAttributes();
                params.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                activity.getWindow().setAttributes(params);
            });

            Log.d(TAG, "restoreBrightness: Brightness restored");
            promise.resolve("Brightness restored");
        } catch (Exception e) {
            Log.e(TAG, "restoreBrightness: Error", e);
            promise.reject("ERROR", "Failed to restore brightness: " + e.getMessage(), e);
        }
    }

    /**
     * Establece modo de brillo automático
     */
    @ReactMethod
    public void setAutoBrightness(boolean automatic, Promise promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(reactContext)) {
                promise.reject("PERMISSION_ERROR", "WRITE_SETTINGS permission required");
                return;
            }

            int mode = automatic ? Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC
                    : Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL;

            Settings.System.putInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS_MODE,
                    mode);

            Log.d(TAG, "setAutoBrightness: " + automatic);
            promise.resolve(automatic);
        } catch (Exception e) {
            Log.e(TAG, "setAutoBrightness: Error", e);
            promise.reject("ERROR", "Failed to set auto brightness: " + e.getMessage(), e);
        }
    }

    /**
     * Verifica si el modo automático está activo
     */
    @ReactMethod
    public void isAutoBrightness(Promise promise) {
        try {
            int mode = Settings.System.getInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_BRIGHTNESS_MODE,
                    Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL);
            boolean isAuto = (mode == Settings.System.SCREEN_BRIGHTNESS_MODE_AUTOMATIC);
            promise.resolve(isAuto);
        } catch (Exception e) {
            Log.e(TAG, "isAutoBrightness: Error", e);
            promise.reject("ERROR", "Failed to check auto brightness: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 2: CONTROL DE TIMEOUT ====================

    /**
     * Obtiene el timeout actual de la pantalla en milisegundos
     */
    @ReactMethod
    public void getScreenTimeout(Promise promise) {
        try {
            int timeout = Settings.System.getInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_OFF_TIMEOUT,
                    -1);
            Log.d(TAG, "getScreenTimeout: " + timeout + "ms");
            promise.resolve(timeout);
        } catch (Exception e) {
            Log.e(TAG, "getScreenTimeout: Error", e);
            promise.reject("ERROR", "Failed to get timeout: " + e.getMessage(), e);
        }
    }

    /**
     * Establece el timeout de la pantalla en milisegundos
     * Rango válido: 1000ms (1s) - 1800000ms (30min)
     */
    @ReactMethod
    public void setScreenTimeout(int timeoutMillis, Promise promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(reactContext)) {
                promise.reject("PERMISSION_ERROR", "WRITE_SETTINGS permission required");
                return;
            }

            // Validar rango
            int validTimeout = Math.max(1000, Math.min(1800000, timeoutMillis));

            boolean success = Settings.System.putInt(
                    reactContext.getContentResolver(),
                    Settings.System.SCREEN_OFF_TIMEOUT,
                    validTimeout);

            if (success) {
                Log.d(TAG, "setScreenTimeout: " + validTimeout + "ms");
                promise.resolve(validTimeout);
            } else {
                promise.reject("ERROR", "Failed to set timeout");
            }
        } catch (Exception e) {
            Log.e(TAG, "setScreenTimeout: Error", e);
            promise.reject("ERROR", "Failed to set timeout: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 3: KEEP AWAKE (Mantener Despierto)
    // ====================

    /**
     * Mantiene la pantalla encendida usando WakeLock
     * 
     * @param type - Tipo: "partial", "dim", "bright", "full"
     */
    @ReactMethod
    public void acquireWakeLock(String type, Promise promise) {
        try {
            if (powerManager == null) {
                promise.reject("ERROR", "PowerManager not available");
                return;
            }

            int wakeLockFlag = getWakeLockFlag(type);
            releaseWakeLockIfHeld();

            String tag = TAG + ":" + type;
            wakeLock = powerManager.newWakeLock(
                    wakeLockFlag,
                    tag);
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire();

            Log.d(TAG, "acquireWakeLock: " + type);
            // RESTORE BACKLIGHT ON WAKE
            try {
                // Leer último brillo o poner al máximo
                Runtime.getRuntime()
                        .exec(new String[] { "su", "-c", "echo 255 > /sys/class/backlight/rk28_bl/brightness" });
            } catch (Exception ignored) {
            }

            promise.resolve("WakeLock acquired: " + type);
        } catch (Exception e) {
            Log.e(TAG, "acquireWakeLock: Error", e);
            promise.reject("ERROR", "Failed to acquire wakelock: " + e.getMessage(), e);
        }
    }

    /**
     * Mantiene la pantalla encendida con timeout
     */
    @ReactMethod
    public void acquireWakeLockWithTimeout(String type, int timeoutMillis, Promise promise) {
        try {
            if (powerManager == null) {
                promise.reject("ERROR", "PowerManager not available");
                return;
            }

            int wakeLockFlag = getWakeLockFlag(type);
            releaseWakeLockIfHeld();

            String tag = TAG + ":" + type + ":timeout";
            wakeLock = powerManager.newWakeLock(
                    wakeLockFlag, // REMOVED ACQUIRE_CAUSES_WAKEUP to prevent wake loops
                    tag);
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire(timeoutMillis);

            Log.d(TAG, "acquireWakeLockWithTimeout: " + timeoutMillis + "ms");
            // RESTORE BACKLIGHT ON WAKE
            try {
                Runtime.getRuntime()
                        .exec(new String[] { "su", "-c", "echo 255 > /sys/class/backlight/rk28_bl/brightness" });
            } catch (Exception ignored) {
            }

            promise.resolve("WakeLock acquired with timeout: " + (timeoutMillis / 1000) + "s");
        } catch (Exception e) {
            Log.e(TAG, "acquireWakeLockWithTimeout: Error", e);
            promise.reject("ERROR", "Failed to acquire wakelock: " + e.getMessage(), e);
        }
    }

    /**
     * Libera el WakeLock
     */
    @ReactMethod
    public void releaseWakeLock(Promise promise) {
        try {
            boolean wasHeld = releaseWakeLockIfHeld();
            Log.d(TAG, "releaseWakeLock: " + (wasHeld ? "released" : "not held"));
            promise.resolve(wasHeld ? "WakeLock released" : "WakeLock was not held");
        } catch (Exception e) {
            Log.e(TAG, "releaseWakeLock: Error", e);
            promise.reject("ERROR", "Failed to release wakelock: " + e.getMessage(), e);
        }
    }

    /**
     * Mantiene pantalla encendida usando FLAG_KEEP_SCREEN_ON (no requiere permisos)
     */
    @ReactMethod
    public void keepScreenOn(Promise promise) {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            activity.runOnUiThread(() -> {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                isUsingWindowFlag = true;
                Log.d(TAG, "keepScreenOn: FLAG added");
            });

            promise.resolve("Screen will stay on");
        } catch (Exception e) {
            Log.e(TAG, "keepScreenOn: Error", e);
            promise.reject("ERROR", "Failed to keep screen on: " + e.getMessage(), e);
        }
    }

    /**
     * Permite que la pantalla se apague normalmente
     */
    @ReactMethod
    public void allowScreenOff(Promise promise) {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            activity.runOnUiThread(() -> {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                isUsingWindowFlag = false;
                Log.d(TAG, "allowScreenOff: FLAG cleared");
            });

            promise.resolve("Screen can sleep normally");
        } catch (Exception e) {
            Log.e(TAG, "allowScreenOff: Error", e);
            promise.reject("ERROR", "Failed to allow screen off: " + e.getMessage(), e);
        }
    }

    /**
     * Verifica si WakeLock está activo
     */
    @ReactMethod
    public void isWakeLockHeld(Promise promise) {
        try {
            boolean held = wakeLock != null && wakeLock.isHeld();
            promise.resolve(held);
        } catch (Exception e) {
            promise.reject("ERROR", "Failed to check wakelock: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 4: BLOQUEO DE PANTALLA ====================

    /**
     * Bloquea la pantalla inmediatamente (requiere Device Admin)
     */
    @ReactMethod
    public void lockScreen(Promise promise) {
        try {
            // 0. Release locks first
            releaseWakeLockIfHeld();

            // Disable lock sound to prevent audio-wakeup loop on Rockchip devices
            try {
                Settings.System.putInt(reactContext.getContentResolver(),
                        "lockscreen_sounds_enabled", 0);
            } catch (Exception ignored) {
            }

            // Clear window flags ALWAYS to prevent immediate wake-up due to app activity
            final Activity activity = getCurrentActivity();
            if (activity != null && isDeviceAdminEnabled()) {
                activity.runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        // 1. Clear flags on UI Thread
                        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        isUsingWindowFlag = false;

                        // 2. Mute audio to prevent wake
                        try {
                            android.media.AudioManager audioManager = (android.media.AudioManager) reactContext
                                    .getSystemService(Context.AUDIO_SERVICE);
                            if (audioManager != null) {
                                audioManager.setStreamVolume(android.media.AudioManager.STREAM_SYSTEM, 0, 0);
                                audioManager.setStreamVolume(android.media.AudioManager.STREAM_NOTIFICATION, 0, 0);
                            }
                        } catch (Exception ignored) {
                        }

                        // 3. Lock with small DELAY to ensure flags are fully processed by WindowManager
                        // This prevents race condition on Android 4.4 where lock happens before flag
                        // clear
                        new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                            @Override
                            public void run() {
                                try {
                                    devicePolicyManager.lockNow();
                                    Log.d(TAG, "lockScreen: Screen locked via Device Admin (Delayed)");
                                } catch (Exception e) {
                                    Log.e(TAG, "lockScreen: Failed to lock in delayed handler", e);
                                }
                            }
                        }, 500); // 500ms delay to prevent flickering on Android 4.4

                        // Wait briefly for the UI action to be posted, then resolve
                        promise.resolve("Screen locked");
                        return;
                    }
                });
                return; // <-- FIX: Prevent falling through to tryAlternativeScreenOff
            }

            Log.w(TAG, "lockScreen: Admin not enabled (or Activity null), using alternative method");

            // CRITICAL: Release WakeLocks first
            releaseWakeLockIfHeld();

            boolean success = tryAlternativeScreenOff();
            if (success) {
                promise.resolve("Screen will turn off soon (alternative method)");
            } else {
                promise.reject("NO_ADMIN", "Device Admin required and alternative method failed.");
            }
        } catch (

        Exception e) {
            Log.e(TAG, "lockScreen: Error", e);
            promise.reject("ERROR", "Failed to lock screen: " + e.getMessage(), e);
        }
    }

    /**
     * Solicita permiso de Device Admin
     */
    @ReactMethod
    public void requestDeviceAdmin(Promise promise) {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity");
                return;
            }

            if (devicePolicyManager.isAdminActive(adminComponent)) {
                promise.resolve("Admin already granted");
                return;
            }

            Intent intent = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN);
            intent.putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent);
            intent.putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                    "Esta app necesita permisos de administrador para bloquear la pantalla automáticamente.");

            activity.startActivity(intent);
            Log.d(TAG, "requestDeviceAdmin: Intent sent");
            promise.resolve("Device Admin request sent");
        } catch (Exception e) {
            Log.e(TAG, "requestDeviceAdmin: Error", e);
            promise.reject("ERROR", "Failed to request admin: " + e.getMessage(), e);
        }
    }

    /**
     * Remueve permiso de Device Admin
     */
    @ReactMethod
    public void removeDeviceAdmin(Promise promise) {
        try {
            if (!devicePolicyManager.isAdminActive(adminComponent)) {
                promise.resolve("Admin not active");
                return;
            }

            devicePolicyManager.removeActiveAdmin(adminComponent);
            Log.d(TAG, "removeDeviceAdmin: Removed");
            promise.resolve("Admin removed");
        } catch (SecurityException e) {
            promise.reject("SECURITY_ERROR", "Must remove from Settings", e);
        } catch (Exception e) {
            Log.e(TAG, "removeDeviceAdmin: Error", e);
            promise.reject("ERROR", "Failed to remove admin: " + e.getMessage(), e);
        }
    }

    /**
     * Verifica si Device Admin está activo
     */
    @ReactMethod
    public void isDeviceAdmin(Promise promise) {
        try {
            boolean isActive = isDeviceAdminEnabled();
            promise.resolve(isActive);
        } catch (Exception e) {
            promise.reject("ERROR", "Failed to check admin: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 5: ESTADO DEL DISPOSITIVO ====================

    /**
     * Verifica si la pantalla está encendida
     */
    @ReactMethod
    public void isScreenOn(Promise promise) {
        try {
            if (powerManager == null) {
                promise.reject("ERROR", "PowerManager not available");
                return;
            }

            boolean isOn;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT_WATCH) {
                isOn = powerManager.isInteractive();
            } else {
                isOn = powerManager.isScreenOn();
            }

            promise.resolve(isOn);
        } catch (Exception e) {
            promise.reject("ERROR", "Failed to check screen state: " + e.getMessage(), e);
        }
    }

    /**
     * Verifica si el dispositivo está en modo ahorro de energía
     */
    @ReactMethod
    public void isPowerSaveMode(Promise promise) {
        try {
            if (powerManager == null) {
                promise.reject("ERROR", "PowerManager not available");
                return;
            }

            boolean isPowerSave = false;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                isPowerSave = powerManager.isPowerSaveMode();
            }

            promise.resolve(isPowerSave);
        } catch (Exception e) {
            promise.reject("ERROR", "Failed to check power save mode: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 6: PERMISOS ====================

    /**
     * Verifica si tiene permiso WRITE_SETTINGS
     */
    @ReactMethod
    public void hasWriteSettingsPermission(Promise promise) {
        try {
            boolean hasPermission = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                hasPermission = Settings.System.canWrite(reactContext);
            }
            promise.resolve(hasPermission);
        } catch (Exception e) {
            promise.reject("ERROR", "Failed to check permission: " + e.getMessage(), e);
        }
    }

    /**
     * Solicita permiso WRITE_SETTINGS
     */
    @ReactMethod
    public void requestWriteSettingsPermission(Promise promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (Settings.System.canWrite(reactContext)) {
                    promise.resolve(true);
                } else {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS);
                    intent.setData(Uri.parse("package:" + reactContext.getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    reactContext.startActivity(intent);
                    promise.resolve(false); // Usuario debe otorgar permiso
                }
            } else {
                promise.resolve(true); // No requerido en versiones antiguas
            }
        } catch (Exception e) {
            Log.e(TAG, "requestWriteSettingsPermission: Error", e);
            promise.reject("ERROR", "Failed to request permission: " + e.getMessage(), e);
        }
    }

    /**
     * Abre la pantalla de WRITE_SETTINGS sin importar el estado actual
     */
    @ReactMethod
    public void openWriteSettingsPanel(Promise promise) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS);
            intent.setData(Uri.parse("package:" + reactContext.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            reactContext.startActivity(intent);
            promise.resolve(true);
        } catch (Exception e) {
            Log.e(TAG, "openWriteSettingsPanel: Error", e);
            promise.reject("ERROR", "Failed to open settings panel: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 7: UTILIDADES ====================

    /**
     * Obtiene estado completo del módulo
     */
    @ReactMethod
    public void getStatus(Promise promise) {
        try {
            boolean wakeLockHeld = wakeLock != null && wakeLock.isHeld();
            boolean screenOn = false;
            boolean powerSave = false;
            boolean hasWriteSettings = true;
            boolean hasAdmin = isDeviceAdminEnabled();

            if (powerManager != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT_WATCH) {
                    screenOn = powerManager.isInteractive();
                } else {
                    screenOn = powerManager.isScreenOn();
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    powerSave = powerManager.isPowerSaveMode();
                }
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                hasWriteSettings = Settings.System.canWrite(reactContext);
            }

            String status = "=== Screen Management Status ===\n" +
                    "Screen On: " + screenOn + "\n" +
                    "WakeLock Active: " + wakeLockHeld + "\n" +
                    "Window Flag Active: " + isUsingWindowFlag + "\n" +
                    "Device Admin: " + hasAdmin + "\n" +
                    "Write Settings Permission: " + hasWriteSettings + "\n" +
                    "Power Save Mode: " + powerSave;

            Log.d(TAG, status);
            promise.resolve(status);
        } catch (Exception e) {
            Log.e(TAG, "getStatus: Error", e);
            promise.reject("ERROR", "Failed to get status: " + e.getMessage(), e);
        }
    }

    /**
     * Libera todos los recursos
     */
    @ReactMethod
    public void releaseAll(Promise promise) {
        try {
            releaseWakeLockIfHeld();
            releaseWifiLockIfHeld();

            if (isUsingWindowFlag) {
                Activity activity = getCurrentActivity();
                if (activity != null) {
                    activity.runOnUiThread(() -> {
                        activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        isUsingWindowFlag = false;
                    });
                }
            }

            Log.d(TAG, "releaseAll: All resources released");
            promise.resolve("All resources released");
        } catch (Exception e) {
            Log.e(TAG, "releaseAll: Error", e);
            promise.reject("ERROR", "Failed to release resources: " + e.getMessage(), e);
        }
    }

    // ==================== SECCIÓN 8: WIFI LOCK ====================

    /**
     * Adquiere un WifiLock para mantener el radio WiFi activo
     */
    @ReactMethod
    public void acquireWifiLock(Promise promise) {
        try {
            WifiManager wifiManager = (WifiManager) reactContext.getApplicationContext()
                    .getSystemService(Context.WIFI_SERVICE);
            if (wifiManager == null) {
                promise.reject("ERROR", "WifiManager not available");
                return;
            }

            releaseWifiLockIfHeld();

            // Usamos WIFI_MODE_FULL_HIGH_PERF (API 12+) para máximo rendimiento y evitar
            // suspensión de red
            // Fallback a WIFI_MODE_FULL si por alguna razón falla (poco probable en API
            // 16+)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.HONEYCOMB_MR1) {
                    wifiLock = wifiManager.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF,
                            TAG + ":WifiHighPerfLock");
                } else {
                    wifiLock = wifiManager.createWifiLock(WifiManager.WIFI_MODE_FULL, TAG + ":WifiFullLock");
                }
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();

                // También adquirimos MulticastLock para asegurar que paquetes de red no sean
                // filtrados/bloqueados
                multicastLock = wifiManager.createMulticastLock(TAG + ":MulticastLock");
                multicastLock.setReferenceCounted(false);
                multicastLock.acquire();

                Log.d(TAG, "acquireWifiLock: WiFi HighPerf + Multicast Locks acquired");
                promise.resolve("WiFi HighPerf + Multicast Locks acquired");
            } catch (Exception e) {
                Log.e(TAG, "acquireWifiLock: Error during acquisition", e);
                promise.reject("ERROR", "Failed to acquire WifiLock/MulticastLock: " + e.getMessage());
            }
        } catch (Exception e) {
            Log.e(TAG, "acquireWifiLock: Error", e);
            promise.reject("ERROR", "Failed to acquire WifiLock: " + e.getMessage(), e);
        }
    }

    /**
     * Libera el WifiLock
     */
    @ReactMethod
    public void releaseWifiLock(Promise promise) {
        try {
            boolean wasHeld = releaseWifiLockIfHeld();
            Log.d(TAG, "releaseWifiLock: " + (wasHeld ? "released" : "not held"));
            promise.resolve(wasHeld ? "WiFi Locks released" : "WiFi Locks were not held");
        } catch (Exception e) {
            Log.e(TAG, "releaseWifiLock: Error", e);
            promise.reject("ERROR", "Failed to release WifiLock: " + e.getMessage(), e);
        }
    }

    /**
     * Establece la política de suspensión de WiFi (WIFI_SLEEP_POLICY_NEVER = 2)
     */
    @ReactMethod
    public void setWifiSleepPolicy(int policy, Promise promise) {
        try {
            // Verificar permisos en Android 6.0+
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.System.canWrite(reactContext)) {
                promise.reject("PERMISSION_ERROR", "WRITE_SETTINGS permission required");
                return;
            }

            boolean success = Settings.System.putInt(
                    reactContext.getContentResolver(),
                    Settings.System.WIFI_SLEEP_POLICY,
                    policy);

            if (success) {
                Log.d(TAG, "setWifiSleepPolicy: " + policy);
                promise.resolve("WiFi Sleep Policy set to: " + policy);
            } else {
                promise.reject("ERROR", "Failed to set WiFi Sleep Policy");
            }
        } catch (Exception e) {
            Log.e(TAG, "setWifiSleepPolicy: Error", e);
            promise.reject("ERROR", "Failed to set policy: " + e.getMessage(), e);
        }
    }

    // ==================== MÉTODOS PRIVADOS (INTERNAL HELPERS) ====================

    private boolean isDeviceAdminEnabled() {
        try {
            return devicePolicyManager != null &&
                    adminComponent != null &&
                    devicePolicyManager.isAdminActive(adminComponent);
        } catch (Exception e) {
            return false;
        }
    }

    private int getWakeLockFlag(String type) {
        switch (type.toLowerCase()) {
            case "partial":
                return WAKELOCK_PARTIAL;
            case "dim":
                return WAKELOCK_SCREEN_DIM;
            case "bright":
                return WAKELOCK_SCREEN_BRIGHT;
            case "full":
                return WAKELOCK_FULL;
            default:
                return WAKELOCK_SCREEN_BRIGHT;
        }
    }

    private boolean releaseWakeLockIfHeld() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
                wakeLock = null;
                return true;
            }
        } catch (Exception e) {
            Log.e(TAG, "releaseWakeLockIfHeld: Error", e);
        }
        return false;
    }

    private boolean releaseWifiLockIfHeld() {
        try {
            boolean released = false;
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
                wifiLock = null;
                released = true;
            }
            if (multicastLock != null && multicastLock.isHeld()) {
                multicastLock.release();
                multicastLock = null;
                released = true;
            }
            return released;
        } catch (Exception e) {
            Log.e(TAG, "releaseWifiLockIfHeld: Error", e);
        }
        return false;
    }

    private boolean tryAlternativeScreenOff() {
        try {
            Activity activity = getCurrentActivity();
            if (activity == null)
                return false;

            // Brillo mínimo
            activity.runOnUiThread(() -> {
                WindowManager.LayoutParams params = activity.getWindow().getAttributes();
                params.screenBrightness = 0.0f;
                params.flags &= ~WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
                activity.getWindow().setAttributes(params);
            });

            // Timeout corto (si tiene permisos)
            try {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.System.canWrite(reactContext)) {
                    Settings.System.putInt(
                            reactContext.getContentResolver(),
                            Settings.System.SCREEN_OFF_TIMEOUT,
                            1000);
                }
            } catch (Exception e) {
                Log.e(TAG, "tryAlternativeScreenOff: Timeout error", e);
            }

            return true;
        } catch (Exception e) {
            Log.e(TAG, "tryAlternativeScreenOff: Error", e);
            return false;
        }
    }

    @Override
    public void onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy();
        releaseWakeLockIfHeld();
        releaseWifiLockIfHeld();
        Log.d(TAG, "onCatalystInstanceDestroy: Cleanup complete");
    }
}