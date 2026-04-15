import { NativeModules } from 'react-native';

// Obtener la referencia directa a la clase nativa que definiste en Java
const { BluetoothNative } = NativeModules;

/**
 * @typedef {object} ConnectedDeviceInfo
 * @property {string} name - Nombre del dispositivo Bluetooth conectado.
 * @property {string | null} address - Dirección MAC del dispositivo (podría ser nula en Android M+).
 */

/**
 * Clase de interfaz para interactuar con el módulo nativo de Bluetooth (Android).
 * Contiene métodos para verificar la capacidad y el estado de conexión del dispositivo.
 */
class BluetoothNativeModule {
  /**
   * Verifica si el dispositivo Android tiene capacidad de hardware Bluetooth.
   * @returns {Promise<boolean>} Resuelve a 'true' si el dispositivo tiene hardware Bluetooth.
   */
  static async hasBluetoothCapability() {
    try {
      // Llama al método nativo hasBluetoothCapability
      return await BluetoothNative.hasBluetoothCapability();
    } catch (error) {
      console.error('Error al verificar capacidad de Bluetooth:', error);
      // En caso de error, asumimos que no tiene capacidad o hay un fallo
      return false;
    }
  }

  /**
   * Desvincula (olvida) un dispositivo Bluetooth emparejado por su dirección MAC.
   * @param {string} address - Dirección MAC del dispositivo a desvincular.
   * @returns {Promise<boolean>} true si se desvinculó correctamente.
   */
  static async unpairDevice(address) {
    try {
      return await BluetoothNative.unpairDevice(address);
    } catch (error) {
      console.error('Error al desvincular dispositivo:', error);
      return false;
    }
  }

  /**
   * Verifica si existe una conexión activa en el perfil A2DP (Audio/Streaming).
   * @returns {Promise<boolean>} Resuelve a 'true' si hay un dispositivo conectado (A2DP).
   */
  static async isConnected() {
    try {
      // Llama al método nativo isBluetoothNativeConnected
      return await BluetoothNative.isBluetoothNativeConnected();
    } catch (error) {
      console.error('Error al verificar conexión de Bluetooth:', error);
      return false;
    }
  }

  /**
   * Obtiene la información del primer dispositivo Bluetooth conectado (A2DP).
   * El módulo nativo retorna un string que ya incluye el nombre y la dirección MAC (si disponible).
   * * Nota: Tu método nativo retorna un string concatenado o null. Este método
   * simplemente resuelve el string o null.
   * * @returns {Promise<string | null>} Resuelve a un string con el formato "Nombre (MAC)" o null.
   */
  static async getConnectedDeviceInfo() {
    try {
      // Llama al método nativo getConnectedBluetoothNative
      const result = await BluetoothNative.getConnectedBluetoothNative();
      return result;
    } catch (error) {
      console.error(
        'Error al obtener info del dispositivo Bluetooth conectado:',
        error,
      );
      return null;
    }
  }

  /**
   * Obtiene la lista de dispositivos vinculados directamente desde el adaptador nativo.
   * @returns {Promise<Array<{name: string, address: string, connected: boolean}>>}
   */
  static async getBondedDevices() {
    try {
      return await BluetoothNative.getBondedDevices();
    } catch (error) {
      console.error('Error al obtener dispositivos vinculados:', error);
      return [];
    }
  }
}

// Exportar la clase para usarla en el resto de la aplicación
export default BluetoothNativeModule;
// O exportar los métodos individualmente si prefieres:
// export const hasBluetoothCapability = BluetoothNativeModule.hasBluetoothCapability;
// export const isBluetoothConnected = BluetoothNativeModule.isConnected;
// export const getConnectedDeviceInfo = BluetoothNativeModule.getConnectedDeviceInfo;
