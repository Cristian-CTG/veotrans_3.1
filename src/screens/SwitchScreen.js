import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import React, { useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { strings } from '../utils/I18n';
import commonStyles from '../styles/commonStyle';

import configService from '../service/ConfigService';
import { SERVER_TYPES } from '../constants/serverConfig';
import { useState } from 'react';

export default function SwitchScreen({ navigation }) {
  const { isConfigured, isHydrated } = useAppStore();
  const [statusText, setStatusText] = useState(strings.loading);

  useEffect(() => {
  let isMounted = true;

  const init = async () => {
    // 🛑 NO hacer nada hasta que cargue storage
    if (!isHydrated) return;

    if (!isConfigured) {
      if (isMounted) navigation.replace('Setup');
      return;
    }

    const activeServerId = configService.getActiveServerType();

    if (activeServerId === SERVER_TYPES.CUSTOM) {
      setStatusText("Conectando con Servidor VeoTrans...");

      const startTime = Date.now();
      const MAX_WAIT = 120000;

      while (Date.now() - startTime < MAX_WAIT) {
        try {
          const isConnected = await configService.validateServerConnection(activeServerId);
          if (isConnected) break;
        } catch (e) {}

        await new Promise(r => setTimeout(r, 2000));
        if (!isMounted) return;
      }

      if (isMounted) navigation.replace('Welcome');

    } else {
      setTimeout(() => {
        if (isMounted) navigation.replace('Welcome');
      }, 3000);
    }
  };

  init();

  return () => { isMounted = false; };
}, [isConfigured, isHydrated, navigation]); // 👈 IMPORTANTE
  return (
    <View style={[
      commonStyles.absoluteFill,
      commonStyles.columnCenter,
      { backgroundColor: '#2F2F2F' }]}>
      <ActivityIndicator size="large" color="#007AFF" />
      <Text style={[{ color: "#FFFFFF", marginTop: 20 }, commonStyles.textSemiBold]}>{statusText}</Text>
    </View>
  );
}

