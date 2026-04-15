import configService from '../service/ConfigService';

const DEFAULT_TIMEOUT = 10000; // 10 seconds

/**
 * Custom error class for API errors
 */
class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }
}


/**
 * Generic request handler with dynamic server support
 * @param {string} endpointKey - Clave del endpoint en serverConfig
 * @param {object} options
 */
const request = async (endpointKey, options = {}) => {
    const config = configService.getCurrentConfig();
    const baseUrl = configService.getBaseUrl();
    let endpoint = configService.getEndpoint(endpointKey);

    // Obtener método por defecto para este endpoint y servidor
    const defaultMethod = configService.getMethod(endpointKey);
    const method = options.method || defaultMethod;

    const controller = new AbortController();
    const { signal, body, timeout, ...fetchOptions } = options;

    // Copiar params para no mutar el objeto original si fuera necesario
    const params = options.params ? { ...options.params } : null;

    // 1. Interpolación de parámetros en el endpoint (p.ej. /movies/:category)
    if (params) {
        Object.keys(params).forEach(key => {
            const placeholder = `:${key}`;
            if (endpoint.indexOf(placeholder) !== -1) {
                // Si el valor es null o undefined, usamos string vacío para evitar /api/music/undefined
                const value = (params[key] !== null && params[key] !== undefined) ? String(params[key]) : '';
                endpoint = endpoint.replace(placeholder, value);
                delete params[key];
            }
        });
    }

    const url = `${baseUrl}${endpoint}`;

    // Si no se provee un signal externo, usamos el controlador interno para el timeout
    const requestSignal = signal || controller.signal;
    const timeoutId = setTimeout(() => controller.abort(), timeout || DEFAULT_TIMEOUT);

    try {
        // Preparar body si existe
        // Si el método es POST y pasamos params, lo convertimos en body (si no hay body explícito)
        let bodyData = body;
        if (method === 'POST' && !bodyData && params) {
            bodyData = params;
        }

        const fetchParams = {
            ...fetchOptions,
            method,
            signal: requestSignal,
            headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0',
                ...fetchOptions.headers,
            },
        };

        if (bodyData) {
            fetchParams.body = JSON.stringify(bodyData);
        }

        // Si es GET y hay params restantes, añadirlos a la URL
        let finalUrl = url;
        if (method === 'GET' && params && Object.keys(params).length > 0) {
            Object.keys(params).forEach(key => {
                const queryString = `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`;
                finalUrl += (finalUrl.indexOf('?') !== -1 ? '&' : '?') + queryString;
            });
        }

        const response = await fetch(finalUrl, fetchParams);

        clearTimeout(timeoutId);

        if (!response.ok) {
            throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
        }

        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.indexOf('application/json') !== -1) {
            const data = await response.json();

            // Especial para servidor LTIME: desencapsular 'data' si el código es éxito (1 o "1")
            if (config.id === 'LTIME' && data && (data.code === 1 || data.code === '1') && data.hasOwnProperty('data')) {
                return data.data;
            }

            return data;
        }

        return await response.text();
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            console.log(`API Timeout/Abort (${endpointKey}): Request cancelled`);
            throw new Error('Request timeout');
        }
        console.log(`API Error (${endpointKey}):`, error.message);
        throw error;
    }
};

/**
 * Wrapper para GET con mapeo de endpoint
 */
const get = (endpointKey, params, options) => {
    return request(endpointKey, { ...options, method: 'GET', params });
};

/**
 * Wrapper para POST con mapeo de endpoint
 * El servidor LTIME usa POST para muchas operaciones
 */
const post = (endpointKey, body, options) => {
    return request(endpointKey, { ...options, method: 'POST', body });
};

/**
 * Wrapper para PUT con mapeo de endpoint
 */
const put = (endpointKey, body, options) => {
    return request(endpointKey, { ...options, method: 'PUT', body });
};

/**
 * Wrapper para DELETE con mapeo de endpoint
 */
const del = (endpointKey, options) => {
    return request(endpointKey, { ...options, method: 'DELETE' });
};

/**
 * Request genérico para URLs absolutas (no mapeadas)
 */
const directRequest = async (url, options = {}) => {
    const controller = new AbortController();
    const { signal, body, timeout, ...fetchOptions } = options;

    const requestSignal = signal || controller.signal;
    const timeoutId = setTimeout(() => controller.abort(), timeout || DEFAULT_TIMEOUT);

    try {
        const bodyData = body !== undefined ? JSON.stringify(body) : undefined;

        const response = await fetch(url, {
            ...fetchOptions,
            signal: requestSignal,
            body: bodyData,
            headers: {
                'Content-Type': 'application/json',
                ...fetchOptions.headers,
            },
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            throw new ApiError(`HTTP error! status: ${response.status}`, response.status);
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.indexOf('application/json') !== -1) {
            return await response.json();
        }

        return await response.text();
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            console.log('API Timeout/Abort (direct): Request cancelled');
            throw new Error('Request timeout');
        }
        console.log('API Error (direct):', error.message);
        throw error;
    }
};

export default {
    get,
    post,
    put,
    delete: del,
    directRequest,
    getBaseUrl: () => configService.getBaseUrl(),
    // Propiedad para compatibilidad con código que usa api.BASE_URL
    get BASE_URL() {
        return configService.getBaseUrl();
    },
    getConfig: () => configService.getCurrentConfig(),
};
