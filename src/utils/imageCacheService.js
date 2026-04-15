import api from './api';

/**
 * Servicio para obtener imágenes de temas
 * Simplificado para Android 4.4: Se han eliminado las funciones de caché local
 * ya que el usuario las considera innecesarias.
 */
class ImageCacheService {
    /**
     * Obtiene una imagen del servidor o usa el fallback
     * @param {string} dir - Directorio de la imagen ('background', 'banner', 'videos')
     * @param {any} fallback - Imagen de fallback (require)
     * @param {number} index - Índice de la imagen a seleccionar (default: 0)
     * @returns {Promise<{uri: string} | any>} - Objeto con URI o imagen de fallback
     */
    async getImage(dir, fallback, index = 0) {
        try {
            // Importar configService y SERVER_TYPES
            const configService = require('../service/ConfigService').default;
            const { SERVER_TYPES } = require('../constants/serverConfig');
            const activeServerId = configService.getActiveServerType();

            let imageUrl;

            if (activeServerId === SERVER_TYPES.LTIME) {
                // LTIME: usar rutas fijas
                const baseUrl = configService.getBaseUrl();
                if (dir === 'background') {
                    imageUrl = `${baseUrl}/uploads/data/video_img/bg${index + 1}.jpg`;
                } else if (dir === 'banner') {
                    imageUrl = `${baseUrl}/uploads/data/video_img/banner${index + 1}.jpg`;
                } else {
                    return fallback;
                }
                return { uri: imageUrl };
            } else {
                // VEO: usar endpoint de temas
                const timestamp = Date.now();
                const json = await api.get('themes', { dir, _t: timestamp });

                const items = Array.isArray(json)
                    ? json
                    : Array.isArray(json?.items)
                        ? json.items
                        : [];

                if (items.length === 0) {
                    return fallback;
                }

                // Seleccionar la imagen según el índice
                const pick = items[index] || items[0];

                if (!pick || !pick.url) {
                    return fallback;
                }

                const cleanUrl = pick.url.startsWith('/') ? pick.url.substring(1) : pick.url;
                imageUrl = `${api.getBaseUrl()}/api/${cleanUrl}`;

                // Devolver con timestamp para forzar refresco si cambió
                return { uri: `${imageUrl}?_t=${timestamp}` };
            }
        } catch (error) {
            console.warn(`[ImageCacheService] Error al obtener imagen de ${dir}:`, error);
            return fallback;
        }
    }

    /**
     * Obtiene ambas imágenes base del tema en paralelo
     */
    async getThemeImages(bgIndex = 0, bannerIndex = 0) {
        const [bg, banner] = await Promise.all([
            this.getImage('background', require('../assets/images/bg.png'), bgIndex),
            this.getImage('banner', require('../assets/images/banner.png'), bannerIndex),
        ]);

        return { bg, banner };
    }

    /**
     * Stub para compatibilidad - Ya no hace nada
     */
    async clearCache() {
        return Promise.resolve();
    }
}

export default new ImageCacheService();
