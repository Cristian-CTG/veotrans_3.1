import { NativeModules } from 'react-native';
import DeviceInfo from 'react-native-device-info';
import api from '../utils/api';
import { APP_VERSION, VERSION_CODE } from '../constants/version';
import configService from './ConfigService';
import { useAppStore } from '../store/appStore';

const { InstallApkModule } = NativeModules;

/**
 * Servicio de actualización OTA (Over-The-Air)
 * Compatible con Android 4.4+
 */
class UpdateService {
    constructor() {
        this.downloadId = null;
        this.progressCallback = null;
        this.progressInterval = null;
        this.downloadFilePath = null;
    }

    /**
     * Verifica si hay actualización disponible
     * @returns {Promise<{available: boolean, update?: object}>}
     */
    async checkForUpdates() {
        try {
            // Guard: No intentar si no está configurado
            const isConfigured = useAppStore.getState().isConfigured;
            if (!isConfigured) {
                return { available: false, reason: 'NOT_CONFIGURED' };
            }

            // Verificar si el servidor actual soporta OTA
            if (!configService.supportsFeature('ota')) {
                console.log('UpdateService: Current server does not support OTA updates');
                return {
                    available: false,
                    reason: 'SERVER_NOT_SUPPORTED',
                    serverName: configService.getCurrentConfig().name,
                };
            }

            const config = configService.getCurrentConfig();
            if (!config.host || config.host === 'localhost' || config.host === '127.0.0.1') {
                return { available: false, reason: 'INVALID_HOST' };
            }

            const systemVersion = DeviceInfo.getSystemVersion();
            // Usar la clave 'version' definida en serverConfig.js
            const response = await api.get('version', {
                currentVersion: APP_VERSION,
                androidVersion: systemVersion
            });

            if (!response || !response.updateAvailable || !response.apkInfo) {
                console.log('UpdateService: App is up to date or no info');
                return { available: false };
            }

            const { latestVersion, apkInfo } = response;
            const { downloadUrl, versionCode, version } = apkInfo;

            // Asegurar que la URL sea absoluta
            let absoluteUrl = downloadUrl;
            if (downloadUrl.startsWith('/')) {
                absoluteUrl = `${api.BASE_URL}${downloadUrl}`;
            }

            console.log(`UpdateService: Update available - ${version} (current: ${APP_VERSION})`);
            return {
                available: true,
                update: {
                    version: version,
                    versionCode: versionCode,
                    downloadUrl: absoluteUrl,
                    releaseNotes: 'Nueva versión disponible',
                    mandatory: false,
                    currentVersion: APP_VERSION,
                },
            };
        } catch (error) {
            console.error('UpdateService: Error checking for updates', error);
            return { available: false, error: error.message };
        }
    }

    /**
     * Verifica si la app puede instalar APKs
     */
    async canInstall() {
        try {
            return await InstallApkModule.canInstallApks();
        } catch (error) {
            console.error('UpdateService: Error checking install permission', error);
            return false;
        }
    }

    /**
     * Solicita permiso para instalar APKs (Android 8+)
     */
    async requestInstallPermission() {
        try {
            await InstallApkModule.requestInstallPermission();
            return true;
        } catch (error) {
            console.error('UpdateService: Error requesting install permission', error);
            return false;
        }
    }

    /**
     * Descarga el APK de actualización
     * @param {string} url - URL del APK
     * @param {function} onProgress - Callback de progreso (progress: number 0-100)
     */
    async downloadUpdate(url, version, onProgress) {
        try {
            // Nombre consistente basado en la versión
            const fileName = `VeoTrans_v${version}.apk`;

            const result = await InstallApkModule.downloadApk(url, fileName);
            this.downloadId = result.downloadId;
            this.downloadFilePath = result.filePath;

            console.log(`UpdateService: Download started - ID: ${this.downloadId}, Path: ${this.downloadFilePath}`);

            // Monitorear progreso
            if (onProgress && this.downloadId) {
                this.progressCallback = onProgress;
                this.startProgressMonitoring();
            }

            return { success: true, downloadId: this.downloadId, filePath: this.downloadFilePath };
        } catch (error) {
            console.error('UpdateService: Error downloading update', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Inicia el monitoreo de progreso de descarga
     */
    startProgressMonitoring() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
        }

        this.progressInterval = setInterval(async () => {
            try {
                if (!this.downloadId) return;

                const progress = await InstallApkModule.getDownloadProgress(this.downloadId);

                if (this.progressCallback) {
                    this.progressCallback(progress.progress, progress);
                }

                // Estados de DownloadManager:
                // 1 = PENDING, 2 = RUNNING, 4 = PAUSED, 8 = SUCCESSFUL, 16 = FAILED
                if (progress.status === 8) { // SUCCESSFUL
                    console.log('UpdateService: Download completed');
                    this.stopProgressMonitoring();

                    // Determine final path: prefer localUri from progress if available, else initial path
                    let finalPath = this.downloadFilePath;
                    if (progress.localUri) {
                        // Strip 'file://' prefix if present
                        finalPath = progress.localUri.replace('file://', '');
                    }

                    if (this.progressCallback) {
                        this.progressCallback(100, {
                            ...progress,
                            completed: true,
                            filePath: finalPath
                        });
                    }
                } else if (progress.status === 16) { // FAILED
                    console.error('UpdateService: Download failed');
                    this.stopProgressMonitoring();
                    if (this.progressCallback) {
                        this.progressCallback(0, { ...progress, failed: true });
                    }
                }
            } catch (error) {
                console.error('UpdateService: Error monitoring progress', error);
            }
        }, 500); // Actualizar cada 500ms
    }

    /**
     * Detiene el monitoreo de progreso
     */
    stopProgressMonitoring() {
        if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
        }
    }

    /**
     * Instala el APK descargado
     * @param {string} filePath - Ruta del APK
     */
    async installUpdate(filePath) {
        try {
            // Verificar permisos primero
            const canInstall = await this.canInstall();
            if (!canInstall) {
                await this.requestInstallPermission();
                return { success: false, needsPermission: true };
            }

            await InstallApkModule.install(filePath);
            console.log('UpdateService: Installation started');
            return { success: true };
        } catch (error) {
            console.error('UpdateService: Error installing update', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Proceso completo: descargar e instalar
     */
    async downloadAndInstall(downloadUrl, version, onProgress) {
        try {
            // 1. Descargar
            const downloadResult = await this.downloadUpdate(downloadUrl, version, onProgress);

            if (!downloadResult.success) {
                return downloadResult;
            }

            // Esperar a que complete (será notificado via callback)
            // El usuario debe confirmar instalación después

            return { success: true, downloadId: this.downloadId };
        } catch (error) {
            console.error('UpdateService: Error in download and install flow', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Limpia recursos
     */
    cleanup() {
        this.stopProgressMonitoring();
        this.downloadId = null;
        this.downloadFilePath = null;
        this.progressCallback = null;
    }
}

// Exportar instancia singleton
const updateService = new UpdateService();
export default updateService;
