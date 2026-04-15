import SERVER from './server';

export const SERVER_TYPES = {
    CUSTOM: 'custom',
    LTIME: 'ltime',
};

export const SERVER_CONFIGS = {
    [SERVER_TYPES.CUSTOM]: {
        id: SERVER_TYPES.CUSTOM,
        name: 'Servidor VeoTrans',
        host: SERVER.HOST,
        port: parseInt(SERVER.PORT, 10),
        useHttps: false,

        // Características
        features: {
            webSocket: true,
            ota: true,
            customEndpoints: true,
        },

        // Mapeo de endpoints
        endpoints: {
            version: '/api/apk/check-update',
            themes: '/api/themes',
            movieCategories: '/api/movies/categories',
            movieList: '/api/movies/:category',
            movieInfo: '/api/movies/:id',
            musicCategories: '/api/music/categories',
            musicList: '/api/music/:category',
            adsRandom: '/api/ads/random',
            deviceError: '/api/devices/errors',
            health: '/api/health',
            usbDevices: '/api/usb/devices',
            usbBrowse: '/api/usb/browse',
            usbImport: '/api/usb/copy',
            checkSeat: '/api/seats/:id',
        },
    },

    [SERVER_TYPES.LTIME]: {
        id: SERVER_TYPES.LTIME,
        name: 'Servidor LTIME',
        host: '192.168.180.1',
        port: 80,
        useHttps: false,

        // Características
        features: {
            webSocket: true,
            ota: false,
            customEndpoints: false,
        },

        // Mapeo de endpoints
        endpoints: {
            movieList: '/api/video/getVideoList',
            musicCategories: '/api/music/list',
            musicList: '/api/audio/getAudioList',
            // LTIME solo tiene adsList, no adsRandom
            adsList: '/api/Advertising/getAdlist',
            adRecord: '/api/Advertising/insert_click_record_file',
        },

        // Métodos HTTP por endpoint
        methods: {
            movieList: 'POST',
            movieInfo: 'POST',
            musicList: 'POST',
            adsList: 'POST',
            adRecord: 'POST',
            themes: 'GET',
        },
    },
};

// Configuración por defecto
export const DEFAULT_SERVER = SERVER_TYPES.CUSTOM;

// Claves de AsyncStorage
export const STORAGE_KEYS = {
    ACTIVE_SERVER: '@server_config_active',
    CUSTOM_HOST: '@server_custom_host',
    CUSTOM_PORT: '@server_custom_port',
};

export default SERVER_CONFIGS;
