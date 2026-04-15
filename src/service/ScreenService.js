import { NativeModules, Platform } from "react-native";

const { ScreenManagementModule } = NativeModules;

/**
 * ScreenService - Servicio centralizado para gestionar control de pantalla y brillo
 * 
 * Ahora usa el módulo unificado ScreenManagementModule
 * Compatible con Android 4.1 (API 16) en adelante
 */
const sleep = ms =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

class ScreenService {
  constructor() {
    this.initialized = false;
    this.hasDeviceAdmin = false;
    this.hasWriteSettings = false;
    this.originalBrightness = null;
    this.originalTimeout = null;
    this.originalBrightnessMode = null;
    this.manuallySuspended = false; // Flag para controlar reactivación automática
    this.lastSuspensionRequest = 0; // Timestamp para evitar rebotes de UI
  }

  /**
   * Verifica si la pantalla fue suspendida manualmente por el usuario
   */
  isManuallySuspended() {
    return this.manuallySuspended;
  }

  /**
   * Resetea el flag de suspensión manual (usar al interactuar)
   */
  resetManualSuspension() {
    this.manuallySuspended = false;
  }

  /**
   * Inicializa el servicio y verifica permisos disponibles
   */
  async initialize() {
    if (Platform.OS !== "android") {
      console.warn("ScreenService: Only available on Android");
      return false;
    }

    try {
      // Verificar permisos de Device Admin
      this.hasDeviceAdmin = await ScreenManagementModule.isDeviceAdmin();

      // Verificar permisos de WRITE_SETTINGS
      this.hasWriteSettings = await ScreenManagementModule.hasWriteSettingsPermission();

      // Guardar configuración original
      await this._saveOriginalSettings();

      this.initialized = true;

      console.log("ScreenService initialized:", {
        deviceAdmin: this.hasDeviceAdmin,
        writeSettings: this.hasWriteSettings,
      });

      return true;
    } catch (error) {
      console.error("ScreenService: Initialization error", error);
      return false;
    }
  }

  /**
   * Guarda la configuración original del dispositivo
   * @private
   */
  async _saveOriginalSettings() {
    try {
      this.originalBrightness = await ScreenManagementModule.getBrightness();
      this.originalTimeout = await ScreenManagementModule.getScreenTimeout();
      this.originalBrightnessMode = await ScreenManagementModule.isAutoBrightness();

      console.log("ScreenService: Original settings saved", {
        brightness: this.originalBrightness,
        timeout: this.originalTimeout,
        brightnessMode: this.originalBrightnessMode ? "auto" : "manual",
      });
    } catch (error) {
      console.error("ScreenService: Error saving original settings", error);
    }
  }

  /**
   * Verifica si el servicio está listo para usar
   */
  isReady() {
    return this.initialized;
  }

  /**
   * Obtiene información sobre los métodos disponibles
   */
  async getAvailableMethods() {
    try {
      await this.checkPermissions();

      return {
        deviceAdmin: this.hasDeviceAdmin,
        writeSettings: this.hasWriteSettings,
        details: `Device Admin: ${this.hasDeviceAdmin ? "Available" : "Not available"}\nWrite Settings: ${this.hasWriteSettings ? "Available" : "Not available"}`,
      };
    } catch (error) {
      console.error("ScreenService: Error getting available methods", error);
      return null;
    }
  }

  // ==================== PERMISOS ====================

  /**
   * Solicita todos los permisos necesarios
   */
  async requestAllPermissions(options = {}) {
    const normalizedOptions =
      typeof options === "boolean" ? { force: options } : options;
    const {
      force = false,
      forceDeviceAdmin = force,
      forceWriteSettings = force,
    } = normalizedOptions;

    const results = {
      deviceAdmin: false,
      writeSettings: false,
    };

    try {
      // Solicitar Device Admin
      if (forceDeviceAdmin) {
        await this.forceDeviceAdminPrompt();
      } else if (!this.hasDeviceAdmin) {
        await ScreenManagementModule.requestDeviceAdmin();
        console.log(
          "ScreenService: Device Admin permission requested (user must grant it)"
        );
      } else {
        results.deviceAdmin = true;
      }

      // Solicitar WRITE_SETTINGS
      if (forceWriteSettings && !this.hasWriteSettings) {
        await this.forceWriteSettingsPrompt();
      } else if (!this.hasWriteSettings) {
        const granted =
          await ScreenManagementModule.requestWriteSettingsPermission();
        results.writeSettings = granted;
        console.log("ScreenService: Write Settings permission requested");
      } else {
        results.writeSettings = true;
      }

      const refreshedPermissions = await this.checkPermissions();
      if (refreshedPermissions) {
        results.deviceAdmin = refreshedPermissions.deviceAdmin;
        results.writeSettings = refreshedPermissions.writeSettings;
      }

      return results;
    } catch (error) {
      console.error("ScreenService: Error requesting permissions", error);
      return results;
    }
  }

  /**
   * Solicita solo permiso de Device Admin
   */
  async requestDeviceAdminPermission() {
    try {
      await ScreenManagementModule.requestDeviceAdmin();
      return true;
    } catch (error) {
      console.error("ScreenService: Error requesting Device Admin", error);
      return false;
    }
  }

  /**
   * Solicita solo permiso de WRITE_SETTINGS
   */
  async requestWriteSettingsPermission() {
    try {
      const granted = await ScreenManagementModule.requestWriteSettingsPermission();
      return granted;
    } catch (error) {
      console.error("ScreenService: Error requesting Write Settings", error);
      return false;
    }
  }

  /**
   * Fuerza un nuevo prompt de Device Admin removiendo el permiso actual
   */
  async forceDeviceAdminPrompt() {
    try {
      const isAdmin = await ScreenManagementModule.isDeviceAdmin();
      if (isAdmin) {
        await ScreenManagementModule.removeDeviceAdmin();
        this.hasDeviceAdmin = false;
        await sleep(400);
      }
      await ScreenManagementModule.requestDeviceAdmin();
      console.log("ScreenService: Device Admin prompt forced");
      return true;
    } catch (error) {
      console.error("ScreenService: Error forcing Device Admin prompt", error);
      return false;
    }
  }

  /**
   * Fuerza la apertura del panel WRITE_SETTINGS para que el usuario lo valide
   */
  async forceWriteSettingsPrompt() {
    try {
      await ScreenManagementModule.openWriteSettingsPanel();
      this.hasWriteSettings = false;
      console.log("ScreenService: Write Settings panel opened (forced)");
      return true;
    } catch (error) {
      console.error("ScreenService: Error forcing Write Settings prompt", error);
      return false;
    }
  }

  /**
   * Verifica permisos actuales
   */
  async checkPermissions() {
    try {
      this.hasDeviceAdmin = await ScreenManagementModule.isDeviceAdmin();
      this.hasWriteSettings = await ScreenManagementModule.hasWriteSettingsPermission();

      return {
        deviceAdmin: this.hasDeviceAdmin,
        writeSettings: this.hasWriteSettings,
      };
    } catch (error) {
      console.error("ScreenService: Error checking permissions", error);
      return null;
    }
  }

  /**
   * Remueve permiso de Device Admin
   */
  async removeDeviceAdminPermission() {
    try {
      await ScreenManagementModule.removeDeviceAdmin();
      this.hasDeviceAdmin = false;
      return true;
    } catch (error) {
      console.error("ScreenService: Error removing Device Admin", error);
      return false;
    }
  }

  // ==================== PANTALLA ON/OFF ====================

  /**
   * Suspende la pantalla usando el mejor método disponible.
   * Prioriza Device Admin para apagado inmediato.
   * Fallback: Brillo mínimo + Timeout corto + Permitir sleep.
   */
  async suspend() {
    try {
      this.lastSuspensionRequest = Date.now();
      this.manuallySuspended = true;
      const perms = await this.checkPermissions();

      if (perms.deviceAdmin) {
        console.log("ScreenService: Suspending via Device Admin (LockNow)");
        return await this.turnOffScreen();
      }

      if (perms.writeSettings) {
        console.log("ScreenService: Suspending via Fallback (Dim + Timeout)");
        // 1. Asegurar que permitimos el sleep (liberar WakeLocks)
        await this.allowSleep();
        await this.clearKeepScreenOn();

        // 2. Brillo al mínimo
        await this.setBrightnessPercentage(1);

        // 3. Timeout muy corto para forzar el apagado
        // Nota: El valor mínimo real suele ser 10-15s en Android, pero enviamos 1s.
        await this.setScreenTimeout(1000);

        return true;
      }

      console.warn("ScreenService: Cannot suspend - missing permissions");
      return false;
    } catch (error) {
      console.error("ScreenService: Error during suspend", error);
      return false;
    }
  }

  /**
   * Apaga/bloquea la pantalla (usa el método lockScreen del módulo nativo)
   */
  async turnOffScreen() {
    try {
      const result = await ScreenManagementModule.lockScreen();
      console.log("ScreenService: lockScreen result:", result);
      return true;
    } catch (error) {
      console.error("ScreenService: Error in turnOffScreen", error);
      return false;
    }
  }

  /**
   * Establece el modo inmersivo (ocultar barras de navegación y estado)
   * @param {boolean} enabled - true para ocultar, false para mostrar
   */
  async setImmersiveMode(enabled = true) {
    try {
      if (Platform.OS === "android") {
        if (typeof ScreenManagementModule.setImmersiveMode !== "function") {
          console.warn("ScreenService: setImmersiveMode not available in current native build. REBUILD REQUIRED.");
          return false;
        }
        await ScreenManagementModule.setImmersiveMode(enabled);
        return true;
      }
      return false;
    } catch (error) {
      console.error("ScreenService: Error setting immersive mode", error);
      return false;
    }
  }

  /**
   * Verifica si la pantalla está encendida
   */
  async isScreenOn() {
    try {
      return await ScreenManagementModule.isScreenOn();
    } catch (error) {
      console.error("ScreenService: Error checking screen state", error);
      return null;
    }
  }

  /**
   * Atenúa la pantalla a un nivel específico (solo en la app actual)
   * @param {number} brightness - Brillo de 0.0 (oscuro) a 1.0 (brillante)
   */
  async dimScreen(brightness = 0.0) {
    try {
      await ScreenManagementModule.dimScreen(brightness);
      return true;
    } catch (error) {
      console.error("ScreenService: Error dimming screen", error);
      return false;
    }
  }

  /**
   * Restaura el brillo de la ventana al nivel del sistema
   */
  async restoreWindowBrightness() {
    try {
      await ScreenManagementModule.restoreBrightness();
      return true;
    } catch (error) {
      console.error("ScreenService: Error restoring window brightness", error);
      return false;
    }
  }

  // ==================== BRILLO DEL SISTEMA ====================

  /**
   * Obtiene el brillo actual del sistema (0-255)
   */
  async getSystemBrightness() {
    try {
      return await ScreenManagementModule.getBrightness();
    } catch (error) {
      console.error("ScreenService: Error getting system brightness", error);
      return null;
    }
  }

  /**
   * Establece el brillo del sistema
   * @param {number} value - Valor de 0 a 255
   */
  async setSystemBrightness(value) {
    try {
      await ScreenManagementModule.setBrightness(value);
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting system brightness", error);
      return false;
    }
  }

  /**
   * Obtiene el brillo máximo (siempre 255)
   */
  async getMaxBrightness() {
    return 255;
  }

  /**
   * Obtiene el porcentaje de brillo actual (0-100)
   */
  async getBrightnessPercentage() {
    try {
      const current = await this.getSystemBrightness();
      const max = 255;
      return Math.round((current / max) * 100);
    } catch (error) {
      console.error("ScreenService: Error getting brightness percentage", error);
      return null;
    }
  }

  /**
   * Establece el brillo usando porcentaje (0-100)
   * @param {number} percentage - Porcentaje de 0 a 100
   */
  async setBrightnessPercentage(percentage) {
    try {
      const value = Math.round((percentage / 100) * 255);
      await this.setSystemBrightness(value);
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting brightness percentage", error);
      return false;
    }
  }

  /**
   * Verifica si está en modo automático
   */
  async isAutoBrightnessEnabled() {
    try {
      return await ScreenManagementModule.isAutoBrightness();
    } catch (error) {
      console.error("ScreenService: Error checking brightness mode", error);
      return null;
    }
  }

  /**
   * Cambia entre modo manual y automático
   * @param {boolean} automatic - true para automático, false para manual
   */
  async setAutoBrightness(automatic) {
    try {
      await ScreenManagementModule.setAutoBrightness(automatic);
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting brightness mode", error);
      return false;
    }
  }

  // Alias para compatibilidad con código antiguo
  async setBrightness(value) {
    return await this.setSystemBrightness(value);
  }

  // ==================== KEEP AWAKE (MANTENER PANTALLA ENCENDIDA) ====================

  /**
   * Mantiene la pantalla encendida usando WakeLock
   * @param {string} type - Tipo: "partial", "dim", "bright", "full" (default: "bright")
   */
  async keepAwake(type = "bright") {
    try {
      await ScreenManagementModule.acquireWakeLock(type);
      return true;
    } catch (error) {
      console.error("ScreenService: Error keeping awake", error);
      return false;
    }
  }

  /**
   * Mantiene la pantalla encendida por un tiempo específico
   * @param {number} seconds - Segundos que la pantalla permanecerá encendida
   * @param {string} type - Tipo de WakeLock
   */
  async keepAwakeFor(seconds, type = "bright") {
    try {
      const milliseconds = seconds * 1000;
      await ScreenManagementModule.acquireWakeLockWithTimeout(type, milliseconds);
      return true;
    } catch (error) {
      console.error("ScreenService: Error keeping awake with timeout", error);
      return false;
    }
  }

  /**
   * Libera el WakeLock (permite que la pantalla se apague normalmente)
   */
  async allowSleep() {
    try {
      await ScreenManagementModule.releaseWakeLock();
      await ScreenManagementModule.releaseWifiLock();
      return true;
    } catch (error) {
      console.error("ScreenService: Error releasing locks", error);
      return false;
    }
  }

  /**
   * Mantiene pantalla encendida usando FLAG_KEEP_SCREEN_ON (método alternativo)
   * No requiere permisos especiales, pero solo funciona en la actividad actual
   */
  async keepScreenOnSimple() {
    try {
      await ScreenManagementModule.keepScreenOn();
      return true;
    } catch (error) {
      console.error("ScreenService: Error keeping screen on (simple)", error);
      return false;
    }
  }

  /**
   * Remueve FLAG_KEEP_SCREEN_ON
   */
  async clearKeepScreenOn() {
    try {
      await ScreenManagementModule.allowScreenOff();
      return true;
    } catch (error) {
      console.error("ScreenService: Error clearing keep screen on", error);
      return false;
    }
  }

  /**
   * Verifica si el WakeLock está activo
   */
  async isWakeLockHeld() {
    try {
      return await ScreenManagementModule.isWakeLockHeld();
    } catch (error) {
      console.error("ScreenService: Error checking wakelock", error);
      return false;
    }
  }

  /**
   * Verifica si el dispositivo está interactivo (pantalla encendida y desbloqueada)
   */
  async isDeviceInteractive() {
    try {
      return await ScreenManagementModule.isScreenOn();
    } catch (error) {
      console.error("ScreenService: Error checking device interactive", error);
      return null;
    }
  }

  /**
   * Mantiene el WiFi activo usando WifiLock
   */
  async keepWifiActive() {
    try {
      await ScreenManagementModule.acquireWifiLock();
      return true;
    } catch (error) {
      console.error("ScreenService: Error keeping WiFi active", error);
      return false;
    }
  }

  /**
   * Libera el WifiLock
   */
  async allowWifiSleep() {
    try {
      await ScreenManagementModule.releaseWifiLock();
      // Restaurar política original si fuese necesario (opcional)
      return true;
    } catch (error) {
      console.error("ScreenService: Error releasing WiFi lock", error);
      return false;
    }
  }

  /**
   * Configura el WiFi para que NUNCA se duerma (WIFI_SLEEP_POLICY_NEVER = 2)
   */
  async setWifiNeverSleep() {
    try {
      // 2 = WIFI_SLEEP_POLICY_NEVER
      await ScreenManagementModule.setWifiSleepPolicy(2);
      console.log("ScreenService: WiFi Sleep Policy set to NEVER");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting WiFi Sleep Policy", error);
      return false;
    }
  }

  /**
   * Desactiva la suspensión automática configurando un timeout de 24 horas
   */
  async disableAutoSleep() {
    try {
      // 24 horas en milisegundos = 24 * 60 * 60 * 1000 = 86,400,000
      // Nota: Android suele limitar esto a 30 min o lo máximo permitido por el fabricante, 
      // pero enviar este valor suele forzar el máximo posible o desactivar el timeout.
      const infinity = 24 * 60 * 60 * 1000;
      await ScreenManagementModule.setScreenTimeout(infinity);
      console.log("ScreenService: Auto sleep disabled (Timeout set to 24h)");
      return true;
    } catch (error) {
      console.error("ScreenService: Error disabling auto sleep", error);
      return false;
    }
  }

  /**
   * Libera todos los recursos de keep awake (WakeLock, WifiLock y flags)
   */
  async releaseAllAwake() {
    try {
      await ScreenManagementModule.releaseAll();
      return true;
    } catch (error) {
      console.error("ScreenService: Error releasing all awake", error);
      return false;
    }
  }

  /**
   * Obtiene el estado actual del keep awake
   */
  async getKeepAwakeStatus() {
    try {
      return await ScreenManagementModule.getStatus();
    } catch (error) {
      console.error("ScreenService: Error getting keep awake status", error);
      return null;
    }
  }

  // ==================== TIMEOUT ====================

  /**
   * Obtiene el timeout actual de la pantalla (en milisegundos)
   */
  async getScreenTimeout() {
    try {
      return await ScreenManagementModule.getScreenTimeout();
    } catch (error) {
      console.error("ScreenService: Error getting screen timeout", error);
      return null;
    }
  }

  /**
   * Establece el timeout de la pantalla
   * @param {number} milliseconds - Tiempo en milisegundos (mínimo 1000)
   */
  async setScreenTimeout(milliseconds) {
    try {
      await ScreenManagementModule.setScreenTimeout(milliseconds);
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting screen timeout", error);
      return false;
    }
  }

  // ==================== ESTADO DEL DISPOSITIVO ====================

  /**
   * Verifica si el dispositivo está en modo ahorro de energía
   */
  async isPowerSaveMode() {
    try {
      return await ScreenManagementModule.isPowerSaveMode();
    } catch (error) {
      console.error("ScreenService: Error checking power save mode", error);
      return false;
    }
  }

  // ==================== PERFILES PREDEFINIDOS ====================

  /**
   * Perfil para modo cine/video
   * - Pantalla brillante
   * - Timeout largo
   * - Mantiene pantalla encendida
   */
  async setVideoMode() {
    try {
      await this.setBrightness(Math.floor(255 * 0.8)); // 80% brillo
      await this.setScreenTimeout(30 * 60 * 1000); // 30 minutos
      await this.keepAwake("bright"); // Mantener pantalla encendida

      console.log("ScreenService: Video mode activated");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting video mode", error);
      return false;
    }
  }

  /**
   * Perfil para modo lectura
   * - Brillo medio-bajo
   * - Timeout medio
   * - Pantalla puede apagarse
   */
  async setReadingMode() {
    try {
      await this.setBrightness(Math.floor(255 * 0.4)); // 40% brillo
      await this.setScreenTimeout(5 * 60 * 1000); // 5 minutos
      await this.allowSleep(); // Permitir que se apague

      console.log("ScreenService: Reading mode activated");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting reading mode", error);
      return false;
    }
  }

  /**
   * Perfil para modo nocturno
   * - Brillo mínimo
   * - Timeout corto
   */
  async setNightMode() {
    try {
      await this.setBrightness(Math.floor(255 * 0.1)); // 10% brillo
      await this.setScreenTimeout(30 * 1000); // 30 segundos

      console.log("ScreenService: Night mode activated");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting night mode", error);
      return false;
    }
  }

  /**
   * Perfil para presentaciones
   * - Brillo máximo
   * - Timeout sugerido (2 min)
   * - Mantiene CPU y WiFi encendidos (WakeLock + WifiLock) para Android 4.1
   */
  async setPresentationMode() {
    try {
      // 1. Verificación de tiempo: Ignorar si se suspendió recientemente
      if (Date.now() - this.lastSuspensionRequest < 3000) {
        console.log("ScreenService: setPresentationMode ignored due to recent suspension request");
        return false;
      }

      // 2. Verificación de estado: NO despertar si la pantalla ya está apagada
      const isScreenOn = await this.isScreenOn();
      if (!isScreenOn) {
        console.log("ScreenService: setPresentationMode ignored because screen is OFF");
        return false;
      }

      this.resetManualSuspension();
      await this.setBrightness(255);
      await this.setScreenTimeout(2 * 60 * 1000); // 2 min

      // CRÍTICO: Bloquear CPU y WiFi para evitar desconexiones en Android 4.1
      await ScreenManagementModule.acquireWakeLock("partial");
      await ScreenManagementModule.acquireWifiLock();

      console.log("ScreenService: Presentation mode activated (CPU + WiFi Locked)");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting presentation mode", error);
      return false;
    }
  }

  /**
   * Perfil para modo ahorro de energía
   * - Brillo bajo
   * - Timeout corto
   * - Sin WakeLock
   */
  async setPowerSaveMode() {
    try {
      await this.setBrightness(Math.floor(255 * 0.2)); // 20% brillo
      await this.setScreenTimeout(15 * 1000); // 15 segundos
      await this.allowSleep(); // Permitir apagado

      console.log("ScreenService: Power save mode activated");
      return true;
    } catch (error) {
      console.error("ScreenService: Error setting power save mode", error);
      return false;
    }
  }

  // ==================== RESTAURACIÓN ====================

  /**
   * Restaura toda la configuración original del dispositivo
   */
  async restoreOriginalSettings() {
    try {
      if (this.originalBrightness !== null) {
        await this.setSystemBrightness(this.originalBrightness);
      }

      if (this.originalTimeout !== null) {
        await this.setScreenTimeout(this.originalTimeout);
      }

      if (this.originalBrightnessMode !== null) {
        await this.setAutoBrightness(this.originalBrightnessMode);
      }

      // Liberar WakeLock si existe
      await this.releaseAllAwake();

      console.log("ScreenService: Original settings restored");
      return true;
    } catch (error) {
      console.error("ScreenService: Error restoring original settings", error);
      return false;
    }
  }

  /**
   * Obtiene un resumen completo de la configuración actual
   */
  async getCurrentSettings() {
    try {
      const brightness = await this.getSystemBrightness();
      const maxBrightness = 255;
      const timeout = await this.getScreenTimeout();
      const isScreenOn = await this.isScreenOn();
      const autoBrightness = await this.isAutoBrightnessEnabled();
      const wakeLockHeld = await this.isWakeLockHeld();
      const deviceInteractive = await this.isDeviceInteractive();
      const powerSaveMode = await this.isPowerSaveMode();

      return {
        brightness: {
          current: brightness,
          max: maxBrightness,
          percentage: Math.round((brightness / maxBrightness) * 100),
        },
        timeout: {
          milliseconds: timeout,
          seconds: Math.round(timeout / 1000),
          minutes: Math.round(timeout / 60000),
        },
        screen: {
          isOn: isScreenOn,
          autoBrightness: autoBrightness,
          deviceInteractive: deviceInteractive,
          powerSaveMode: powerSaveMode,
        },
        keepAwake: {
          wakeLockHeld: wakeLockHeld,
        },
        permissions: {
          deviceAdmin: this.hasDeviceAdmin,
          writeSettings: this.hasWriteSettings,
        },
      };
    } catch (error) {
      console.error("ScreenService: Error getting current settings", error);
      return null;
    }
  }

  /**
   * Obtiene un reporte legible de la configuración actual
   */
  async getSettingsReport() {
    try {
      const settings = await this.getCurrentSettings();
      if (!settings) return null;

      return `
📱 CONFIGURACIÓN DE PANTALLA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔆 Brillo: ${settings.brightness.current}/255 (${settings.brightness.percentage}%)
   Auto: ${settings.screen.autoBrightness ? "Activado" : "Desactivado"}

⏱️  Timeout: ${settings.timeout.seconds}s (${settings.timeout.minutes} min)

📺 Pantalla: ${settings.screen.isOn ? "Encendida" : "Apagada"}
   Interactiva: ${settings.screen.deviceInteractive ? "Sí" : "No"}
   Ahorro Energía: ${settings.screen.powerSaveMode ? "Activo" : "Inactivo"}

🔓 WakeLock: ${settings.keepAwake.wakeLockHeld ? "Activo" : "Inactivo"}

🔑 Permisos:
   Device Admin: ${settings.permissions.deviceAdmin ? "✅" : "❌"}
   Write Settings: ${settings.permissions.writeSettings ? "✅" : "❌"}
      `.trim();
    } catch (error) {
      console.error("ScreenService: Error getting settings report", error);
      return null;
    }
  }

  /**
   * Resetea todo a valores seguros por defecto
   */
  async resetToDefaults() {
    try {
      // Brillo medio
      await this.setBrightnessPercentage(50);

      // Modo manual
      await this.setAutoBrightness(false);

      // Timeout de 1 minuto
      await this.setScreenTimeout(60 * 1000);

      // Liberar WakeLock
      await this.releaseAllAwake();

      // Restaurar brillo de ventana
      await this.restoreWindowBrightness();

      console.log("ScreenService: Reset to defaults completed");
      return true;
    } catch (error) {
      console.error("ScreenService: Error resetting to defaults", error);
      return false;
    }
  }

  /**
   * Obtiene el estado completo del módulo (para debugging)
   */
  async getModuleStatus() {
    try {
      return await ScreenManagementModule.getStatus();
    } catch (error) {
      console.error("ScreenService: Error getting module status", error);
      return null;
    }
  }
}

// Exportar instancia única (Singleton)
const screenService = new ScreenService();

export default screenService;

// También exportar la clase por si se necesita crear múltiples instancias
export { ScreenService };