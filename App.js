import React, { useEffect, useRef, useState } from 'react';
import { StatusBar, AppState } from 'react-native';
import AppNavigation from './src/navigation';
import SplashScreen from 'react-native-splash-screen';
import { BluetoothProvider } from './src/context/BluetoothContext';
import screenService from './src/service/ScreenService';
import { useAppStore } from './src/store/appStore';
import { ServerProvider } from './src/context/ServerContext';
import imageCacheService from './src/utils/imageCacheService';
import configService from './src/service/ConfigService';

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const appState = useRef(AppState.currentState);
  const _checkConfig = useAppStore(state => state._checkConfig);

  useEffect(() => {
    const boot = async () => {
      try {
        // 0. Inicializar ConfigService (PRIMERO - define servidor activo)
        await configService.initialize();
        console.log('App: Server configured:', configService.getCurrentConfig().name);

        // 1. Limpiar caché de imágenes (Sesión nueva)
        await imageCacheService.clearCache();

        // 2. Inicializar ScreenService (Verifica estados actuales)
        await screenService.initialize();

        // 3. Solicitar permisos críticos de control de pantalla si no están concedidos
        console.log("App: Requesting screen control permissions...");
        await screenService.requestAllPermissions();

        // 3.1 Forzar modo inmersivo (Fullscreen)
        await screenService.setImmersiveMode(true);

        // 4. Cargar configuración persistente (Manual - Seguro para Android 4.4)
        // Delay initialization to ensure the app is fully stable and idle
        const initTimer = setTimeout(async () => {
          console.log('App: Restoration delay finished, starting storage init...');
          await useAppStore.getState().initializeFromStorage();
          await _checkConfig();
        }, 10000);

        // Mark as ready before hiding splash screen
        setIsReady(true);

        // 5. Configurar modo presentación o al menos bloquear recursos críticos
        const permissions = await screenService.checkPermissions();
        
        // REQUERIMIENTO: Quitar suspensión automática (Infinity Timeout)
        if (permissions?.writeSettings) {
          console.log("App: Disabling auto-sleep (Never Sleep Policy)");
          await screenService.disableAutoSleep();
          await screenService.setWifiNeverSleep();
          await screenService.setPresentationMode();
        } else {
          // Si no hay permisos de ajustes, al menos bloquear WiFi y CPU (no requieren permiso especial en Android Antiguo)
          console.log("App: writeSettings missing, just locking WiFi and CPU");
          await screenService.keepAwake("partial");
          await screenService.keepWifiActive();
        }

        // 6. Ocultar Splash Screen
        SplashScreen.hide();
      } catch (error) {
        console.error("App: Error during boot sequence", error);
        // Even on error, we should probably let the app try to render or show error screen
        setIsReady(true);
        SplashScreen.hide();
      }
    };

    boot();

    // Restaurar configuración cuando la app vuelva al primer plano
    const handleAppStateChange = (nextAppState) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // Evitar reactivación automática si el usuario apagó la pantalla intencionalmente
        if (!screenService.isManuallySuspended()) {
          console.log('App has come to the foreground, restoring screen settings...');
          screenService.setPresentationMode();
        } else {
          console.log('App active but suspended manually. Ignoring auto-wake.');
          // Forzar oscuridad si el OS nos despertó sin permiso
          screenService.setBrightnessPercentage(0);
        }
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      if (subscription?.remove) {
        subscription.remove();
      } else {
        AppState.removeEventListener('change', handleAppStateChange);
      }
    };
  }, []);

  if (!isReady) {
    return null; // Or a custom loading component if Splash Screen isn't enough
  }

  return (
    <>
      <StatusBar hidden />
      <ServerProvider>
        <BluetoothProvider>
          <AppNavigation />
        </BluetoothProvider>
      </ServerProvider>


    </>
  );
}
