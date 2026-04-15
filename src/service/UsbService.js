import api from '../utils/api';

class UsbService {
    /**
     * Obtiene lista de dispositivos USB conectados al servidor
     */
    async getDevices() {
        try {
            const response = await api.get('usbDevices');
            return response.data || [];
        } catch (error) {
            console.error('UsbService: Error getting devices', error);
            return [];
        }
    }

    /**
     * Explora un directorio del USB
     * @param {string} mountPoint 
     * @param {string} path 
     */
    async browse(mountPoint, path = '/') {
        try {
            const response = await api.get('usbBrowse', {
                params: { mountPoint, path }
            });
            return response.data;
        } catch (error) {
            console.error('UsbService: Error browsing usb', error);
            throw error;
        }
    }

    /**
     * Busca archivos APK en la raíz del USB y subcarpetas (profundidad 1)
     */
    async findApksInDevice(device) {
        if (!device.mountPoint) return [];

        const maxDepth = 2;
        const apks = [];

        const scanDir = async (path, depth) => {
            if (depth > maxDepth) return;

            try {
                const content = await this.browse(device.mountPoint, path);
                if (!content || !content.files) return;

                for (const file of content.files) {
                    if (file.isDirectory) {
                        await scanDir(file.path.replace(device.mountPoint, '') || '/', depth + 1);
                    } else if (file.name.toLowerCase().endsWith('.apk')) {
                        apks.push({
                            ...file,
                            mountPoint: device.mountPoint
                        });
                    }
                }
            } catch (err) {
                // Ignorar errores de acceso
            }
        };

        await scanDir('/', 1);
        return apks;
    }

    /**
     * Importa un archivo APK desde el USB al sistema
     * @param {string} sourcePath Ruta completa en el USB
     */
    async importApk(sourcePath) {
        try {
            const response = await api.post('usbImport', {
                sourcePath,
                fileType: 'apk'
            });
            return response.data;
        } catch (error) {
            console.error('UsbService: Error importing APK', error);
            throw error;
        }
    }
}

export default new UsbService();
