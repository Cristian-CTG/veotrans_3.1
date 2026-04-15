import SafeStorage from '../utils/SafeStorage';
import {
    SERVER_CONFIGS,
    SERVER_TYPES,
    DEFAULT_SERVER,
    STORAGE_KEYS,
} from '../constants/serverConfig';
import SERVER from '../constants/server';

/**
 * Servicio de configuración de servidores
 * Gestiona la configuración activa y permite cambiar dinámicamente entre servidores
 */
class ConfigService {
    constructor() {
        this.activeConfig = null;
        this.initialized = false;
        this.listeners = [];
    }

    /**
     * Inicializa el servicio cargando la configuración guardada
     */
    async initialize() {
        try {
            // Cargar configuración persistida
            const results = await Promise.all([
                SafeStorage.getItem(STORAGE_KEYS.ACTIVE_SERVER),
                SafeStorage.getItem(STORAGE_KEYS.CUSTOM_HOST),
                SafeStorage.getItem(STORAGE_KEYS.CUSTOM_PORT),
            ]);

            // FIX: desestructuración de array con variables separadas,
            // más compatible que destructuring directo en Android 4.4 / Babel antiguo.
            var savedServerId = results[0];
            var savedHost = results[1];
            var savedPort = results[2];

            var serverId = savedServerId || DEFAULT_SERVER;
            this.activeConfig = Object.assign({}, SERVER_CONFIGS[serverId]);

            // Si es servidor custom, aplicar IP y Puerto guardados
            if (serverId === SERVER_TYPES.CUSTOM) {
                this.activeConfig.host = savedHost || SERVER.HOST;
                this.activeConfig.port = parseInt(savedPort || SERVER.PORT, 10);
            }

            this.initialized = true;
            console.log('ConfigService: Initialized (Persistent mode) with server:', this.activeConfig.name);
            return this.activeConfig;
        } catch (error) {
            console.error('ConfigService: Error initializing', error);
            this.activeConfig = Object.assign({}, SERVER_CONFIGS[DEFAULT_SERVER]);
            this.activeConfig.host = SERVER.HOST;
            this.activeConfig.port = parseInt(SERVER.PORT, 10);
            this.initialized = true;
            return this.activeConfig;
        }
    }

    /**
     * Obtiene la configuración actual
     */
    getCurrentConfig() {
        if (!this.initialized) {
            console.warn('ConfigService: Not initialized, using default config');
            return Object.assign({}, SERVER_CONFIGS[DEFAULT_SERVER]);
        }
        return this.activeConfig;
    }

    /**
     * Obtiene el tipo de servidor activo
     */
    getActiveServerType() {
        // FIX: reemplazado ?. (optional chaining) por acceso condicional explícito.
        // Optional chaining no está disponible en JSC de Android 4.4 sin Babel correcto.
        return (this.activeConfig && this.activeConfig.id) ? this.activeConfig.id : DEFAULT_SERVER;
    }

    /**
     * Verifica si el servidor actual soporta una característica
     */
    supportsFeature(feature) {
        // FIX: reemplazado encadenamiento opcional por verificación explícita.
        if (!this.activeConfig || !this.activeConfig.features) { return false; }
        return this.activeConfig.features[feature] || false;
    }

    /**
     * Valida que el servidor esté accesible.
     * FIX: AbortController (global.AbortController) no existe en Android 4.4 / JSC antiguo.
     * Se reemplaza con Promise.race() para implementar el timeout de forma compatible.
     */
    async validateServerConnection(serverId) {
        var config = SERVER_CONFIGS[serverId];
        if (!config) { return false; }

        var protocol = config.useHttps ? 'https' : 'http';
        var baseUrl = protocol + '://' + config.host + ':' + config.port;

        var endpoint = serverId === SERVER_TYPES.LTIME
            ? '/api/Advertising/getAdlist'
            : '/api/health';

        var TIMEOUT_MS = 10000;

        var timeoutPromise = new Promise(function(_, reject) {
            setTimeout(function() {
                reject(new Error('timeout'));
            }, TIMEOUT_MS);
        });

        try {
            var response = await Promise.race([
                fetch(baseUrl + endpoint, { method: 'GET' }),
                timeoutPromise,
            ]);
            return response.ok;
        } catch (error) {
            console.log('ConfigService: Server ' + config.name + ' not reachable:', error.message);
            return false;
        }
    }

    /**
     * Cambia el servidor activo con validación
     */
    async setActiveServer(serverId, options) {
        var opts = options || { validate: true };

        try {
            if (!SERVER_CONFIGS[serverId]) {
                throw new Error('Invalid server ID: ' + serverId);
            }

            if (opts.validate) {
                var isReachable = await this.validateServerConnection(serverId);
                if (!isReachable) {
                    throw new Error('Servidor no accesible');
                }
            }

            await SafeStorage.setItem(STORAGE_KEYS.ACTIVE_SERVER, serverId);

            var previousConfig = Object.assign({}, this.activeConfig);
            var previousServerId = previousConfig.id;

            this.activeConfig = Object.assign({}, SERVER_CONFIGS[serverId]);

            if (serverId === SERVER_TYPES.CUSTOM) {
                var customResults = await Promise.all([
                    SafeStorage.getItem(STORAGE_KEYS.CUSTOM_HOST),
                    SafeStorage.getItem(STORAGE_KEYS.CUSTOM_PORT),
                ]);
                var savedHost = customResults[0];
                var savedPort = customResults[1];

                this.activeConfig.host = savedHost || SERVER.HOST;
                this.activeConfig.port = savedPort ? parseInt(savedPort, 10) : parseInt(SERVER.PORT, 10);
            }

            console.log('ConfigService: Server changed to:', this.activeConfig.name);
            this.notifyListeners();

            return { success: true, previousConfig: previousConfig, previousServerId: previousServerId };
        } catch (error) {
            console.error('ConfigService: Error changing server', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Actualiza la configuración del servidor custom
     */
    async updateCustomServer(host, port) {
        try {
            if (this.activeConfig.id !== SERVER_TYPES.CUSTOM) {
                throw new Error('Cannot update non-custom server');
            }

            var ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
            if (!ipRegex.test(host)) {
                throw new Error('Invalid IP address format');
            }

            var portNum = parseInt(port, 10);
            if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
                throw new Error('Invalid port number');
            }

            await Promise.all([
                SafeStorage.setItem(STORAGE_KEYS.CUSTOM_HOST, host),
                SafeStorage.setItem(STORAGE_KEYS.CUSTOM_PORT, String(portNum)),
            ]);

            this.activeConfig.host = host;
            this.activeConfig.port = portNum;

            console.log('ConfigService: Custom server updated to ' + host + ':' + port + ' (Persistent)');
            this.notifyListeners();
            return true;
        } catch (error) {
            console.error('ConfigService: Error updating custom server', error);
            throw error;
        }
    }

    /**
     * Construye la URL base
     */
    getBaseUrl() {
        var config = this.getCurrentConfig();
        var protocol = config.useHttps ? 'https' : 'http';
        return protocol + '://' + config.host + ':' + config.port;
    }

    /**
     * Obtiene el endpoint mapeado
     */
    getEndpoint(key) {
        var config = this.getCurrentConfig();
        var baseEndpoint = config.endpoints[key] || key;
        return baseEndpoint.charAt(0) === '/' ? baseEndpoint : '/' + baseEndpoint;
    }

    /**
     * Obtiene el método HTTP para un endpoint
     */
    getMethod(key) {
        var config = this.getCurrentConfig();
        if (config.methods && config.methods[key]) {
            return config.methods[key];
        }
        return 'GET';
    }

    /**
     * Construye una URL completa
     */
    buildUrl(endpointKey) {
        return this.getBaseUrl() + this.getEndpoint(endpointKey);
    }

    /**
     * Obtiene todos los servidores disponibles
     */
    getAvailableServers() {
        return Object.keys(SERVER_CONFIGS).map(function(key) {
            var config = SERVER_CONFIGS[key];
            return {
                id: config.id,
                name: config.name,
                features: config.features,
            };
        });
    }

    /**
     * Resetea a configuración por defecto
     */
    async reset() {
        try {
            await this.initialize();
            this.notifyListeners();
            return true;
        } catch (error) {
            console.error('ConfigService: Error resetting', error);
            return false;
        }
    }

    /**
     * Gestión de listeners para cambios de configuración
     */
    addListener(callback) {
        if (typeof callback === 'function') {
            this.listeners.push(callback);
        }
    }

    removeListener(callback) {
        this.listeners = this.listeners.filter(function(l) { return l !== callback; });
    }

    notifyListeners() {
        var config = this.activeConfig;
        this.listeners.forEach(function(callback) { callback(config); });
    }
}

var configService = new ConfigService();
export default configService;