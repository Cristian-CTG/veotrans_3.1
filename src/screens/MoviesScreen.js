import { View, Text, Image, StyleSheet } from 'react-native';
import FastImage from 'react-native-fast-image';
import React, { memo, useCallback, useEffect, useState } from 'react';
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
import imageCacheService from '../utils/imageCacheService';

// Categorías de películas
const MOVIE_CATEGORIES = [
  {
    id: 'DRAMA',
    type: 'D',
    label: 'DRAMA',
    icon: 'drama-masks',
    color: '#00336633',
  },
  {
    id: 'FICCION',
    type: 'F',
    label: 'FICCION',
    icon: 'rocket-launch',
    color: '#00FFFF33',
  },
  {
    id: 'DOCUMENTAL',
    type: 'H',
    label: 'DOCUMENTAL',
    icon: 'video-vintage',
    color: '#11111133',
  },
  {
    id: 'ACCION',
    type: 'A',
    label: 'ACCION',
    icon: 'bomb',
    color: '#CC000033',
  },
  {
    id: 'COMEDIA',
    type: 'C',
    label: 'COMEDIA',
    icon: 'emoticon-excited',
    color: '#FFD70033',
  },
  {
    id: 'AVENTURA',
    type: 'B',
    label: 'AVENTURA',
    icon: 'map',
    color: '#228B2233',
  },
  {
    id: 'ANIMACION',
    type: 'G',
    label: 'ANIMACION',
    icon: 'robot',
    color: '#FF7F5033',
  },
  {
    id: 'ROMANCE',
    type: 'E',
    label: 'ROMANCE',
    icon: 'heart',
    color: '#FFC0CB33',
  },
];

export default function MoviesScreen({ navigation }) {
  const [bg, setBg] = useState(null);
  const [banner, setBanner] = useState(null);

  const {
    isConnectedBluetooth,
    hasBluetoothCapability,
  } = useBluetooth();

  const {
    themeColor,
  } = useAppStore();

  useEffect(() => {
    let isMounted = true;

    const fetchImages = async () => {
      try {
        const { bg: bgImage, banner: bannerImage } = await imageCacheService.getThemeImages(2, 0);
        if (!isMounted) return;
        setBg(bgImage);
        setBanner(bannerImage);
      } catch (err) {
        console.log("Error fetching images:", err);
        if (!isMounted) return;
        setBg(require("../assets/images/bg.png"));
        setBanner(require("../assets/images/banner.png"));
      }
    };

    fetchImages();
    return () => { isMounted = false; };
  }, []);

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
          <View style={[commonStyles.mb8, { flex: 75, flexDirection: 'row' }]}>
            <View style={[commonStyles.pr4, { flex: 55 }]}>
              <MainCategories navigation={navigation} />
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

const HeaderSection = memo(
  ({ hasBluetoothCapability, isConnectedBluetooth, navigation }) => (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <HeaderIconButton
        icon="arrow-left"
        onPress={() => navigation.replace('Home')}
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
          {strings.movies || 'Películas'}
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

const MainCategories = memo(({ navigation }) => {
  const handleCategoryPress = useCallback(
    (category, type) => {
      navigation.navigate('MoviesOf', { category, type });
    },
    [navigation],
  );

  return (
    <View
      style={[
        commonStyles.borderRounded,
        commonStyles.column,
        commonStyles.shadowMd,
        commonStyles.p8,
        { backgroundColor: '#7773', flex: 1 },
      ]}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {/* Fila 1: Drama, Ficción, Documental */}
          <View style={[commonStyles.mb8, { flex: 1, flexDirection: 'row' }]}>
            {MOVIE_CATEGORIES.slice(0, 3).map((cat, idx) => (
              <CategoryButton
                key={cat.id}
                category={cat}
                onPress={handleCategoryPress}
                hasMargin={idx < 2}
              />
            ))}
          </View>

          {/* Fila 2: Acción, Comedia */}
          <View style={[commonStyles.mb8, { flex: 1, flexDirection: 'row' }]}>
            {MOVIE_CATEGORIES.slice(3, 5).map((cat, idx) => (
              <CategoryButton
                key={cat.id}
                category={cat}
                onPress={handleCategoryPress}
                hasMargin={idx === 0}
              />
            ))}
          </View>

          {/* Fila 3: Aventura, Animación, Romance */}
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {MOVIE_CATEGORIES.slice(5, 8).map((cat, idx) => (
              <CategoryButton
                key={cat.id}
                category={cat}
                onPress={handleCategoryPress}
                hasMargin={idx < 2}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
});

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
});
