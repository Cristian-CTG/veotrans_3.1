import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import screenService from '../service/ScreenService';
import { HeaderIconButton } from '../components';
import LinearGradient from 'react-native-linear-gradient';
import { useAppStore } from '../store/appStore';
import commonStyles from '../styles/commonStyle';
import { useBluetooth } from '../context/BluetoothContext';
import { rh } from '../utils/responsive';
import openSettings from 'react-native-android-open-settings';
import { strings } from '../utils/I18n';
import api from "../utils/api";
import SERVER from '../constants/server';
import configService from '../service/ConfigService';

export default function AboutScreen({ navigation }) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const {
    isConnectedBluetooth,
    deviceName,
    hasBluetoothCapability,
    checkBluetoothStatus,
  } = useBluetooth();

  const {
    plate,
    seatNumber,
    language,
    themeColor,
    isBerlina,
    isConfigured,
    setBerlina,
    setLanguage,
    setThemeColor,
    setPlate,
    setSeatNumber,
  } = useAppStore();

  useEffect(() => {
    let isMounted = true;

    const fetchVideos = async () => {
      try {
        setLoading(true);
        setError(null);

        const activeServer = configService.getActiveServerType();
        const { SERVER_TYPES } = require('../constants/serverConfig');

        console.log('🎬 AboutScreen: Fetching videos for server type:', activeServer);

        let data;
        if (activeServer === SERVER_TYPES.LTIME) {
          const response = await api.post('adsList', {});
          if (!isMounted) return;

          let parsed = response;
          if (typeof response === 'string') {
            try { parsed = JSON.parse(response); } catch (e) { console.warn('JSON Parse Error:', e); }
          }
          data = parsed?.data || parsed || [];
        } else {
          // VEO: usar endpoint de temas
          const timestamp = new Date().getTime();
          const response = await api.get('themes', { dir: 'videos', _t: timestamp });
          if (!isMounted) return;
          data = response;
        }

        const normalized = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : [];
        setVideos(normalized);
      } catch (err) {
        console.warn('Error fetching videos:', err);
        if (isMounted) setError(strings.genericError || 'No se pudieron cargar los videos.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchVideos();
    return () => { isMounted = false; };
  }, [navigation]);

  const safeGridData = useMemo(() => {
    const source = Array.isArray(videos) ? videos : [];
    const activeServerId = configService.getActiveServerType();
    const { SERVER_TYPES } = require('../constants/serverConfig');
    const baseUrl = configService.getBaseUrl();

    return source
      .filter(Boolean)
      .map(item => {
        let streamUrl = '';
        let thumbnailUrl = '';
        let title = item.name || item.title || item.basename || item.filename;

        if (activeServerId === SERVER_TYPES.LTIME) {
          // LTIME: usar dirname y basename
          const dir = item.dirname || '';
          const file = item.basename || '';
          const encodedFile = encodeURIComponent(file);

          streamUrl = `${baseUrl}${dir}/${encodedFile}`;
          thumbnailUrl = item.coverpath ? `${baseUrl}${encodeURIComponent(item.coverpath)}` : null;
        } else {
          // VEO: usar campos estándar
          const cleanStream = (item?.streamUrl || '').startsWith('/') ? item.streamUrl.substring(1) : item?.streamUrl || '';
          const cleanThumb = (item?.thumbnail || '').startsWith('/') ? item.thumbnail.substring(1) : item?.thumbnail || '';

          streamUrl = cleanStream ? `${baseUrl}/api/${cleanStream}` : null;
          thumbnailUrl = cleanThumb ? `${baseUrl}/api/${cleanThumb}` : null;

          // Si no hay streamUrl pero hay url (formato antiguo/alternativo)
          if (!streamUrl && item.url) {
            const cleanUrl = item.url.startsWith('/') ? item.url.substring(1) : item.url;
            streamUrl = `${baseUrl}/api/${cleanUrl}`;
          }
        }

        return {
          ...item,
          title,
          thumbnailUrl,
          streamUrl,
        };
      });
  }, [videos]);
  const hasContent = safeGridData.length > 0;

  const handleVideoPress = useCallback(
    (url) => {
      navigation.navigate('Video', { url });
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
            ]}>
            {loading ? (
              <View style={[commonStyles.columnCenter, { flex: 1 }]}>
                <ActivityIndicator size="large" color="#fff" />
              </View>
            ) : hasContent ? (
              <ScrollView
                style={{ flex: 1, width: '100%' }}
                contentContainerStyle={styles.gridContainer}>
                {safeGridData.map((item, index) => (
                  <View
                    key={item?.name || `${item?.title ?? 'item'}-${index}`}
                    style={styles.gridItem}>
                    <VideoTitle
                      item={item}
                      onPress={() => handleVideoPress(item.streamUrl)}
                    />
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View
                style={[
                  commonStyles.columnCenter,
                  { flex: 1, paddingHorizontal: rh(16) },
                ]}>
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

const VideoTitle = ({ item, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.movieTile}
      activeOpacity={0.8}
      onPress={onPress}>
      <View style={styles.movieImageWrapper}>
        <Image
          source={
            item.thumbnailUrl
              ? { uri: item.thumbnailUrl }
              : require('../assets/images/video_bg.png')
          }
          style={styles.movieImage}
          resizeMode="stretch"
        />
      </View>
      <View style={styles.movieInfo}>
        <Text numberOfLines={1} style={styles.movieTitle}>
          {item.name || item.filename}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const HeaderSection = memo(
  ({ hasBluetoothCapability, isConnectedBluetooth, navigation }) => {
    const { isBerlina, language } = useAppStore();

    const title = useMemo(() => {
      return isBerlina ? strings.berlinas : strings.about;
    }, [isBerlina, language]);

    return (
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <HeaderIconButton
          icon="arrow-left"
          onPress={() => navigation.goBack()}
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
            {title || 'Nosotros'}
          </Text>
        </View>

        <View style={[styles.headerLogo, commonStyles.mr4]}>
          <Image
            source={require('../assets/images/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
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
    );
  },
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
