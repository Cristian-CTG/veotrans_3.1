/* eslint-disable react/react-in-jsx-scope */
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableWithoutFeedback,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import LinearGradient from 'react-native-linear-gradient';
import { useAppStore } from '../store/appStore';
import { useBluetooth } from '../context/BluetoothContext';
import commonStyles from '../styles/commonStyle';
import { rh, rf } from '../utils/responsive';
import openSettings from 'react-native-android-open-settings';
import { strings } from '../utils/I18n';
import {
  HeaderIconButton,
  LanguageButton,
  MenuButton,
  MenuPlaceholder,
} from '../components';
import screenService from '../service/ScreenService';
import { useServer } from '../context/ServerContext';
import imageCacheService from '../utils/imageCacheService';
import configService from '../service/ConfigService';
import { SERVER_TYPES } from '../constants/serverConfig';
import DeviceInfo from 'react-native-device-info';

// Configuración de idiomas
const LANGUAGES = [{ code: 'es', label: 'ES' }, { code: 'en', label: 'EN' }];

export default function HomeScreen({ navigation }) {
  const [bg, setBg] = useState(null);
  const [banner, setBanner] = useState(null);

  const {
    isConnectedBluetooth,
    hasBluetoothCapability,
  } = useBluetooth();

  const {
    isServerHealthy,
    socketConnected,
  } = useServer();

  // 2. Obtener estado y setters del store
  const {
    language,
    themeColor,
    setLanguage,
  } = useAppStore();

  useEffect(() => {
    let isMounted = true;

    const fetchImages = async () => {
      try {
        const { bg: bgImage, banner: bannerImage } = await imageCacheService.getThemeImages(0, 0);
        if (!isMounted) {return;}
        setBg(bgImage);
        setBanner(bannerImage);
      } catch (err) {
        console.log('Error fetching images:', err);
        if (!isMounted) {return;}
        setBg(require('../assets/images/bg.png'));
        setBanner(require('../assets/images/banner.png'));
      }
    };

    fetchImages();
    return () => { isMounted = false; };
  }, []);



  const handleLanguageChange = useCallback(
    (langCode) => {
      setLanguage(langCode);
      strings.setLanguage(langCode);
    },
    [setLanguage]
  );

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={['#2f2f2f', '#4f4f4f', themeColor]}
        style={{ flex: 1 }}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        locations={[0, 0.5, 1]}
      >
        <Text style={[commonStyles.textSemiBold, { position: 'absolute', top: 0, left: 10, color: '#ffffff', fontSize: rf(10) }]}>{DeviceInfo.getVersion()}</Text>
        <View style={[commonStyles.absoluteFill, commonStyles.p8]}>
          <View style={[commonStyles.pb8, { flex: 12, flexDirection: 'row' }]}>
            {/* Usar isConfigured del store */}
            <HeaderSection
              hasBluetoothCapability={hasBluetoothCapability}
              language={language}
              handleLanguageChange={handleLanguageChange}
              navigation={navigation}
              isServerHealthy={isServerHealthy}
              socketConnected={socketConnected}
              isConnectedBluetooth={isConnectedBluetooth}
            />
          </View>
          <View style={[commonStyles.pt8, { flex: 88 }]}>
            <TouchableWithoutFeedback onPress={() => screenService.setPresentationMode()}>
              <View style={{ flex: 1 }}>
                <View style={[commonStyles.mb8, { flex: 75, flexDirection: 'row' }]}>
                  <View style={[commonStyles.pr4, { flex: 45 }]}>
                    <View
                      style={[
                        commonStyles.borderRounded,
                        commonStyles.columnCenter,
                        commonStyles.shadowMd,
                        { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                      ]}
                    >
                      <FastImage
                        source={bg || require('../assets/images/bg.png')}
                        style={{ flex: 1, width: '100%' }}
                        resizeMode={FastImage.resizeMode.cover}
                      />
                    </View>
                  </View>
                  <View style={{ flex: 55, flexDirection: 'row' }}>
                    <MainMenu navigation={navigation} />
                  </View>
                </View>

                {/* Menú principal */}
                <View style={[commonStyles.pt8, { flex: 25, flexDirection: 'row' }]}>
                  <View
                    style={[
                      commonStyles.borderRounded,
                      commonStyles.shadowMd,
                      { backgroundColor: '#7773', flex: 1, overflow: 'hidden' },
                    ]}
                  >
                    <FastImage
                      source={banner || require('../assets/images/banner.png')}
                      style={{ flex: 1, width: '100%' }}
                      resizeMode={FastImage.resizeMode.stretch}
                    />
                  </View>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

const MainMenu = memo(({ navigation }) => {
  const { isBerlina, language } = useAppStore();

  const videosButtonText = useMemo(() => {
    return isBerlina ? strings.berlinas : strings.about;
  }, [isBerlina, language]);

  const handleNavigate = useCallback((screen) => navigation.navigate(screen), [
    navigation,
  ]);

  return (
    <View
      style={[
        commonStyles.borderRounded,
        commonStyles.column,
        commonStyles.shadowMd,
        commonStyles.p8,
        { backgroundColor: '#7773', flex: 1 },
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          <View style={[commonStyles.mb8, { flex: 1, flexDirection: 'row' }]}>
            <MenuButton
              icon="movie-outline"
              label={strings.movies}
              onPress={() => handleNavigate('Movies')}
            />
            <MenuPlaceholder style={commonStyles.mx4} />
            <MenuButton
              icon="video"
              label={videosButtonText}
              onPress={() => handleNavigate('About')}
            />
          </View>

          <View style={{ flex: 1, flexDirection: 'row' }}>
            <MenuPlaceholder />
            <MenuButton
              icon="music"
              label={strings.music}
              onPress={() => handleNavigate('Music')}
              style={commonStyles.mx4}
            />
            <MenuPlaceholder />
          </View>
        </View>
      </View>
    </View>
  );
});

const HeaderSection = memo(
  ({
    hasBluetoothCapability,
    language,
    handleLanguageChange,
    navigation,
    isConnectedBluetooth,
    isServerHealthy,
    socketConnected,
  }) => (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={styles.headerLogo}>
        <Image
          source={require('../assets/images/logo.png')}
          style={styles.logoImage}
          resizeMode="center"
        />
      </View>
      <View
        style={[
          commonStyles.borderRounded,
          commonStyles.row,
          commonStyles.shadowMd,
          commonStyles.mx4,
          { height: '100%', overflow: 'hidden' },
        ]}
      >
        {LANGUAGES.map((lang) => (
          <LanguageButton
            key={lang.code}
            code={lang.code}
            label={lang.label}
            isActive={language === lang.code}
            onPress={handleLanguageChange}
          />
        ))}
      </View>

      <HeaderIconButton
        icon="power"
        onPress={async () => {
          await screenService.suspend();
        }}
        iconColor="#FFFFFF"
        style={commonStyles.mr4}
      />

      {hasBluetoothCapability && (
        <HeaderIconButton
          icon={isConnectedBluetooth ? 'bluetooth-connect' : 'bluetooth'}
          onPress={() => openSettings.bluetoothSettings()}
          iconColor="#FFFFFF"
          style={commonStyles.mr4}
        />
      )}
      {configService.getActiveServerType() === SERVER_TYPES.CUSTOM && (
        <>
          <HeaderIconButton
            icon={isServerHealthy ? 'server' : 'server-off'}
            disabled={true}
            iconColor={isServerHealthy ? '#4af' : '#f44'}
            style={commonStyles.mr4}
          />
          <HeaderIconButton
            icon={socketConnected ? 'lan-connect' : 'lan-disconnect'}
            disabled={true}
            iconColor={socketConnected ? '#4af' : '#f44'}
            style={commonStyles.mr4}
          />
        </>
      )}
      <HeaderIconButton
        icon="cog"
        onPress={() => navigation.navigate('Lock')}
        iconColor="#FFFFFF"
      />
    </View>
  )
);

const styles = StyleSheet.create({
  // ... estilos existentes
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
  serverIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff18',
    paddingHorizontal: rh(12),
    paddingVertical: rh(6),
    borderRadius: rh(8),
    marginRight: rh(8),
  },
  serverIndicatorText: {
    color: '#fff',
    fontSize: rh(12),
    fontWeight: '600',
  },
});
