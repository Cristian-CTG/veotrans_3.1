/* eslint-disable no-shadow */
/* eslint-disable react-native/no-inline-styles */
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Image, ScrollView } from 'react-native';
import FastImage from 'react-native-fast-image';
import React, { Component, memo, useCallback, useEffect, useMemo, useState, useRef } from 'react';
import LinearGradient from 'react-native-linear-gradient';
import { useAppStore } from '../store/appStore';
import commonStyles from '../styles/commonStyle';
import { useBluetooth } from '../context/BluetoothContext';
import { rh, rw, rf } from '../utils/responsive';
import openSettings from 'react-native-android-open-settings';
import { strings } from '../utils/I18n';
import imageCacheService from '../utils/imageCacheService';
import api from '../utils/api';
import { HeaderIconButton } from '../components';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Video from 'react-native-video';
import VolumeModule from '../service/VolumeModule';
import screenService from '../service/ScreenService';
import configService from '../service/ConfigService';
import { useServer } from '../context/ServerContext';
import useSmartBuffer from '../hooks/useSmartBuffer';
import { SERVER_TYPES } from '../constants/serverConfig';

// ErrorBoundary para proteger el reproductor de video/audio en Android 4.4
class PlayerErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('PlayerErrorBoundary caught crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={[this.props.containerStyle, { justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={{ color: '#ff6b6b', fontSize: 12 }}>Error al cargar el reproductor</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function MusicScreen({ navigation }) {
  // Brightness dim state
  const [isDimmed, setIsDimmed] = useState(false);
  const isDimmedRef = useRef(false);
  const isMounted = useRef(true);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [searchQuery] = useState('');
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { sendSeatEvent } = useServer();

  const [bg, setBg] = useState(null);
  const [banner, setBanner] = useState(null);

  // Volume control state
  const [volumePercent, setVolumePercent] = useState(100);
  const [volume, setVolume] = useState(1);
  const debounceTimerRef = useRef(null);
  const isUserChangingVolumeRef = useRef(false);
  const volumeUpdateTimeoutRef = useRef(null);

  // Track mount status
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const {
    isConnectedBluetooth,
    hasBluetoothCapability,
  } = useBluetooth();

  const { themeColor } = useAppStore();

  // Cargar imágenes usando el servicio de caché
  const fetchImages = useCallback(async () => {
    try {
      const { bg: bgImage, banner: bannerImage } = await imageCacheService.getThemeImages(1, 0);
      if (!isMounted.current) { return; }
      setBg(bgImage);
      setBanner(bannerImage);
    } catch (err) {
      console.log('Error fetching images:', err);
      setBg(require('../assets/images/bg.png'));
      setBanner(require('../assets/images/banner.png'));
    }
  }, []);

  // Inicializar screenService al montar para preparar métodos nativos
  useEffect(() => {

    (async () => {
      try {
        await screenService.initialize();
      } catch (e) {
        console.warn('ScreenService initialization failed:', e);
      }
    })();

    return () => {
      // Al salir de la pantalla, asegurarse de restaurar el estado original
      (async () => {
        try {
          if (isDimmedRef.current) {
            await screenService.restoreWindowBrightness();
          }

          // Intentar limpiar cualquier flag de KEEP_SCREEN_ON
          if (screenService.clearKeepScreenOn) {
            await screenService.clearKeepScreenOn();
          } else if (screenService.releaseAllAwake) {
            await screenService.releaseAllAwake();
          }
        } catch (err) {
          console.warn('Error restoring screen state on unmount:', err);
        }
      })();

      // Stop streaming when leaving screen.
      // If we go back to menu, we are still 'ocupado'.
      sendSeatEvent('update_seat_status', { status: 'ocupado' });

    };
  }, [sendSeatEvent]);

  // Sincronizar estado de streaming con el servidor
  useEffect(() => {
    if (isPlaying && currentSong) {
      sendSeatEvent('start_streaming', {
        contentType: 'music',
        contentId: currentSong.name || currentSong.filename,
      });
    } else if (currentSong) {
      // Pausado pero con canción seleccionada -> Ocupado
      sendSeatEvent('update_seat_status', { status: 'ocupado' });
    }
  }, [isPlaying, currentSong, sendSeatEvent]);

  useEffect(() => {
    fetchImages();
  }, []);

  // Cargar categorías al montar
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoadingCategories(true);
        const timestamp = Date.now();
        const activeServerId = configService.getActiveServerType();

        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME: Categorías fijas A-H según requerimiento
          const ltimeCategories = [
            { code: 'A', name: 'Género A' },
            { code: 'B', name: 'Género B' },
            { code: 'C', name: 'Género C' },
            { code: 'D', name: 'Género D' },
            { code: 'E', name: 'Género E' },
            { code: 'F', name: 'Género F' },
            { code: 'G', name: 'Género G' },
            { code: 'H', name: 'Género H' },
          ];
          setCategories(ltimeCategories);
          if (ltimeCategories.length > 0) { setSelectedCategory(ltimeCategories[0]); }
        } else {
          // VEO: Obtener del servidor
          const data = await api.get('musicCategories', { _t: timestamp });

          if (!isMounted.current) { return; }
          if (Array.isArray(data)) {
            setCategories(data);
            if (data.length > 0) { setSelectedCategory(data[0]); }
          }
        }
      } catch (err) {
        console.warn('Error fetching music categories:', err);
      } finally {
        if (isMounted.current) { setLoadingCategories(false); }
      }
    };

    fetchCategories();
  }, []);

  // Cargar canciones cuando cambia la categoría
  useEffect(() => {
    if (!selectedCategory) {return;}

    const fetchSongs = async () => {
      try {
        setLoading(true);
        const activeServerId = configService.getActiveServerType();
        const baseUrl = configService.getBaseUrl();

        let data;
        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME: POST con category en el body
          const response = await api.post('musicList', { category: selectedCategory.code });
          // console.log('🎵 LTIME music response:', JSON.stringify(response).substring(0, 200));

          let parsed = response;
          if (typeof response === 'string') {
            try { parsed = JSON.parse(response); } catch (e) { console.warn('JSON Parse Error:', e); }
          }
          data = parsed?.data || parsed || [];
        } else {
          // VEO: GET con category param
          const timestamp = Date.now();
          data = await api.get('musicList', { category: selectedCategory.code, _t: timestamp });
          console.log(`🎵 API Response (MusicList ${selectedCategory.code}):`, Array.isArray(data) ? `Received ${data.length} songs` : 'Invalid data format', data);
        }

        if (!isMounted.current) {return;}

        if (Array.isArray(data)) {
          // Helper para construir URL con encoding
          const buildUrl = (path) => {
            if (!path) {return '';}
            if (path.startsWith('http')) {return path;}

            // Backend already encodes the URL in MusicService (encodeURIComponent)
            // specific check to avoid double encoding if it comes preslashed
            if (path.startsWith('/')) {
              const safeBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
              const activeServer = configService.getActiveServerType();

              // Inyectar /api si es el servidor VEO (CUSTOM)
              const prefix = activeServer === SERVER_TYPES.CUSTOM ? '/api' : '';
              return `${safeBase}${prefix}${path}`;
            }

            // Fallback for legacy paths (LTIME mostly)
            const lastSlash = path.lastIndexOf('/');
            if (lastSlash === -1) {return `${baseUrl}/${encodeURIComponent(path)}`;}

            const dir = path.substring(0, lastSlash);
            const filename = path.substring(lastSlash + 1);
            // If filename has %20, it's already encoded. decode first to be safe or just trust it.
            // Safest: assume LTIME paths need encoding, VEO don't.
            return `${baseUrl}${dir}/${encodeURIComponent(filename)}`;
          };

          // Normalizar canciones
          const normalized = data.map(item => {
            const path = item.pathurl || item.url || '';
            const fullUrl = buildUrl(path);

            return {
              ...item,
              id: item.id || item.name || path,
              name: item.title || item.name || item.filename || 'Unknown',
              artist: item.singer || 'Unknown',
              album: item.album || 'Unknown',
              url: fullUrl,
              duration: item.filetime || item.duration || 0,
              durationFormatted: item.durationFormatted || '--:--',
            };
          });
          setSongs(normalized);
        }
      } catch (err) {
        console.warn('Error fetching songs:', err);
        if (isMounted.current) { setSongs([]); }
      } finally {
        if (isMounted.current) { setLoading(false); }
      }
    };

    fetchSongs();
  }, [selectedCategory]);

  // Filtrar canciones por búsqueda
  const filteredSongs = useMemo(() => {
    if (!searchQuery.trim()) {return songs;}

    const query = searchQuery.toLowerCase();
    return songs.filter(song =>
      (song.name || '').toLowerCase().indexOf(query) !== -1
    );
  }, [songs, searchQuery]);

  // Reproducir canción
  const playSong = useCallback((song) => {
    setCurrentSong(song);
    setIsPlaying(true);
    // Notification handled by useEffect
  }, []);

  // Toggle play/pause
  const togglePlayPause = useCallback(() => {
    setIsPlaying(prev => !prev);
  }, []);

  // Siguiente canción
  const playNext = useCallback(() => {
    if (!currentSong || filteredSongs.length === 0) {return;}

    const currentIndex = filteredSongs.findIndex(s => s.id === currentSong.id);
    const nextIndex = (currentIndex + 1) % filteredSongs.length;
    playSong(filteredSongs[nextIndex]);
  }, [currentSong, filteredSongs, playSong]);

  // Canción anterior
  const playPrevious = useCallback(() => {
    if (!currentSong || filteredSongs.length === 0) {return;}

    const currentIndex = filteredSongs.findIndex(s => s.id === currentSong.id);
    const prevIndex = currentIndex === 0 ? filteredSongs.length - 1 : currentIndex - 1;
    playSong(filteredSongs[prevIndex]);
  }, [currentSong, filteredSongs, playSong]);

  // Inicialización del volumen
  useEffect(() => {
    let sub;

    const init = async () => {
      try {
        const [max, current] = await Promise.all([
          VolumeModule.getMaxVolume(),
          VolumeModule.getSystemVolume(),
        ]);

        if (!isMounted.current) { return; }

        const percent = max > 0 ? Math.round((current * 100) / max) : 100;
        setVolumePercent(percent);
        setVolume(percent / 100);
      } catch (err) {
        console.warn('Error initializing volume:', err);
      }
    };

    init();

    // Suscribirse a cambios del sistema (rueda, botones físicos)
    sub = VolumeModule.addListener(event => {
      // IGNORAR eventos del sistema si el usuario está cambiando el volumen manualmente
      if (isUserChangingVolumeRef.current) {
        return;
      }

      if (!isMounted.current) { return; }

      try {
        let percent = null;

        if (event?.percent != null) {
          percent = Math.round(event.percent);
        } else if (event?.current != null && event?.max != null) {
          percent = Math.round((event.current * 100) / event.max);
        }

        if (percent != null) {
          setVolumePercent(percent);
          setVolume(percent / 100);
        }
      } catch (e) {
        console.warn('Error in volume listener:', e);
      }
    });

    return () => {
      if (sub?.remove) {sub.remove();}
      VolumeModule.removeAllListeners();
      if (debounceTimerRef.current) {clearTimeout(debounceTimerRef.current);}
      if (volumeUpdateTimeoutRef.current) {clearTimeout(volumeUpdateTimeoutRef.current);}
    };
  }, []);

  // Toggle brillo usando el servicio interno `screenService`
  const toggleBrightness = useCallback(async () => {
    try {
      if (!screenService.isReady()) {
        await screenService.initialize();
      }

      if (!isDimmed) {
        // Atenuar la ventana de la app (0.0 - 1.0)
        await screenService.dimScreen(0.1);
        // Mantener la pantalla encendida mientras está atenuada
        await screenService.keepScreenOnSimple();
        setIsDimmed(true);
        isDimmedRef.current = true;
      } else {
        // Restaurar brillo de la ventana y permitir apagado
        await screenService.restoreWindowBrightness();
        await screenService.clearKeepScreenOn();
        setIsDimmed(false);
        isDimmedRef.current = false;
      }
    } catch (err) {
      console.warn('Error toggling brightness via ScreenService:', err);
    }
  }, [isDimmed]);

  // Incrementar volumen
  const increaseVolume = useCallback(() => {
    const newPercent = Math.min(100, volumePercent + 5);
    setVolumePercent(newPercent);
    setVolume(newPercent / 100);

    isUserChangingVolumeRef.current = true;
    VolumeModule.setSystemVolumePercent(newPercent).catch(err => {
      console.warn('Error setting volume:', err);
    });

    volumeUpdateTimeoutRef.current = setTimeout(() => {
      if (isMounted.current) {
        isUserChangingVolumeRef.current = false;
      }
    }, 500);
  }, [volumePercent]);

  // Decrementar volumen
  const decreaseVolume = useCallback(() => {
    const newPercent = Math.max(0, volumePercent - 5);
    setVolumePercent(newPercent);
    setVolume(newPercent / 100);

    isUserChangingVolumeRef.current = true;
    VolumeModule.setSystemVolumePercent(newPercent).catch(err => {
      console.warn('Error setting volume:', err);
    });

    volumeUpdateTimeoutRef.current = setTimeout(() => {
      if (isMounted.current) {
        isUserChangingVolumeRef.current = false;
      }
    }, 500);
  }, [volumePercent]);

  // Memoizar icono de volumen
  const volumeIconName = useMemo(() => {
    return volume < 0.5 ? 'volume-low' : 'volume-high';
  }, [volume]);

  return (
    <LinearGradient
      colors={['#2f2f2f', '#4f4f4f', themeColor]}
      style={{ flex: 1 }}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      locations={[0, 0.5, 1]}>
      <View style={[commonStyles.absoluteFill, commonStyles.p8]}>
        <View style={[commonStyles.pb8, { flex: 12, flexDirection: 'row' }]}>
          <HeaderSection
            hasBluetoothCapability={hasBluetoothCapability}
            navigation={navigation}
            isConnectedBluetooth={isConnectedBluetooth}
            onToggleBrightness={toggleBrightness}
            isDimmed={isDimmed}
          />
        </View>

        <View style={[commonStyles.pt8, { flex: 88 }]}>
          <View style={[commonStyles.mb8, { flex: 75, flexDirection: 'row' }]}>
            <View style={[commonStyles.pr4, { flex: 55 }]}>
              <View style={{ flex: 1 }}>
                {/* Categorías */}
                <View style={[commonStyles.pb8, { flex: 15, flexDirection: 'row' }]}>
                  <View style={[
                    commonStyles.borderRounded,
                    commonStyles.shadowMd,
                    commonStyles.p4,
                    { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                  ]}>
                    {loadingCategories ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.categoriesList}>
                        {(categories || []).map((item) => (
                          <CategoryButton
                            key={item.code}
                            category={item}
                            isSelected={selectedCategory?.code === item.code}
                            onPress={() => {
                              setSelectedCategory(item);
                            }}
                          />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                </View>

                <View style={{ flex: 75, flexDirection: 'row' }}>
                  <View style={[commonStyles.pr4, { flex: 85 }]}>
                    {/* Lista de canciones */}
                    <View style={{ flex: currentSong ? 55 : 75, flexDirection: 'row' }}>
                      <View style={[
                        commonStyles.borderRounded,
                        commonStyles.shadowMd,
                        { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                      ]}>
                        {loading ? (
                          <View style={[commonStyles.columnCenter, { flex: 1 }]}>
                            <ActivityIndicator size="large" color="#fff" />
                          </View>
                        ) : filteredSongs.length === 0 ? (
                          <View style={[commonStyles.columnCenter, { flex: 1 }]}>
                            <Icon name="music-off" size={rf(48)} color="#ffffff33" />
                            <Text style={styles.emptyText}>
                              {searchQuery ? strings.noResults || 'No se encontraron canciones' : strings.emptyList || 'No hay canciones'}
                            </Text>
                          </View>
                        ) : (
                          <ScrollView
                            style={{ flex: 1 }}
                            contentContainerStyle={{ paddingBottom: rh(20) }}
                            removeClippedSubviews={false}
                          >
                            {(filteredSongs || []).map((item, index) => (
                              <SongItem
                                key={item.id || `song-${index}`}
                                song={item}
                                index={index}
                                isPlaying={currentSong && currentSong.id === item.id && isPlaying}
                                onPress={() => playSong(item)}
                              />
                            ))}
                          </ScrollView>
                        )}
                      </View>
                    </View>

                    {/* Reproductor */}
                    {currentSong && (
                      <View style={[commonStyles.pt8, { flex: 20, flexDirection: 'row' }]}>
                        <PlayerErrorBoundary containerStyle={{ flex: 1 }}>
                          <MusicPlayer
                            song={currentSong}
                            isPlaying={isPlaying}
                            onPlayPause={togglePlayPause}
                            onNext={playNext}
                            onPrevious={playPrevious}
                          />
                        </PlayerErrorBoundary>
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 15 }}>
                    <View
                      style={[
                        commonStyles.borderRounded,
                        commonStyles.shadowMd,
                        commonStyles.mt8,
                        { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                      ]}>
                      <View style={[commonStyles.p4, { flex: 1 }]}>
                        {/* Botón Subir Volumen */}
                        <TouchableOpacity
                          onPress={increaseVolume}
                          style={[
                            commonStyles.borderRounded,
                            commonStyles.columnCenter,
                            commonStyles.shadowMd,
                            { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                          ]}>
                          <Icon
                            name="volume-plus"
                            size={rf(32)}
                            color="#FFFFFF"
                          />

                        </TouchableOpacity>
                        {/* Espaciador */}
                        <View
                          style={[
                            commonStyles.borderRounded,
                            commonStyles.columnCenter,
                            commonStyles.shadowMd,
                            commonStyles.my8,
                            { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                          ]}>
                          <Icon
                            name={volumeIconName}
                            size={rf(28)}
                            color="#FFFFFF"
                          />
                          <Text style={styles.volumeText}>{volumePercent}%</Text>
                        </View>
                        {/* Botón Bajar Volumen */}
                        <TouchableOpacity
                          onPress={decreaseVolume}
                          style={[
                            commonStyles.borderRounded,
                            commonStyles.columnCenter,
                            commonStyles.shadowMd,
                            { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                          ]}>
                          <Icon
                            name="volume-minus"
                            size={rf(32)}
                            color="#FFFFFF"
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            </View>
            <View style={{ flex: 45 }}>
              <View
                style={[
                  commonStyles.borderRounded,
                  commonStyles.columnCenter,
                  commonStyles.shadowMd,
                  { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                ]}>
                <FastImage
                  source={bg || require('../assets/images/bg.png')}
                  style={{ flex: 1, width: '100%' }}
                  resizeMode={FastImage.resizeMode.cover}
                />
              </View>
            </View>
          </View>
          <View style={[commonStyles.pt8, { flex: 25, flexDirection: 'row' }]}>
            <View
              style={[
                commonStyles.borderRounded,
                commonStyles.shadowMd,
                { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
              ]}>
              <FastImage
                source={banner || require('../assets/images/banner.png')}
                style={{ flex: 1, width: '100%' }}
                resizeMode={FastImage.resizeMode.cover}
              />
            </View>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

// Componente de categoría optimizado
const CategoryButton = memo(({ category, isSelected, onPress }) => (
  <TouchableOpacity
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    style={[
      styles.categoryButton,
      isSelected && styles.categoryButtonActive,
    ]}
    onPress={onPress}
    activeOpacity={0.7}>
    <Text style={[
      styles.categoryText,
      isSelected && styles.categoryTextActive,
    ]}>
      {category.name}
    </Text>
  </TouchableOpacity>
));

// Componente de canción optimizado
const SongItem = memo(({ song, index, isPlaying, onPress }) => (
  <TouchableOpacity
    style={styles.songItem}
    onPress={onPress}
    activeOpacity={0.7}>
    <View style={styles.songIndex}>
      {isPlaying ? (
        <Icon name="volume-high" size={rf(20)} color="#00F0FF" />
      ) : (
        <Text style={styles.songIndexText}>{index + 1}</Text>
      )}
    </View>
    <View style={styles.songInfo}>
      <Text
        style={[styles.songTitle, isPlaying && styles.songTitleActive]}
        numberOfLines={1}>
        {String(song.name || '').replace('.mp3', '')}
      </Text>
      <Text style={styles.songSize}>
        {song.artist && song.artist !== 'Unknown' ? `${song.artist} • ` : ''}{song.durationFormatted || '0:00'}
      </Text>
    </View>
    <Icon
      name={isPlaying ? 'pause-circle' : 'play-circle'}
      size={rf(32)}
      color={isPlaying ? '#00F0FF' : '#ffffff66'}
    />
  </TouchableOpacity>
));

// Componente de reproductor con estado interno
const MusicPlayer = memo(({
  song,
  isPlaying,
  onPlayPause,
  onNext,
  onPrevious,
}) => {
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef(null);

  // Smart Buffer Hook
  // Para música, iniciamos con un perfil 'audio' si quisiéramos ser más específicos,
  // pero el default (video) con 7.5s es seguro.
  // Podríamos optimizarlo para audio (menos buffer inicial) pero 7.5s es lo que nos dio estabilidad.
  const { bufferConfig } = useSmartBuffer();

  // Formatear tiempo
  const formatTime = useCallback((seconds) => {
    if (!seconds || isNaN(seconds)) {return '00:00';}
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    // Compatibilidad KitKat (API 19): padStart no existe
    const m = mins < 10 ? `0${mins}` : `${mins}`;
    const s = secs < 10 ? `0${secs}` : `${secs}`;

    return `${m}:${s}`;
  }, []);

  // Reset time when song changes
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
  }, [song.name]);

  // La URL ya viene completa desde la normalización en fetchSongs
  const streamUrl = song.url;

  return (
    <View style={styles.playerContainer}>
      {/* Audio invisible - audioOnly evita crear superficie de video (crash en Android 4.4) */}
      <Video
        key={streamUrl}
        ref={audioRef}
        source={{ uri: streamUrl }}
        audioOnly={true}
        paused={!isPlaying}
        onLoadStart={() => console.log('🎵 Iniciando carga de audio:', streamUrl)}
        onLoad={(data) => {
          console.log('✅ Audio cargado, duración:', data.duration);
          setDuration(data.duration);
        }}
        onProgress={(data) => setCurrentTime(data.currentTime)}
        onEnd={() => {
          onNext();
        }}
        onError={(error) => {
          console.error('❌ Error playing audio:', error);
        }}
        // Usamos la configuración inteligente (que empieza con 7.5s y escala si falla)
        bufferConfig={bufferConfig}
        style={{ height: 0, width: 0 }}
      />

      <View style={styles.playerInfo}>
        <Icon name="music-circle" size={rf(40)} color="#00F0FF" />
        <View style={styles.playerTextContainer}>
          <Text style={styles.playerTitle} numberOfLines={1}>
            {String(song.name || '').replace('.mp3', '')}
          </Text>
          <Text style={styles.playerSubtitle} numberOfLines={1}>
            {song.artist && song.artist !== 'Unknown' ? song.artist : ''}{song.album && song.album !== 'Unknown' ? ` - ${song.album}` : ''}
          </Text>
          <Text style={styles.playerTime}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Text>
        </View>
      </View>

      <View style={styles.playerControls}>
        <TouchableOpacity onPress={onPrevious} style={styles.controlButton}>
          <Icon name="skip-previous" size={rf(32)} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity onPress={onPlayPause} style={styles.playButton}>
          <Icon
            name={isPlaying ? 'pause' : 'play'}
            size={rf(36)}
            color="#fff"
          />
        </TouchableOpacity>

        <TouchableOpacity onPress={onNext} style={styles.controlButton}>
          <Icon name="skip-next" size={rf(32)} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}, (prevProps, nextProps) => {
  // Custom comparison to prevent re-renders
  return (
    prevProps.song.name === nextProps.song.name &&
    prevProps.isPlaying === nextProps.isPlaying
  );
});

const HeaderSection = memo(
  ({ hasBluetoothCapability, isConnectedBluetooth, navigation, onToggleBrightness, isDimmed }) => (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <HeaderIconButton
        icon="arrow-left"
        onPress={() => navigation.goBack()}
        iconColor="#FFFFFF"
        style={commonStyles.mr4}
      />

      <View
        style={[
          commonStyles.borderRounded,
          commonStyles.rowCenter,
          commonStyles.shadowMd,
          commonStyles.mr4,
          { backgroundColor: '#7773', flex: 1 },
        ]}>
        <Text style={{ color: '#fff', fontSize: rh(20) }}>
          {strings.music || 'Música'}
        </Text>
      </View>

      <View style={[styles.headerLogo]}>
        <Image
          source={require('../assets/images/logo.png')}
          style={styles.logoImage}
          resizeMode="center"
        />
      </View>

      {hasBluetoothCapability && (
        <HeaderIconButton
          icon={isConnectedBluetooth ? 'bluetooth-connect' : 'bluetooth'}
          onPress={() => openSettings.bluetoothSettings()}
          iconColor="#FFFFFF"
          style={commonStyles.ml4}
        />
      )}
      <HeaderIconButton
        icon="power"
        onPress={onToggleBrightness}
        iconColor={isDimmed ? '#FFD166' : '#FFFFFF'}
        style={commonStyles.ml4}
      />
    </View>
  ),
);

const styles = StyleSheet.create({
  categoriesContainer: {
    flex: 1,
    backgroundColor: '#ffffff11',
    borderRadius: rh(12),
    padding: rh(8),
  },
  categoriesList: {
    paddingHorizontal: rw(4),
  },
  categoryButton: {
    backgroundColor: '#ffffff22',
    paddingHorizontal: rw(8),
    paddingVertical: rh(6),
    borderRadius: rh(40),
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: rw(4),
    borderWidth: 1,
    borderColor: '#ffffff11',
  },
  categoryButtonActive: {
    backgroundColor: '#00F0FF33',
    borderColor: '#00F0FF',
  },
  categoryText: {
    color: '#ffffff99',
    fontSize: rf(14),
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#00F0FF',
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff11',
    borderRadius: rh(12),
    paddingHorizontal: rw(12),
    marginVertical: rh(8),
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: rf(14),
    paddingVertical: rh(8),
    paddingHorizontal: rw(8),
  },
  songsContainer: {
    flex: 1,
    backgroundColor: '#ffffff11',
    borderRadius: rh(12),
    overflow: 'hidden',
  },
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: rh(12),
    borderBottomWidth: 1,
    borderBottomColor: '#ffffff11',
    height: rh(60),
  },
  songIndex: {
    width: rw(20),
    alignItems: 'center',
    justifyContent: 'center',
  },
  songIndexText: {
    color: '#ffffff66',
    fontSize: rf(14),
    fontWeight: '600',
  },
  songInfo: {
    flex: 1,
    marginHorizontal: rw(8),
  },
  songTitle: {
    color: '#fff',
    fontSize: rf(14),
    fontWeight: '600',
    marginBottom: rh(4),
  },
  songTitleActive: {
    color: '#00F0FF',
  },
  songSize: {
    color: '#ffffff66',
    fontSize: rf(11),
  },
  emptyText: {
    color: '#ffffff66',
    fontSize: rf(14),
    marginTop: rh(12),
  },
  playerContainer: {
    flex: 1,
    backgroundColor: '#ffffff22',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...commonStyles.borderRounded,
    ...commonStyles.shadowMd,
    ...commonStyles.p4,
  },
  playerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerTextContainer: {
    flex: 1,
    marginLeft: rw(12),
  },
  playerTitle: {
    color: '#fff',
    fontSize: rf(14),
    fontWeight: '600',
    marginBottom: rh(2),
  },
  playerSubtitle: {
    color: '#ffffff66',
    fontSize: rf(11),
    marginBottom: rh(4),
  },
  playerTime: {
    color: '#ffffff99',
    fontSize: rf(11),
  },
  playerControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlButton: {
    padding: rw(8),
  },
  playButton: {
    backgroundColor: '#00F0FF33',
    borderRadius: rh(30),
    padding: rw(4),
    marginHorizontal: rw(8),
  },
  headerLogo: {
    ...commonStyles.borderRounded,
    ...commonStyles.rowCenter,
    ...commonStyles.shadowMd,
    backgroundColor: '#7774',
    height: '100%',
    flex: 1,
  },
  volumeText: {
    color: '#ffffff',
    fontSize: rf(14),
    fontWeight: '600',
    marginTop: rh(8),
  },
});
