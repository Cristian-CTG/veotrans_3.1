package com.veotrans.nativemodules;

import java.util.List;
import android.bluetooth.BluetoothDevice;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothA2dp;
import android.bluetooth.BluetoothHeadset;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;

public class BluetoothNative extends ReactContextBaseJavaModule implements LifecycleEventListener {
    private final ReactApplicationContext reactContext;
    private boolean isReceiverRegistered = false;

    private final BroadcastReceiver bluetoothReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (action == null)
                return;

            final String eventName;
            switch (action) {
                case BluetoothDevice.ACTION_ACL_CONNECTED:
                    eventName = "onBluetoothConnected";
                    break;
                case BluetoothDevice.ACTION_ACL_DISCONNECTED:
                    eventName = "onBluetoothDisconnected";
                    break;
                case BluetoothAdapter.ACTION_STATE_CHANGED:
                    int state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
                    if (state == BluetoothAdapter.STATE_ON || state == BluetoothAdapter.STATE_OFF) {
                        eventName = "onBluetoothStateChanged";
                    } else {
                        return;
                    }
                    break;
                default:
                    return;
            }
            sendEvent(eventName, null);
        }
    };

    public BluetoothNative(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        this.reactContext.addLifecycleEventListener(this);
    }

    private void sendEvent(String eventName, WritableMap params) {
        reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit(eventName, params);
    }

    private void registerReceiver() {
        if (!isReceiverRegistered) {
            IntentFilter filter = new IntentFilter();
            filter.addAction(BluetoothDevice.ACTION_ACL_CONNECTED);
            filter.addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED);
            filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
            reactContext.registerReceiver(bluetoothReceiver, filter);
            isReceiverRegistered = true;
        }
    }

    private void unregisterReceiver() {
        if (isReceiverRegistered) {
            reactContext.unregisterReceiver(bluetoothReceiver);
            isReceiverRegistered = false;
        }
    }

    @Override
    public void onHostResume() {
        registerReceiver();
    }

    @Override
    public void onHostPause() {
        // Opcionalmente podrías dejarlo registrado si quieres eventos en segundo plano
    }

    @Override
    public void onHostDestroy() {
        unregisterReceiver();
    }

    @Override
    public String getName() {
        return "BluetoothNative";
    }

    @ReactMethod
    public void getConnectedBluetoothNative(Promise promise) {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null || !adapter.isEnabled()) {
                promise.resolve(null);
                return;
            }

            adapter.getProfileProxy(reactContext, new BluetoothProfile.ServiceListener() {
                @Override
                public void onServiceConnected(int profile, BluetoothProfile proxy) {
                    List<BluetoothDevice> devices = proxy.getConnectedDevices();
                    if (devices != null && !devices.isEmpty()) {
                        BluetoothDevice device = devices.get(0);

                        String name = device.getName();
                        String address = null;

                        // Solo en versiones antiguas se puede acceder al address
                        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                            address = device.getAddress();
                        }

                        // Retorna un objeto JS con nombre y dirección (si disponible)
                        promise.resolve(name + (address != null ? " (" + address + ")" : ""));
                    } else {
                        promise.resolve(null);
                    }
                    adapter.closeProfileProxy(profile, proxy);
                }

                @Override
                public void onServiceDisconnected(int profile) {
                    promise.resolve(null);
                }
            }, BluetoothProfile.A2DP);

        } catch (Exception e) {
            promise.reject("ERROR_BLUETOOTH", e);
        }
    }

    @ReactMethod
    public void unpairDevice(String address, Promise promise) {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();

            if (adapter == null) {
                promise.reject("NO_ADAPTER", "Bluetooth Adapter not available");
                return;
            }

            // Buscar el dispositivo emparejado
            for (BluetoothDevice device : adapter.getBondedDevices()) {
                if (device.getAddress().equals(address)) {
                    try {
                        // Reflection para removeBond()
                        java.lang.reflect.Method removeBondMethod = device.getClass().getMethod("removeBond");
                        boolean success = (boolean) removeBondMethod.invoke(device);

                        promise.resolve(success);
                        return;

                    } catch (Exception e) {
                        promise.reject("UNPAIR_ERROR", e);
                        return;
                    }
                }
            }

            // Si llega aquí, el dispositivo no estaba emparejado
            promise.resolve(false);

        } catch (Exception e) {
            promise.reject("UNPAIR_EXCEPTION", e);
        }
    }

    @ReactMethod
    public void isBluetoothNativeConnected(Promise promise) {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                promise.resolve(false);
                return;
            }

            // Verificar perfil A2DP (audio)
            adapter.getProfileProxy(reactContext, new BluetoothProfile.ServiceListener() {
                @Override
                public void onServiceConnected(int profile, BluetoothProfile proxy) {
                    boolean connected = !proxy.getConnectedDevices().isEmpty();
                    promise.resolve(connected);
                    adapter.closeProfileProxy(profile, proxy);
                }

                @Override
                public void onServiceDisconnected(int profile) {
                    promise.resolve(false);
                }
            }, BluetoothProfile.A2DP);

        } catch (Exception e) {
            promise.reject("ERROR_BLUETOOTH", e);
        }
    }

    @ReactMethod
    public void getBondedDevices(Promise promise) {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                promise.reject("NO_ADAPTER", "Bluetooth Adapter not available");
                return;
            }

            WritableArray bondedDevices = Arguments.createArray();
            for (BluetoothDevice device : adapter.getBondedDevices()) {
                WritableMap deviceMap = Arguments.createMap();
                deviceMap.putString("name", device.getName());
                deviceMap.putString("address", device.getAddress());
                deviceMap.putBoolean("connected", false);
                bondedDevices.pushMap(deviceMap);
            }
            promise.resolve(bondedDevices);
        } catch (Exception e) {
            promise.reject("ERROR_BONDED_DEVICES", e);
        }
    }

    @ReactMethod
    public void hasBluetoothCapability(Promise promise) {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            // Si getDefaultAdapter() retorna null, el dispositivo no tiene Bluetooth
            boolean hasBluetooth = adapter != null;
            promise.resolve(hasBluetooth);
        } catch (Exception e) {
            promise.reject("ERROR_BLUETOOTH_CHECK", e);
        }
    }
}