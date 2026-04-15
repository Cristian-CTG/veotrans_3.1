package com.veotrans.nativemodules;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.facebook.react.bridge.WritableMap;

public class VolumeModule extends ReactContextBaseJavaModule implements LifecycleEventListener {
    private static final String TAG = "VolumeModule";
    private final ReactApplicationContext reactContext;
    private final AudioManager audioManager;
    private BroadcastReceiver volumeReceiver;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public VolumeModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        audioManager = (AudioManager) reactContext.getSystemService(Context.AUDIO_SERVICE);
        reactContext.addLifecycleEventListener(this);
        registerVolumeReceiver();
    }

    @Override
    public String getName() {
        return "VolumeModule";
    }

    private void registerVolumeReceiver() {
        try {
            if (volumeReceiver != null)
                return;

            IntentFilter filter = new IntentFilter();
            // Broadcaster action used by many devices when volume changes
            filter.addAction("android.media.VOLUME_CHANGED_ACTION");

            volumeReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    try {
                        if (intent == null || intent.getAction() == null)
                            return;
                        if (!"android.media.VOLUME_CHANGED_ACTION".equals(intent.getAction()))
                            return;

                        // Obtener volumen actual de STREAM_MUSIC
                        int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
                        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);

                        WritableMap params = Arguments.createMap();
                        params.putInt("current", current);
                        params.putInt("max", max);
                        params.putDouble("percent", (max > 0) ? (current * 100.0 / max) : 0);

                        sendEvent("onVolumeChanged", params);
                    } catch (Exception e) {
                        Log.e(TAG, "Error en receiver:onReceive", e);
                    }
                }
            };

            reactContext.registerReceiver(volumeReceiver, filter);
            Log.d(TAG, "Volume receiver registrado");
        } catch (Exception e) {
            Log.e(TAG, "registerVolumeReceiver error", e);
        }
    }

    private void unregisterVolumeReceiver() {
        try {
            if (volumeReceiver != null) {
                reactContext.unregisterReceiver(volumeReceiver);
                volumeReceiver = null;
                Log.d(TAG, "Volume receiver unregister");
            }
        } catch (Exception e) {
            Log.e(TAG, "unregisterVolumeReceiver error", e);
        }
    }

    private void sendEvent(String eventName, WritableMap params) {
        try {
            reactContext
                    .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                    .emit(eventName, params);
        } catch (Exception e) {
            Log.e(TAG, "sendEvent error", e);
        }
    }

    // Util: asegura que las llamadas que interactúan con AudioManager corran en UI
    // thread
    private void runOnUiThread(Runnable r) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            r.run();
        } else {
            mainHandler.post(r);
        }
    }

    @ReactMethod
    public void getSystemVolume(Promise promise) {
        try {
            if (audioManager == null) {
                promise.reject("VOLUME_ERROR", "AudioManager not available");
                return;
            }
            int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
            promise.resolve(current);
        } catch (Exception e) {
            promise.reject("VOLUME_ERROR", e.getMessage(), e);
        }
    }

    @ReactMethod
    public void getMaxVolume(Promise promise) {
        try {
            if (audioManager == null) {
                promise.reject("VOLUME_ERROR", "AudioManager not available");
                return;
            }
            int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            promise.resolve(max);
        } catch (Exception e) {
            promise.reject("VOLUME_ERROR", e.getMessage(), e);
        }
    }

    /**
     * setSystemVolume recibe un valor absoluto de volume (int) acorde al stream
     * (0..max)
     */
    @ReactMethod
    public void setSystemVolume(final int volumeValue, final Promise promise) {
        try {
            if (audioManager == null) {
                promise.reject("VOLUME_ERROR", "AudioManager not available");
                return;
            }

            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                        int v = volumeValue;
                        if (v < 0)
                            v = 0;
                        if (v > max)
                            v = max;

                        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, v, 0);

                        int current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
                        double percent = (max > 0) ? (current * 100.0 / max) : 0;

                        // Create FIRST map for the event
                        WritableMap eventParams = Arguments.createMap();
                        eventParams.putInt("current", current);
                        eventParams.putInt("max", max);
                        eventParams.putDouble("percent", percent);
                        sendEvent("onVolumeChanged", eventParams);

                        // Create SECOND map for the promise (cannot reuse the first one)
                        WritableMap promiseResult = Arguments.createMap();
                        promiseResult.putInt("current", current);
                        promiseResult.putInt("max", max);
                        promiseResult.putDouble("percent", percent);
                        promise.resolve(promiseResult);

                    } catch (SecurityException se) {
                        promise.reject("PERMISSION_ERROR", "Permission denied to modify system volume", se);
                    } catch (Exception e) {
                        promise.reject("VOLUME_ERROR", e.getMessage(), e);
                    }
                }
            });
        } catch (Exception e) {
            promise.reject("VOLUME_ERROR", e.getMessage(), e);
        }
    }

    // Conveniencia: set volume por porcentaje (0-100)
    @ReactMethod
    public void setSystemVolumePercent(final double percent, final Promise promise) {
        try {
            if (audioManager == null) {
                promise.reject("VOLUME_ERROR", "AudioManager not available");
                return;
            }
            final int max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int target = (int) Math.round(max * Math.max(0.0, Math.min(100.0, percent)) / 100.0);

            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        // Establecer volumen sin flags (sin mostrar UI del sistema)
                        audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0);

                        // Resolver promise inmediatamente sin crear mapas
                        promise.resolve(null);

                        // NO emitir evento aquí - dejar que el BroadcastReceiver lo maneje

                    } catch (Exception e) {
                        promise.reject("VOLUME_ERROR", e.getMessage(), e);
                    }
                }
            });
        } catch (Exception e) {
            promise.reject("VOLUME_ERROR", e.getMessage(), e);
        }
    }

    // Lifecycle hooks
    @Override
    public void onHostResume() {
        // nothing
    }

    @Override
    public void onHostPause() {
        // nothing
    }

    @Override
    public void onHostDestroy() {
        unregisterVolumeReceiver();
    }
}
