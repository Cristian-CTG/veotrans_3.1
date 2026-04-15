import { NativeModules } from 'react-native';

/**
 * SafeStorage Defensive Utility (v3.1.13)
 *
 * Se ha eliminado la dependencia directa en la librería para evitar crashes
 * catastróficos si el módulo nativo falla al inyectarse.
 */

// Fallback en memoria si AsyncStorage no está disponible
const MEMORY_STORAGE = {};

// Obtener referencia segura a AsyncStorage solo si existe en NativeModules
const getInternalAsyncStorage = () => {
  try {
    const AsyncStorage = require('@react-native-community/async-storage').default;

    if (AsyncStorage && typeof AsyncStorage.getItem === 'function') {
      return AsyncStorage;
    }

    return null;
  } catch (e) {
    return null;
  }
};
export const getItem = async (key) => {
  try {
    const storage = getInternalAsyncStorage();
    if (storage) {
      return await storage.getItem(key);
    }
    return MEMORY_STORAGE[key] || null;
  } catch (error) {
    return MEMORY_STORAGE[key] || null;
  }
};

export const setItem = async (key, value) => {
  try {
    const storage = getInternalAsyncStorage();
    if (storage) {
      await storage.setItem(key, value);
    }
    MEMORY_STORAGE[key] = value;
  } catch (error) {
    MEMORY_STORAGE[key] = value;
  }
};

export const removeItem = async (key) => {
  try {
    const storage = getInternalAsyncStorage();
    if (storage) {
      await storage.removeItem(key);
    }
    delete MEMORY_STORAGE[key];
  } catch (error) {
    delete MEMORY_STORAGE[key];
  }
};

export const getAllKeys = async () => {
  try {
    const storage = getInternalAsyncStorage();
    if (storage) {
      return await storage.getAllKeys();
    }
    return Object.keys(MEMORY_STORAGE);
  } catch (error) {
    return Object.keys(MEMORY_STORAGE);
  }
};

export const multiRemove = async (keys) => {
  try {
    const storage = getInternalAsyncStorage();
    if (storage) {
      await storage.multiRemove(keys);
    }
    keys.forEach(key => delete MEMORY_STORAGE[key]);
  } catch (error) {
    keys.forEach(key => delete MEMORY_STORAGE[key]);
  }
};

const SafeStorage = {
  getItem,
  setItem,
  removeItem,
  getAllKeys,
  multiRemove,
};

export default SafeStorage;
