import { View, Text, ActivityIndicator } from 'react-native';
import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import commonStyles from '../styles/commonStyle';
import screenService from '../service/ScreenService';
import api from "../utils/api";
import configService from '../service/ConfigService';
import { SERVER_TYPES } from '../constants/serverConfig';
import { useIsFocused } from '@react-navigation/native';
import Video from 'react-native-video';


export default function AdScreen({ navigation, route }) {
  const { type, url, category } = route.params;

  const [duration, setDuration] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [hasAds, setHasAds] = useState(null); // null = loading, true = has ads, false = no ads
  const [adUrl, setAdUrl] = useState(null);
  const [adId, setAdId] = useState(null);

  const isFocused = useIsFocused();
  const hasNavigatedRef = useRef(false);

  // FUNCION: saltar directo al contenido
  const goToMovie = useCallback(() => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;

    console.log('🎬 AdScreen: Navigating to Movie...');
    screenService.keepAwake('partial');
    navigation.replace('Movie', { url, type, category });
  }, [url, type, category, navigation]);

  // VALIDAR SI EXISTEN ANUNCIOS AL MONTAR EL COMPONENTE
  useEffect(() => {
    let isMounted = true;

    const checkAds = async () => {
      try {
        const activeServer = configService.getActiveServerType();
        let response;

        if (activeServer === SERVER_TYPES.LTIME) {
          // LTIME usa POST y devuelve {code, msg, data}
          response = await api.post('adsList', {});
          console.log('📺 LTIME ads response:', JSON.stringify(response).substring(0, 200));

          // Parsear si viene como string
          let parsedResponse = response;
          if (typeof response === 'string') {
            parsedResponse = JSON.parse(response);
          }

          // Extraer array de data
          response = parsedResponse?.data || [];
          console.log(`✅ LTIME: ${response.length} ads found`);
        } else {
          // VEO usa GET y devuelve directamente
          response = await api.get('adsRandom');
        }

        if (!isMounted) return;

        let ad = null;
        if (Array.isArray(response)) {
          // Si es un array (LTIME), elegir uno al azar
          if (response.length > 0) {
            ad = response[Math.floor(Math.random() * response.length)];
          }
        } else if (response && response.url) {
          // Si es un objeto (CUSTOM)
          ad = response;
        }

        if (ad) {
          setHasAds(true);
          setAdId(ad.id);

          let fullUrl = '';
          if (ad.dirname && ad.basename) {
            // Formato LTIME - construir URL con encoding
            const dir = ad.dirname;
            const filename = encodeURIComponent(ad.basename);
            fullUrl = `${api.BASE_URL}${dir}/${filename}`;
            console.log('📺 LTIME ad URL:', fullUrl);
          } else if (ad.url) {
            // Formato CUSTOM (VEO)
            const baseUrl = api.BASE_URL.endsWith('/') ? api.BASE_URL : `${api.BASE_URL}/`;
            const adPath = ad.url.startsWith('/') ? ad.url.substring(1) : ad.url;
            // Inyectar /api para que pase por el proxy de Nginx y llegue al backend
            fullUrl = `${baseUrl}api/${adPath}`;
            console.log('📺 VEO ad URL:', fullUrl);
          }

          setAdUrl(fullUrl);

          // Reportar el click/vista si estamos en LTIME
          if (configService.getActiveServerType() === SERVER_TYPES.LTIME && ad.id) {
            api.post('adRecord', { advertisement_id: ad.id })
              .catch(e => console.warn('Error reporting ad stat:', e));
          }
        } else {
          setHasAds(false);
          goToMovie();
        }
      } catch (error) {
        console.warn('Error checking ads:', error);
        if (!isMounted) return;
        setHasAds(false);
        goToMovie();
      }
    };

    checkAds();

    return () => {
      isMounted = false;
    };
  }, [goToMovie]);

  // TIMER
  useEffect(() => {
    if (!duration) return;

    setCountdown(Math.floor(duration));

    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          goToMovie();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [duration, goToMovie]);

  // Mostrar loading mientras se verifica si hay anuncios
  if (hasAds === null) {
    return (
      <View style={[commonStyles.container, commonStyles.columnCenter]}>
        <ActivityIndicator size="large" color="#ffffff" />
        <Text style={{ color: '#ffffff', marginTop: 16 }}>
          Cargando...
        </Text>
      </View>
    );
  }

  // Si no hay anuncios, no renderizar nada (ya se redirigió a Movie)
  if (hasAds === false) {
    return null;
  }

  // Si no hay URL de anuncio válida, no renderizar el video
  if (!adUrl) {
    return null;
  }

  // Renderizar el anuncio
  return (
    <View style={[commonStyles.container, commonStyles.absoluteFill]}>
      <Video
        source={{ uri: adUrl, type: 'mp4' }}
        style={commonStyles.absoluteFill}
        resizeMode="cover"
        paused={!isFocused}
        volume={1}
        bufferConfig={{
          minBufferMs: 7500,
          maxBufferMs: 50000,
          bufferForPlaybackMs: 1000,
          bufferForPlaybackAfterRebufferMs: 1500,
        }}

        // CUANDO CARGA EL VIDEO
        onLoad={meta => {
          if (!meta?.duration || meta.duration <= 1) {
            // ❌ No hay anuncio válido → saltamos al contenido
            goToMovie();
            return;
          }
          setDuration(meta.duration);
        }}

        // CUANDO TERMINA EL ANUNCIO
        onEnd={goToMovie}

        // ERROR: no existe anuncio, servidor caído, etc.
        onError={error => {
          console.warn('Error playing ad:', error);
          goToMovie();
        }}
      />

      {/* TIMER EN PANTALLA */}
      {countdown > 0 && (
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
          <Text style={{ color: 'white', fontSize: 18 }}>
            {countdown}s
          </Text>
        </View>
      )}
    </View>
  );
}
