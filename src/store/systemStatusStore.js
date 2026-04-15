import create from 'zustand';

export const useSystemStatusStore = create((set, get) => ({
  // --- Estados del dispositivo ---
  hasBluetooth: false,
  isBluetoothOn: false,
  isWifiConnected: false,

  // --- Estado del servidor ---
  isServerOnline: false,

  // --- Setters ---
  setHasBluetooth: (flag) => set({ hasBluetooth: flag }),
  setBluetoothOn: (flag) => set({ isBluetoothOn: flag }),
  setWifiConnected: (flag) => set({ isWifiConnected: flag }),
  setServerOnline: (flag) => set({ isServerOnline: flag }),

  // --- Método que prueba el servidor ---
  // FIX: fetch() no acepta { timeout } como opción nativa.
  // En Android 4.4 / JSC antiguo esto lanzaba un error silencioso.
  // Solución: usar un Promise.race() manual para el timeout.
  checkServerStatus: async (url) => {
    const TIMEOUT_MS = 4000;

    const timeoutPromise = new Promise(function(_, reject) {
      setTimeout(function() {
        reject(new Error('timeout'));
      }, TIMEOUT_MS);
    });

    try {
      const res = await Promise.race([
        fetch(url),
        timeoutPromise,
      ]);
      set({ isServerOnline: res.ok });
    } catch (err) {
      set({ isServerOnline: false });
    }
  },
}));