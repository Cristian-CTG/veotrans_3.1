import create from "zustand";
import SafeStorage from "../utils/SafeStorage";

export const useAppStore = create((set, get) => ({
  plate: null,
  seatNumber: null,
  themeColor: "#8a9597",
  isBerlina: false,
  isConfigured: false,
  language: "es",
  isHydrated: false, // 🔥 clave

  // --- Inicialización ---
  initializeFromStorage: async () => {
    try {
      const plate = await SafeStorage.getItem("@plate");
      const seatNumber = await SafeStorage.getItem("@seatNumber");

      set({
        plate: plate || null,
        seatNumber: seatNumber ? Number(seatNumber) : null,
      });

      get()._checkConfig();

      set({ isHydrated: true }); // 🔥 ya cargó

      console.log("AppStore: Restored", { plate, seatNumber });
    } catch (e) {
      console.warn("AppStore: Error loading", e);
      set({ isHydrated: true }); // evitar bloqueo infinito
    }
  },

  setPlate: async (plate) => {
    set({ plate });
    get()._checkConfig();

    try {
      if (plate != null) {
        await SafeStorage.setItem("@plate", plate); // 🔥 await
      } else {
        await SafeStorage.removeItem("@plate");
      }
    } catch (e) {
      console.warn("Error saving plate", e);
    }
  },

  setSeatNumber: async (num) => {
    set({ seatNumber: num });
    get()._checkConfig();

    try {
      if (num != null) {
        await SafeStorage.setItem("@seatNumber", num.toString()); // 🔥 await
      } else {
        await SafeStorage.removeItem("@seatNumber");
      }
    } catch (e) {
      console.warn("Error saving seatNumber", e);
    }
  },

  setThemeColor: (color) => set({ themeColor: color }),

  setBerlina: (flag) => set({ isBerlina: flag }),

  _checkConfig: () => {
    const state = get();
    set({
      isConfigured: !!state.plate && !!state.seatNumber,
    });
  },

  setLanguage: (lang) => set({ language: lang }),

  reset: async () => {
    set({
      plate: null,
      seatNumber: null,
      themeColor: "#8a9597",
      isBerlina: false,
      isConfigured: false,
    });

    await SafeStorage.removeItem("@plate");
    await SafeStorage.removeItem("@seatNumber");
  },
}));