import { useState, useCallback, useMemo } from 'react';
// FIX: NetInfo estaba importado pero nunca usado en este hook.
// En Android 4.4 con versiones antiguas de @react-native-community/netinfo
// el import innecesario puede causar inicialización de módulos nativos
// que no están disponibles, generando un crash silencioso al arrancar.
// Se eliminó el import.

/**
 * Hook para gestionar configuraciones de buffer inteligentes.
 * Ajusta dinámicamente los valores si detecta inestabilidad.
 */
export var useSmartBuffer = function(initialType) {
    // Configuración base balanceada (Nuestra configuración ganadora)
    var _minBuffer = useState(7500); // 7.5s inicial
    var minBuffer = _minBuffer[0];
    var setMinBuffer = _minBuffer[1];

    var _playbackBuffer = useState(1000); // 1s arranque
    var playbackBuffer = _playbackBuffer[0];
    var setPlaybackBuffer = _playbackBuffer[1];

    var _rebufferMs = useState(1500); // 1.5s rebote
    var rebufferMs = _rebufferMs[0];
    var setRebufferMs = _rebufferMs[1];

    var _stallCount = useState(0);
    var stallCount = _stallCount[0];
    var setStallCount = _stallCount[1];

    // Función que el reproductor debe llamar en onBuffer
    var handleBuffer = useCallback(function(ref) {
        var isBuffering = ref.isBuffering;
        if (isBuffering) {
            console.log('Detectado buffering... analizando red.');
            setStallCount(function(prev) {
                var newCount = prev + 1;
                if (newCount >= 1) {
                    console.log('Red inestable detectada -> Aumentando buffer de seguridad.');
                    setMinBuffer(function(prevMin) { return Math.min(prevMin + 5000, 20000); });
                    setRebufferMs(function(prevRe) { return Math.min(prevRe + 1000, 5000); });
                }
                return newCount;
            });
        }
    }, []);

    // Objeto de configuración memoizado para pasar al Video component
    var bufferConfig = useMemo(function() {
        return {
            minBufferMs: minBuffer,
            maxBufferMs: 50000,
            bufferForPlaybackMs: playbackBuffer,
            bufferForPlaybackAfterRebufferMs: rebufferMs,
        };
    }, [minBuffer, playbackBuffer, rebufferMs]);

    return {
        bufferConfig: bufferConfig,
        handleBuffer: handleBuffer,
        stallCount: stallCount,
    };
};

export default useSmartBuffer;