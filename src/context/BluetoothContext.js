import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  useMemo,
} from "react";
import { AppState } from "react-native";
import BluetoothNativeModule from "../service/BluetoothNativeModule";
import { useAppStore } from "../store/appStore";
import { NativeEventEmitter, NativeModules } from "react-native";

const { BluetoothNative } = NativeModules;
const bluetoothEventEmitter = new NativeEventEmitter(BluetoothNative);

// 1. Definir el estado inicial y la firma del contexto
const BluetoothContext = createContext({
  isConnectedBluetooth: false,
  hasBluetoothCapability: false,
  deviceName: null,
  checkBluetoothStatus: () => { }, // Función para forzar la revisión del estado
});

const MAX_ALLOWED = 5;

/**
 * Hook para la lógica de verificación de conexión y actualización de estado.
 */
const useBluetoothStatus = () => {
  const [isConnectedBluetooth, setIsConnectedBluetooth] = useState(false);
  const [hasBluetoothCapability, setHasBluetoothCapability] = useState(false);
  const [deviceName, setDeviceName] = useState(null);
  const isConfigured = useAppStore((state) => state.isConfigured);

  // Función principal que consulta el módulo nativo
  const checkBluetoothStatus = async () => {
    try {
      const hasCapability = await BluetoothNativeModule.hasBluetoothCapability();
      setHasBluetoothCapability(hasCapability);

      if (hasCapability) {
        const isConnected = await BluetoothNativeModule.isConnected();
        setIsConnectedBluetooth(isConnected);

        if (isConnected) {
          const info = await BluetoothNativeModule.getConnectedDeviceInfo();
          setDeviceName(info);
        } else {
          setDeviceName(null);
        }
        cleanUnconnectedDevices();
      } else {
        setIsConnectedBluetooth(false);
        setDeviceName(null);
      }
    } catch (e) {
      console.error("Error al verificar el estado de Bluetooth:", e);
      // Fallback en caso de error
      setHasBluetoothCapability(false);
      setIsConnectedBluetooth(false);
      setDeviceName(null);
    }
  };

  const cleanUnconnectedDevices = async () => {
    try {
      const bonded = await BluetoothNativeModule.getBondedDevices();

      // Filtrar los que están emparejados pero NO conectados
      // Nota: En nuestro nuevo método, connected es false por defecto ya que
      // la limpieza es para dispositivos "viejos" o "no usados".
      const unconnected = bonded.filter(d => !d.connected);

      if (unconnected.length > MAX_ALLOWED) {
        console.log(`⚠ Hay ${unconnected.length} dispositivos desvinculados. Limpiando excedente...`);

        // Ordenamos por algún criterio? Por ahora desvinculamos hasta quedar en MAX_ALLOWED
        const toRemove = unconnected.slice(0, unconnected.length - MAX_ALLOWED);

        for (const device of toRemove) {
          try {
            const result = await BluetoothNativeModule.unpairDevice(device.address);
            console.log(`Desvinculado: ${device.name} (${device.address}) - OK: ${result}`);
          } catch (err) {
            console.warn(`Error desvinculando ${device.name}:`, err);
          }
        }
      }
    } catch (err) {
      console.warn("Error leyendo dispositivos emparejados:", err);
    }
  };

  useEffect(() => {
    // Si no está configurado, no hacer nada aún
    if (!isConfigured) return;

    // Inicialización: Verificar estado al montar
    checkBluetoothStatus();

    // Suscripciones a Eventos Nativos (Reemplaza el polling)
    const listeners = [
      bluetoothEventEmitter.addListener("onBluetoothConnected", checkBluetoothStatus),
      bluetoothEventEmitter.addListener("onBluetoothDisconnected", checkBluetoothStatus),
      bluetoothEventEmitter.addListener("onBluetoothStateChanged", checkBluetoothStatus),
    ];

    const handleAppStateChange = (nextAppState) => {
      if (nextAppState === "active") {
        checkBluetoothStatus();
      }
    };

    const appStateSub = AppState.addEventListener("change", handleAppStateChange);

    // Limpieza al desmontar
    return () => {
      listeners.forEach(l => l.remove());

      if (appStateSub?.remove) {
        appStateSub.remove();
      } else {
        AppState.removeEventListener("change", handleAppStateChange);
      }
    };
  }, [isConfigured]);

  // Memoria del valor del contexto para evitar re-renders innecesarios
  const contextValue = useMemo(
    () => ({
      isConnectedBluetooth,
      hasBluetoothCapability,
      deviceName,
      checkBluetoothStatus,
    }),
    [isConnectedBluetooth, hasBluetoothCapability, deviceName, isConfigured]
  );

  return contextValue;
};

// 2. Definir el Provider
export const BluetoothProvider = ({ children }) => {
  const status = useBluetoothStatus();

  return (
    <BluetoothContext.Provider value={status}>
      {children}
    </BluetoothContext.Provider>
  );
};

// 3. Definir un hook personalizado para consumir el contexto
export const useBluetooth = () => useContext(BluetoothContext);
