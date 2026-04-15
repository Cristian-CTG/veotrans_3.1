import { View, Text } from 'react-native'
import React from 'react'
import VideoPlayer from '../components/VideoPlayer';
import commonStyles from '../styles/commonStyle';
import api from "../utils/api";
import SERVER from '../constants/server';

export default function VideoScreen({ navigation, route }) {
  const { category, url } = route.params;

  // Construir la URL completa si es necesario
  const videoUrl = url.startsWith('http') ? url : `${api.BASE_URL}${url}`;

  return (
    <View style={[commonStyles.container, commonStyles.absoluteFill]}>
      <VideoPlayer
        source={{ uri: videoUrl }}
        resizeMode="cover"
        onPressBack={() => navigation.goBack()}
        autoPlay={true}
        showControls={true}
        contentId={url ? url.split('/').pop() : 'video'}
        contentType="short_video"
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