import {
  View,
  Text,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import React, { memo, useCallback, useEffect, useMemo, useState, useRef } from 'react';
import screenService from '../service/ScreenService';
import { HeaderIconButton } from '../components';
import LinearGradient from 'react-native-linear-gradient';
import { useAppStore } from '../store/appStore';
import commonStyles from '../styles/commonStyle';
import { useBluetooth } from '../context/BluetoothContext';
import { rh } from '../utils/responsive';
import openSettings from 'react-native-android-open-settings';
import { strings } from '../utils/I18n';
import CategoryButton from '../components/CategoryButton';
import api from "../utils/api";
import configService from '../service/ConfigService';
import SERVER from '../constants/server';

export default function MovieOfScreen({ navigation, route }) {
  const { category, type } = route.params;
  const {
    isConnectedBluetooth,
    deviceName,
    hasBluetoothCapability,
    checkBluetoothStatus,
  } = useBluetooth();

  const { themeColor } = useAppStore();

  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const fetchCategoryMovies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Determinar el método HTTP según el servidor
      const method = configService.getMethod('movieList');
      const params = { category: type };

      console.log('🎬 Fetching movies:', { method, params, type, endpoint: 'movieList' });

      let data;
      if (method === 'POST') {
        // LTIME usa POST con category en el body
        const response = await api.post('movieList', params);

        let parsed = response;
        if (typeof response === 'string') {
          try { parsed = JSON.parse(response); } catch (e) { console.warn('JSON Parse Error:', e); }
        }
        data = parsed?.data || parsed || [];
      } else {
        // VEO usa GET con category como query param
        console.log('📤 VEO GET to movieList with params:', params);
        const response = await api.get('movieList', params);

        let parsed = response;
        if (typeof response === 'string') {
          try { parsed = JSON.parse(response); } catch (e) { console.warn('JSON Parse Error:', e); }
        }
        data = Array.isArray(parsed) ? parsed : (parsed?.items || parsed?.data || []);
      }

      console.log('📥 Raw data items count:', Array.isArray(data) ? data.length : 'not an array');

      if (!isMounted.current) return;

      // Helper para formatear duración
      const formatDuration = (d) => {
        if (!d) return null;
        if (typeof d === 'string') return d;
        const mins = Math.floor(d / 60);
        const secs = d % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
      };

      // Helper para construir URL
      const buildUrl = (path) => {
        if (!path) return null;
        if (path.startsWith('http')) return path;

        const baseUrl = api.BASE_URL || '';
        const activeServer = configService.getActiveServerType();
        const { SERVER_TYPES } = require('../constants/serverConfig');

        // Para VEO (CUSTOM), inyectar /api
        const prefix = activeServer === SERVER_TYPES.CUSTOM ? '/api' : '';
        const cleanPath = path.startsWith('/') ? path : `/${path}`;

        return `${baseUrl}${prefix}${cleanPath}`;
      };

      // Normalizar
      const normalized = (Array.isArray(data) ? data : []).map((item, idx) => {
        const coverUrl = buildUrl(item.coverpath || item.thumbnail);
        const videoUrl = buildUrl(item.pathurl || item.streamUrl);

        if (idx === 0) {
          console.log('🎬 First normalized item:', {
            title: item.name || item.title || item.filename,
            poster: coverUrl,
            stream: videoUrl
          });
        }

        return {
          id: item.id || item._id || `${idx}`,
          title: item.name || item.title || item.filename,
          poster: coverUrl,
          thumbnail: coverUrl,
          streamUrl: videoUrl,
          duration: item.filetime || item.durationSeconds || item.duration,
          durationHuman: formatDuration(item.filetime || item.durationHuman || item.durationSeconds || item.duration),
          category: item.category,
        };
      });

      console.log(`✅ Normalized ${normalized.length} movies for server: ${configService.getActiveServerType()}`);

      if (isMounted.current) {
        setMovies(normalized);
        setLoading(false);
      }
    } catch (err) {
      console.warn('Error fetching movies:', err);
      setError(strings.genericError || 'No se pudieron cargar las películas.');
      setMovies([]);
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  }, [type]);

  useEffect(() => {
    fetchCategoryMovies();
  }, [fetchCategoryMovies]);

  const safeGridData = useMemo(() => {
    const source = Array.isArray(movies) ? movies : [];
    return source
      .filter(Boolean)
      .map(item => ({
        ...item,
        thumbnailUrl: item?.thumbnail || null,
        streamUrl: item?.streamUrl || null,
      }));
  }, [movies]);
  const hasContent = safeGridData.length > 0;

  const handleMoviePress = useCallback(
    (url, type) => {
      navigation.navigate('Ad', { url, type, category });
    },
    [navigation],
  );


  return (
    <LinearGradient
      colors={['#2f2f2f', '#4f4f4f', themeColor]} // Array of colors for the gradient
      style={{ flex: 1 }} // Style for the gradient container
      start={{ x: 0, y: 0 }} // Optional: Start point of the gradient (top-left by default)
      end={{ x: 0, y: 1 }} // Optional: End point of the gradient (bottom-right by default)
      locations={[0, 0.5, 1]} // Optional: Defines color-stop locations as a percentage
    >
      <View style={[commonStyles.absoluteFill, commonStyles.p8]}>
        <View style={[commonStyles.pb8, { flex: 12, flexDirection: 'row' }]}>
          <HeaderSection
            hasBluetoothCapability={hasBluetoothCapability}
            navigation={navigation}
            category={category}
            isConnectedBluetooth={isConnectedBluetooth}
          />
        </View>
        <View style={[commonStyles.pt8, { flex: 88 }]}>
          <View
            style={[
              commonStyles.borderRounded,
              commonStyles.column,
              commonStyles.shadowMd,
              { backgroundColor: '#7773', flex: 1 },
            ]}
          >
            {loading ? (
              <View style={[commonStyles.columnCenter, { flex: 1 }]}>
                <ActivityIndicator size="large" color="#fff" />
              </View>
            ) : hasContent ? (
              <ScrollView
                style={{ flex: 1, width: '100%' }}
                contentContainerStyle={styles.gridContainer}
              >
                {safeGridData.map((item, index) => (
                  <View
                    key={item?.filename || `${item?.title ?? 'item'}-${index}`}
                    style={styles.gridItem}
                  >
                    <MovieTile item={item} onPress={() => handleMoviePress(item.streamUrl, type)} />
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View style={[commonStyles.columnCenter, { flex: 1, paddingHorizontal: rh(16) }]}>
                <Text style={{ color: '#fff', textAlign: 'center' }}>
                  {error || strings.emptyList || 'No hay contenido disponible.'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

const MovieTile = ({ item, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.movieTile}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={styles.movieImageWrapper}>

        <FastImage
          source={item.thumbnail ? { uri: item.thumbnail } : require('../assets/images/default(1).png')}
          style={styles.movieImage}
          resizeMode={FastImage.resizeMode.stretch}
          onError={(error) => {
            console.log('❌ Image load error for:', item.thumbnail);
            console.log('Error:', error.nativeEvent);
          }}
          onLoad={() => {
            console.log('✅ Image loaded:', item.thumbnail);
          }}
        />
      </View>
      <View style={styles.movieInfo}>
        <Text numberOfLines={1} style={styles.movieTitle}>
          {item.title || item.filename}
        </Text>
        <Text style={styles.movieMeta}>
          {item.durationHuman || '--'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const HeaderSection = memo(
  ({ hasBluetoothCapability, category, isConnectedBluetooth, navigation }) => (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <HeaderIconButton
        icon="arrow-left"
        onPress={() => navigation.navigate('Movies')}
        iconColor="#FFFFFF"
        style={commonStyles.mr4}
      />

      {/* Título */}
      <View
        style={[
          commonStyles.borderRounded,
          commonStyles.rowCenter,
          commonStyles.shadowMd,
          commonStyles.mr4,
          { backgroundColor: '#7773', flex: 1 },
        ]}>
        <Text style={{ color: '#fff', fontSize: rh(20) }}>
          {strings.moviesOf || 'Musica'} {category}
        </Text>
      </View>

      <View style={[styles.headerLogo, commonStyles.mr4]}>
        <Image
          source={require("../assets/images/logo.png")}
          style={styles.logoImage}
          resizeMode="center"
        />
      </View>

      {hasBluetoothCapability && (
        <HeaderIconButton
          icon={isConnectedBluetooth ? 'bluetooth-connect' : 'bluetooth'}
          onPress={() => openSettings.bluetoothSettings()}
          iconColor="#FFFFFF"
        />
      )}
    </View>
  ),
);

const styles = StyleSheet.create({
  // ... estilos existentes
  movieTile: {
    backgroundColor: '#ffffff18',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ffffff15',
  },
  gridContainer: {
    padding: rh(16),
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48%',
    marginBottom: rh(12),
  },
  movieImageWrapper: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#333',
  },
  movieImage: {
    width: '100%',
    height: '100%',
  },
  movieFallbackText: {
    color: '#ffffffaa',
    fontSize: rh(12),
  },
  movieInfo: {
    paddingVertical: rh(8),
    paddingHorizontal: rh(12),
  },
  movieTitle: {
    color: '#fff',
    fontSize: rh(14),
    fontWeight: '600',
  },
  movieMeta: {
    color: '#ffffffaa',
    fontSize: rh(12),
    marginTop: rh(2),
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: rh(20),
    fontWeight: 'bold',
    marginBottom: 16,
  },
  textInput: {
    backgroundColor: '#333',
    color: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: rh(16),
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
  },
  modalButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelText: {
    color: '#999',
    fontSize: rh(16),
  },
  confirmText: {
    color: '#4af',
    fontSize: rh(16),
    fontWeight: 'bold',
  },
  card: {
    ...commonStyles.borderRounded,
    ...commonStyles.column,
    ...commonStyles.shadowMd,
    ...commonStyles.p4,
    backgroundColor: '#7774',
  },
  innerCard: {
    ...commonStyles.borderRounded,
    ...commonStyles.column,
    ...commonStyles.shadowMd,
    ...commonStyles.p8,
    backgroundColor: '#7774',
    flex: 1,
  },
  cardTitle: {
    ...commonStyles.textBold,
    ...commonStyles.ml4,
    color: '#ffffff',
    fontSize: rh(18),
  },
  valueButton: {
    ...commonStyles.borderRounded,
    ...commonStyles.p4,
    backgroundColor: '#7774',
    flex: 1,
  },
  valueText: {
    textAlignVertical: 'center',
    fontSize: rh(12),
  },
  sectionTitle: {
    ...commonStyles.textBold,
    ...commonStyles.ml4,
    color: '#ffffff',
    fontSize: rh(24),
  },
  berlinaToggle: {
    ...commonStyles.rowCenter,
    height: rh(30),
    aspectRatio: 1,
    borderRadius: 8,
  },
  berlinaText: {
    ...commonStyles.textBold,
    ...commonStyles.ml4,
    color: '#ffffff',
    fontSize: rh(24),
  },
  headerLogo: {
    ...commonStyles.borderRounded,
    ...commonStyles.rowCenter,
    ...commonStyles.shadowMd,
    backgroundColor: '#7774',
    height: '100%',
    flex: 1,
  },
  logoImage: {
    height: '70%',
    aspectRatio: 9 / 2,
  },
});
