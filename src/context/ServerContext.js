import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { AppState } from "react-native";
import DeviceInfo from "react-native-device-info";
import { io } from "socket.io-client";
import SERVER from "../constants/server";
import { SERVER_TYPES } from "../constants/serverConfig";
import configService from "../service/ConfigService";
import { useAppStore } from "../store/appStore";
import api from "../utils/api";

// El BASE_URL se obtiene dinámicamente de configService

const ServerContext = createContext({
  isServerHealthy: false,
  lastResponse: null,
  socketConnected: false,
  checkServerHealth: () => { },
  registerDevice: () => { },
  updateDeviceStatus: () => { },
  reportDeviceError: () => Promise.resolve(),
  sendHeartbeat: () => { },
  sendSeatEvent: (event, data) => { }, // Nuevo método
});

const useServerHealth = () => {
  const [isServerHealthy, setIsServerHealthy] = useState(false);
  const [lastResponse, setLastResponse] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef(null);
  const seatSocketRef = useRef(null);
  const deviceIdRef = useRef(null);
  const seatNumber = useAppStore((state) => state.seatNumber);
  const plate = useAppStore((state) => state.plate);
  const isConfigured = useAppStore((state) => state.isConfigured);
  const apiLevel = DeviceInfo.getModel();
  const appVersion = DeviceInfo.getVersion();

  const checkServerHealth = useCallback(async () => {
    try {
      // Guard: Solo intentar si la app está configurada
      if (!isConfigured) return;

      // Guard: LTIME no tiene endpoint /health
      const activeServerId = configService.getActiveServerType();
      if (activeServerId === SERVER_TYPES.LTIME) {
        setIsServerHealthy(false);
        return;
      }

      // Guard: Si no hay host configurado (o es localhost en dispositivo real), no intentar
      const config = configService.getCurrentConfig();
      if (!config.host || config.host === 'localhost' || config.host === '127.0.0.1') {
        // En dispositivo físico, localhost no funcionará
        return;
      }

      const data = await api.get('health');
      setIsServerHealthy(true);
      setLastResponse(data);
    } catch (err) {
      // console.log("Error al verificar health:", err?.message || err);
      // Reduce noise in logs for health checks
      setIsServerHealthy(false);
      setLastResponse(null);
    }
  }, [isConfigured]);

  // No usaremos BASE_URL estático, sino configService.getBaseUrl()
  // const BASE_URL = `http://${SERVER.HOST}:${SERVER.PORT}`;

  const connectSocket = useCallback(
    async (deviceId) => {
      // 1. Siempre desconectar el socket existente primero
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocketConnected(false);
      }

      const baseUrl = configService.getBaseUrl();
      console.log(`[ServerContext] Conectando al socket en: ${baseUrl}`);

      const socket = io(`${baseUrl}/devices`, {
        transports: ["websocket", "polling"],
        query: { deviceId },
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,  // Intentar para siempre en vehículos móvil
        reconnectionDelay: 2000,       // Empezar con 2s
        reconnectionDelayMax: 10000,    // No superar 10s de espera entre intentos
        randomizationFactor: 0.5,
        timeout: 30000,                // Timeout de conexión de 30s
      });

      socket.on("connect", () => {
        console.log("🔌 Socket conectado correctamente");
        setSocketConnected(true);
      });

      socket.on("connect_error", (error) => {
        console.log("⚠️ Error de conexión de socket:", error.message);
        setSocketConnected(false);
      });

      socket.on("reconnect_attempt", (attempt) => {
        console.log(`🔄 Intento de reconexión #${attempt}`);
      });

      socket.on("reconnect", (attempt) => {
        console.log(`✅ Socket reconectado tras ${attempt} intentos`);
        setSocketConnected(true);
      });

      socket.on("disconnect", (reason) => {
        console.log("❌ Socket desconectado:", reason);
        setSocketConnected(false);
        if (reason === "io server disconnect") {
          // Si el servidor forzó la desconexión, reconectamos manualmente
          socket.connect();
        }
      });

      // Removed unused device list listeners to save bandwidth/CPU
      // devices_snapshot, device_registered, device_status_updated were not used by the client UI

      socket.on("heartbeat_ack", (payload) => {
        // console.log("Heartbeat acknowledged:", payload);
      });

      socketRef.current = socket;
    },
    [isConfigured]
  );


  const connectSeatSocket = useCallback((seatNum) => {

    // Guard: Solo si está configurado
    if (seatNum === null || seatNum === undefined) {
      if (seatSocketRef.current) {
        console.log('[ServerContext] Sin asiento: Desconectando socket del asiento');
        seatSocketRef.current.disconnect();
        seatSocketRef.current = null;
      }
      return;
    }

    if (seatSocketRef.current) {
      seatSocketRef.current.disconnect();
    }

    const baseUrl = configService.getBaseUrl();
    console.log(`[ServerContext] Conectando al socket del ASIENTO en: ${baseUrl}`);

    const numSeat = parseInt(seatNum, 10);
    const socket = io(`${baseUrl}/seats`, {
      transports: ["websocket", "polling"],
      query: { seatNumber: numSeat || seatNum },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
      randomizationFactor: 0.5,
      timeout: 30000,
    });

    socket.on("connect", () => {
      console.log(`💺 Seat ${seatNum} Socket connected`);
      // Register seat immediately on connection
      socket.emit('register_seat', {
        seatNumber: numSeat,
        ipAddress: "0.0.0.0", // Server will detect actual IP, sending placeholder
        userAgent: `VeoTrans App/Android ${apiLevel}`
      });
    });

    socket.on("connect_error", (error) => {
      console.log("⚠️ Seat Socket error:", error.message);
    });

    // Join room if needed (though register_seat might handle it)
    socket.emit('join_room', { seatNumber: numSeat });

    seatSocketRef.current = socket;
  }, [apiLevel]);

  const initializeDevice = useCallback(async () => {
    const uniqueId = await DeviceInfo.getUniqueId();
    deviceIdRef.current = uniqueId || `device-${Date.now()}`;
    await connectSocket(deviceIdRef.current);
  }, [connectSocket]);

  const registerDevice = useCallback(
    (payload = {}) => {
      if (!socketRef.current || !socketRef.current.connected) {
        return;
      }

      console.log({
        apiLevel
      })

      const payloadToSend = {
        deviceId: deviceIdRef.current,
        platform: `Android ${apiLevel}`,
        appVersion,
        ...payload,
      };

      if (seatNumber !== null && seatNumber !== undefined) {
        payloadToSend.seatNumber = seatNumber;
      }


      payloadToSend.metadata = {
        plate,
        ...payload.metadata,
      };

      socketRef.current.emit("register_device", payloadToSend);
    },
    [plate, seatNumber, apiLevel, appVersion]
  );

  const updateDeviceStatus = useCallback(
    (payload = {}) => {
      if (!socketRef.current || !socketRef.current.connected) {
        return;
      }

      const payloadToSend = {
        deviceId: deviceIdRef.current,
        ...payload,
      };

      if (seatNumber !== null && seatNumber !== undefined && payloadToSend.seatNumber === undefined) {
        payloadToSend.seatNumber = seatNumber;
      }

      socketRef.current.emit("update_status", payloadToSend);
    },
    [seatNumber]
  );

  const reportDeviceError = useCallback(
    async ({ message, code, details }) => {
      if (!deviceIdRef.current) return;

      try {
        await api.post('deviceError', {
          deviceId: deviceIdRef.current,
          message,
          code,
          details,
        });
      } catch (error) {
        console.log("Error al reportar error del dispositivo:", error.message);
      }
    },
    []
  );

  const sendHeartbeat = useCallback(() => {
    if (!socketRef.current || !socketRef.current.connected || !deviceIdRef.current) {
      return;
    }
    socketRef.current.emit("heartbeat", { deviceId: deviceIdRef.current });
  }, []);

  const sendSeatEvent = useCallback((event, data = {}) => {
    if (!seatSocketRef.current || !seatSocketRef.current.connected) {
      // console.log("⚠️ Cannot send seat event: Seat socket disconnected", event);
      return;
    }
    // console.log("📤 Emitting seat event:", event, data);
    const numSeat = parseInt(seatNumber, 10);
    if (isNaN(numSeat)) return;

    seatSocketRef.current.emit(event, {
      seatNumber: numSeat,
      ...data
    });
  }, [seatNumber]);

  useEffect(() => {
    // 0. Listener para cambios de configuración externa (SetupScreen)
    const onConfigChange = () => {
      console.log('[ServerContext] Configuración cambiada, reinicializando sockets...');

      // 1. Reconectar socket principal
      if (deviceIdRef.current) {
        connectSocket(deviceIdRef.current);
      }

      // 2. Reconectar socket de asiento si existe
      if (seatNumber !== null && seatNumber !== undefined) {
        connectSeatSocket(seatNumber);
      }

      // 3. Verificar estado del nuevo servidor
      checkServerHealth();
    };
    configService.addListener(onConfigChange);

    checkServerHealth();

    const setup = async () => {
      await initializeDevice();
    };
    setup();

    const healthInterval = setInterval(() => {
      if (AppState.currentState === "active") {
        checkServerHealth();
      }
    }, 15000); // Poll every 15s when active

    const handleAppStateChange = (nextState) => {
      if (nextState === "active") {
        checkServerHealth();
        if (socketRef.current && !socketRef.current.connected) {
          socketRef.current.connect();
        }
        if (seatSocketRef.current && !seatSocketRef.current.connected) {
          seatSocketRef.current.connect();
        }
        // If screen is on (Foreground), seat is 'ocupado'
        sendSeatEvent('update_seat_status', { status: 'ocupado' });
      } else if (nextState.match(/inactive|background/)) {
        // If screen is off/minimized, seat is 'disponible'
        sendSeatEvent('update_seat_status', { status: 'disponible' });
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      configService.removeListener(onConfigChange);
      clearInterval(healthInterval);

      if (subscription?.remove) {
        subscription.remove();
      } else {
        AppState.removeEventListener("change", handleAppStateChange);
      }

      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (seatSocketRef.current) {
        seatSocketRef.current.disconnect();
      }
    };
  }, [checkServerHealth, initializeDevice, connectSocket, isConfigured]);

  useEffect(() => {
    const hasSeatNumber = seatNumber || seatNumber === 0;


    if (!hasSeatNumber) {
      return;
    }

    // Connect seat socket
    connectSeatSocket(seatNumber);

    if (socketRef.current && socketRef.current.connected) {
      registerDevice();
    }
  }, [seatNumber, plate, registerDevice, socketConnected, connectSeatSocket]);

  // Heartbeat interval
  useEffect(() => {
    if (!socketConnected) return;

    const interval = setInterval(() => {
      sendHeartbeat();
    }, 30000); // Send heartbeat every 30 seconds

    return () => clearInterval(interval);
  }, [socketConnected, sendHeartbeat]);

  const contextValue = useMemo(
    () => ({
      isServerHealthy,
      lastResponse,
      socketConnected,
      checkServerHealth,
      registerDevice,
      updateDeviceStatus,
      reportDeviceError,
      sendHeartbeat,
      sendSeatEvent,
    }),
    [
      isServerHealthy,
      lastResponse,
      socketConnected,
      checkServerHealth,
      registerDevice,
      updateDeviceStatus,
      reportDeviceError,
      sendHeartbeat,
      sendSeatEvent,
    ]
  );

  return contextValue;
};

export const ServerProvider = ({ children }) => {
  const status = useServerHealth();
  return (
    <ServerContext.Provider value={status}>
      {children}
    </ServerContext.Provider>
  );
};

export const useServer = () => useContext(ServerContext);
