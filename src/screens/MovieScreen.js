import { View } from 'react-native';
import React, { useMemo } from 'react';
import commonStyles from '../styles/commonStyle';
import VideoPlayer from '../components/VideoPlayer';
import api from "../utils/api";
import configService from '../service/ConfigService';
// import SERVER from '../constants/server'; 

export default function MovieScreen({ navigation, route }) {
  const { type, url, category } = route.params;

  // Construir la URL completa si es necesario
  const activeServer = configService.getActiveServerType();
  const { SERVER_TYPES } = require('../constants/serverConfig');
  const prefix = activeServer === SERVER_TYPES.CUSTOM ? '/api' : '';

  const videoUrl = (url && url.startsWith('http')) ? url : `${api.BASE_URL}${prefix}${url || ''}`;

  console.log('MovieScreen: Playing URL:', videoUrl);

  return (
    <View style={[commonStyles.container, commonStyles.absoluteFill]}>
      <VideoPlayer
        source={{ uri: videoUrl, type: 'mp4' }}
        resizeMode="cover"
        onPressBack={() => navigation.navigate('Movies', { category, type })}
        autoPlay={true}
        showControls={true}
        contentId={url ? url.split('/').pop() : 'video'}
        contentType="movie"
        onEnd={() => {
          // Opcional: navegar de vuelta o mostrar mensaje
          console.log('Video terminado');
        }}
        onError={(error) => {
          console.error('Error al reproducir video:', error);
        }}
      />
    </View>
  );
}
