import { View, Text } from 'react-native';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useIsFocused } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { Image, Animated } from 'react-native';
import commonStyles from '../styles/commonStyle';
import api from '../utils/api';
import Video from 'react-native-video';
import screenService from '../service/ScreenService';
import configService from '../service/ConfigService';
import { SERVER_TYPES } from '../constants/serverConfig';

export default function WelcomeScreen({ navigation }) {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const navigationRef = useRef(false);

  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [duration, setDuration] = useState(0);
  const [countdown, setCountdown] = useState(0);

  const isFocused = useIsFocused();

  // Navegación segura (evita múltiples llamadas)
  const navigateHome = useCallback(() => {
    if (!navigationRef.current && isFocused) {
      navigationRef.current = true;
      screenService.keepAwake('partial');
      navigation.replace('Home');
    }
  }, [navigation, isFocused]);

  // Esperar a que el servidor responda con cancelación
  const waitServerReady = async (signal, timeoutMs = 60000, intervalMs = 2000) => {
    const start = Date.now();

    // LTIME no tiene /health, usar endpoint alternativo que sí existe
    const activeServerId = configService.getActiveServerType();
    const checkEndpoint = activeServerId === SERVER_TYPES.LTIME
      ? '/api/Advertising/getAdlist'
      : '/api/health';

    while (Date.now() - start < timeoutMs) {
      if (!isFocused || signal?.aborted) {
        return false;
      }

      try {
        const resp = await api.get(checkEndpoint, { signal });
        if (resp) {
          console.log('🔥 Servidor disponible');
          return true;
        }
      } catch (e) {
        if (e.name === 'AbortError') {
          return false;
        }
        // Continuar intentando en otros errores
      }

      console.log('⌛ Esperando servidor...');

      // Sleep cancelable
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, intervalMs);
        signal?.addEventListener('abort', () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }

    return false;
  };

  // Validar que el video existe en el servidor (sin caché)
  const validateVideoExists = async (videoUrl, signal) => {
    try {
      const activeServerId = configService.getActiveServerType();
      const { SERVER_TYPES } = require('../constants/serverConfig');
      const prefix = activeServerId === SERVER_TYPES.CUSTOM ? '/api' : '';
      const cleanUrl = videoUrl.startsWith('/') ? videoUrl : `/${videoUrl}`;
      const fullUrl = `${api.BASE_URL}${prefix}${cleanUrl}`;
      console.log('🔍 Validando existencia del video:', fullUrl);

      // Hacer petición HEAD para verificar existencia sin descargar el archivo
      const response = await fetch(fullUrl, {
        method: 'HEAD',
        signal: signal,
        // Forzar no usar caché
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });

      if (response.ok) {
        console.log('✅ Video existe en el servidor');
        return true;
      } else {
        console.warn(`⚠️ Video no disponible (status: ${response.status})`);
        return false;
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        throw err;
      }
      console.error('❌ Error validando video:', err);
      return false;
    }
  };

  // Cargar video con manejo robusto de errores
  useEffect(() => {
    if (!isFocused) return;

    const abortController = new global.AbortController();
    let isMounted = true;

    const loadVideo = async () => {
      setLoading(true);

      try {
        // Esperar servidor
        const ready = await waitServerReady(abortController.signal);

        if (!ready) {
          console.warn('⛔ Servidor no disponible en 1 minuto');
          if (isMounted && !abortController.signal.aborted) {
            navigateHome();
          }
          return;
        }

        // Obtener videos según el servidor
        const activeServerId = configService.getActiveServerType();
        const videosEndpoint = activeServerId === SERVER_TYPES.LTIME
          ? '/api/Advertising/getAdlist'  // LTIME usa anuncios como videos de bienvenida
          : '/themes?dir=videos';

        let data;
        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME requiere POST
          data = await api.get(videosEndpoint, {}, {
            signal: abortController.signal,
          });
        } else {
          // VEO usa GET
          data = await api.get('themes', { dir: 'videos' }, {
            signal: abortController.signal,
          });
        }

        console.log('Response data:', JSON.stringify(data).substring(0, 200));

        if (!isMounted || abortController.signal.aborted) return;

        // Normalizar respuesta - LTIME usa {code, msg, data}
        let list = [];
        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME: {code: "1", msg: "Success", data: [{dirname, basename, ...}]}
          // La respuesta puede venir como string, parsear si es necesario
          let parsedData = data;
          if (typeof data === 'string') {
            parsedData = JSON.parse(data);
          }

          const rawList = parsedData?.data || [];
          const baseUrl = configService.getBaseUrl();

          // Construir URLs completas: http://192.168.180.1/uploads/data/ad/DaJiang.mp4
          list = rawList.map(item => ({
            ...item,
            url: `${item.dirname}/${item.basename}`,
            fullUrl: `${baseUrl}${item.dirname}/${item.basename}`
          }));

          console.log(`LTIME: ${list.length} videos encontrados`);
        } else {
          // VEO: array directo o {items: [...]}
          list = Array.isArray(data)
            ? data
            : Array.isArray(data?.items)
              ? data.items
              : [];
        }

        if (list.length === 0) {
          console.warn('No hay videos disponibles');
          navigateHome();
          return;
        }

        // Seleccionar video aleatorio
        let validVideo = null;
        const randomIndex = Math.floor(Math.random() * list.length);
        const randomItem = list[randomIndex];

        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME: usar directamente sin validación (fullUrl ya está construida)
          validVideo = randomItem;
          console.log('✅ Video LTIME seleccionado:', validVideo.fullUrl);
        } else {
          // VEO: validar existencia del video
          if (randomItem?.url) {
            const exists = await validateVideoExists(randomItem.url, abortController.signal);
            if (exists) {
              validVideo = randomItem;
              console.log('✅ Video VEO validado:', validVideo.url);
            } else {
              console.warn('Video no existe');
            }
          }
        }

        if (!validVideo) {
          console.warn('No se encontró ningún video válido');
          navigateHome();
          return;
        }

        setVideo(validVideo);
        console.log('✅ Video validado y cargado:', validVideo.url);

      } catch (err) {
        if (err.name === 'AbortError') {
          console.log('Carga cancelada');
          return;
        }

        if (isMounted) {
          console.error('Error fetching videos:', err);
          navigateHome();
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadVideo();
    screenService.keepAwake('bright');

    return () => {
      isMounted = false;
      abortController.abort();
      navigationRef.current = false;
      screenService.keepAwake('partial');
    };
  }, [isFocused, navigateHome]);

  // Animación de glow
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [fadeAnim]);

  return (
    <LinearGradient
      colors={['#2f2f2f', '#4f4f4f', '#8a9597']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      locations={[0, 0.5, 1]}
      style={[commonStyles.absoluteFill, commonStyles.columnCenter]}>

      {loading ? (
        <Animated.View
          style={[
            commonStyles.p8,
            commonStyles.borderRounded,
            commonStyles.mb12,
            { backgroundColor: '#0004', opacity: fadeAnim },
          ]}>
          <Image
            source={require('../assets/images/logo.png')}
            resizeMethod="scale"
            resizeMode="contain"
            style={{ height: 60, aspectRatio: 16 / 4 }}
          />
        </Animated.View>
      ) : (
        <>
          {isFocused && video && (
            <Video
              source={{
                uri: `${api.BASE_URL}${configService.getActiveServerType() === SERVER_TYPES.CUSTOM ? '/api' : ''}${video.url.startsWith('/') ? video.url : '/' + video.url}`
              }}
              style={commonStyles.absoluteFill}
              resizeMode="cover"
              paused={!isFocused}

              bufferConfig={{
                minBufferMs: 7500,
                maxBufferMs: 50000,
                bufferForPlaybackMs: 1000,
                bufferForPlaybackAfterRebufferMs: 1500,
              }}

              // Eventos de carga
              onLoadStart={() => console.log('🎬 Iniciando carga...')}
              onLoad={(meta) => {
                console.log('✅ Video cargado:', meta.duration);
                setDuration(meta.duration || 0);
              }}

              // Progreso en tiempo real (más preciso que setInterval)
              onProgress={({ currentTime }) => {
                const remaining = Math.max(0, Math.floor(duration - currentTime));
                setCountdown(remaining);
              }}
              progressUpdateInterval={1000}

              // Buffering
              onBuffer={({ isBuffering }) => {
                if (isBuffering) console.log('⏳ Buffering...');
              }}

              // Errores
              onError={(e) => {
                console.error('❌ Error reproduciendo video:', e);
                navigateHome();
              }}

              // Finalización
              onEnd={() => {
                console.log('🏁 Video terminado');
                navigateHome();
              }}
            />
          )}

          {/* Contador regresivo */}
          {duration > 0 && countdown > 0 && (
            <View
              style={{
                position: 'absolute',
                bottom: 40,
                alignSelf: 'center',
                backgroundColor: '#0007',
                paddingHorizontal: 20,
                paddingVertical: 8,
                borderRadius: 20,
              }}>
              <Text style={{ color: 'white', fontSize: 18, fontWeight: '600' }}>
                {countdown}s
              </Text>
            </View>
          )}
        </>
      )}
    </LinearGradient>
  );
}