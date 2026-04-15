import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  TextInput,
  Alert,
} from "react-native";
import React, { memo, useCallback, useMemo, useState } from "react";
import LinearGradient from "react-native-linear-gradient";
import commonStyles from "../styles/commonStyle";
import { rh } from "../utils/responsive";
import HeaderIconButton from "../components/HeaderIconButton";
import IconButtonFlex from "../components/IconButtonFlex";
import ThemeButton from "../components/ThemeButton";
import { useAppStore } from "../store/appStore";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import openSettings from 'react-native-android-open-settings';
import { useBluetooth } from "../context/BluetoothContext";
import configService from '../service/ConfigService';
import updateService from '../service/UpdateService';
import usbService from '../service/UsbService';
import UpdateProgressModal from '../components/UpdateProgressModal';
import { SERVER_TYPES } from '../constants/serverConfig';
import api from '../utils/api';

const THEMES = {
  BLUE: "#035096",
  GREEN: "#287233",
  ORANGE: "#ff8000",
  GRAY: "#8a9597",
};

export default function SetupScreen({ navigation }) {
  const { isConnectedBluetooth, deviceName, hasBluetoothCapability, checkBluetoothStatus } = useBluetooth();

  const {
    plate,
    seatNumber,
    themeColor,
    isBerlina,
    isConfigured,
    setBerlina,
    setThemeColor,
    setPlate,
    setSeatNumber,
  } = useAppStore();

  const settings = {
    plate,
    seatNumber,
    themeColor,
    isBerlina,
  };

  const [promptVisible, setPromptVisible] = useState(false);
  const [promptValue, setPromptValue] = useState("");
  const [promptType, setPromptType] = useState("");

  const [activeServer, setActiveServer] = useState(configService.getActiveServerType());
  const [customHost, setCustomHost] = useState(configService.getCurrentConfig().host);
  const [customPort, setCustomPort] = useState(configService.getCurrentConfig().port);

  const [isUpdating, setIsUpdating] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updateStatus, setUpdateStatus] = useState('');
  const [isChangingServer, setIsChangingServer] = useState(false);

  const handleBerlinaToggle = () => {
    setBerlina(!isBerlina);
    setThemeColor(THEMES.GREEN);
  };

  const handleThemeChange = (color) => {
    setThemeColor(color);
    setBerlina(false);
  };

  const PROMPT_TYPES = {
    SEAT: "SEAT",
    PLATE: "PLATE",
  };

  const modalConfig = useMemo(
    () => ({
      title:
        promptType === PROMPT_TYPES.SEAT
          ? "Número de Asiento"
          : "Placa del Bus",
      placeholder: promptType === PROMPT_TYPES.SEAT ? "Ej: A23" : "Ej: ABC-123",
      autoCapitalize: promptType === PROMPT_TYPES.PLATE ? "characters" : "none",
      maxLength: promptType === PROMPT_TYPES.SEAT ? 3 : 10,
    }),
    [promptType]
  );

  const handlePromptOpen = useCallback(
    (type) => {
      setPromptType(type);
      setPromptValue(
        type === PROMPT_TYPES.SEAT ? settings.seat || "" : settings.plate || ""
      );
      setPromptVisible(true);
    },
    [settings.seat, settings.plate]
  );

  const handlePromptClose = useCallback(() => {
    setPromptVisible(false);
    setPromptValue("");
    setPromptType("");
  }, []);

  const handlePromptSave = useCallback(async () => {
    if (promptType === PROMPT_TYPES.SEAT) {
      if (!promptValue) {
        handlePromptClose();
        return;
      }

      try {
        await api.get('checkSeat', { id: promptValue });
        Alert.alert(
          'Conflicto de Asiento',
          'El asiento ' + promptValue + ' ya está registrado en el servidor.\n¿Desea tomar el control de este asiento?',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Tomar Control',
              onPress: () => {
                setSeatNumber(promptValue);
                handlePromptClose();
              }
            }
          ]
        );
      } catch (error) {
        // FIX: reemplazado optional chaining error?.response por acceso condicional
        // para compatibilidad con JSC en Android 4.4.
        if (error && error.response && error.response.status === 404) {
          setSeatNumber(promptValue);
          handlePromptClose();
        } else {
          Alert.alert(
            'Verificación Fallida',
            'No se pudo verificar si el asiento existe en el servidor.\n¿Desea guardarlo de todas formas?',
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Guardar (Offline)',
                onPress: () => {
                  setSeatNumber(promptValue);
                  handlePromptClose();
                }
              }
            ]
          );
        }
      }
    } else if (promptType === PROMPT_TYPES.PLATE) {
      setPlate(promptValue);
      handlePromptClose();
    }
  }, [promptType, promptValue, setPlate, setSeatNumber, handlePromptClose]);

  const handleServerChange = async (serverId) => {
    setIsChangingServer(true);

    try {
      const result = await configService.setActiveServer(serverId, { validate: true });

      if (!result.success) {
        setIsChangingServer(false);
        Alert.alert(
          'Servidor no accesible',
          'No se pudo conectar al servidor: ' + result.error + '\n\n¿Desea cambiar de todas formas?',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Cambiar',
              onPress: async () => {
                setIsChangingServer(true);
                const forceResult = await configService.setActiveServer(serverId, { validate: false });
                if (forceResult.success) {
                  setActiveServer(serverId);
                  setCustomHost(configService.getCurrentConfig().host);
                  setCustomPort(configService.getCurrentConfig().port);
                  Alert.alert('Servidor cambiado', 'Verifique que el servidor esté accesible.', [
                    { text: 'OK', onPress: () => navigation.navigate('Home') }
                  ]);
                }
                setIsChangingServer(false);
              }
            }
          ]
        );
        return;
      }

      setActiveServer(serverId);
      const config = configService.getCurrentConfig();
      setCustomHost(config.host);
      setCustomPort(config.port);

      Alert.alert(
        'Servidor Cambiado',
        'Ahora está conectado a: ' + config.name,
        [
          {
            text: 'OK',
            onPress: () => {
              navigation.navigate('Home');
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Error al cambiar servidor: ' + error.message);
    } finally {
      setIsChangingServer(false);
    }
  };

  const handleCustomServerSave = async (host, port) => {
    try {
      await configService.updateCustomServer(host, port);
      setCustomHost(host);
      setCustomPort(port);
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleUpdatePress = async () => {
    try {
      const result = await updateService.checkForUpdates();

      if (result.reason === 'SERVER_NOT_SUPPORTED') {
        Alert.alert('Info', 'El servidor ' + result.serverName + ' no soporta actualizaciones OTA');
        return;
      }

      if (!result.available) {
        Alert.alert('Info', 'La aplicación está actualizada');
        return;
      }

      Alert.alert(
        'Actualización Disponible',
        'Nueva versión ' + result.update.version + '.\n¿Desea descargarla e instalarla?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Actualizar',
            onPress: () => startUpdateProcess(result.update)
          }
        ]
      );

    } catch (error) {
      console.error('Error checking updates:', error);
      Alert.alert('Error', 'No se pudo verificar actualizaciones');
    }
  };

  const startUpdateProcess = async (updateInfo) => {
    setIsUpdating(true);
    setUpdateProgress(0);
    setUpdateStatus('Iniciando descarga...');

    const onProgress = (progress, data) => {
      setUpdateProgress(progress);
      setUpdateStatus('Descargando... ' + Math.round(progress) + '%');

      if (data.completed && data.filePath) {
        setUpdateStatus('Descarga completada. Instalando...');
        setTimeout(async () => {
          setIsUpdating(false);
          await updateService.installUpdate(data.filePath);
        }, 1000);
      } else if (data.failed) {
        setIsUpdating(false);
        Alert.alert('Error', 'La descarga falló. Intente nuevamente.');
      }
    };

    const result = await updateService.downloadAndInstall(
      updateInfo.downloadUrl,
      updateInfo.version,
      onProgress
    );

    if (!result.success) {
      setIsUpdating(false);
      Alert.alert('Error', result.error || 'No se pudo iniciar la descarga');
    }
  };

  const handleUsbImport = async () => {
    try {
      setUpdateStatus('Buscando USB...');
      setIsUpdating(true);

      const devices = await usbService.getDevices();
      const mountedDevices = devices.filter(function(d) { return d.mountPoint; });

      if (mountedDevices.length === 0) {
        setIsUpdating(false);
        Alert.alert('USB', 'No se detectaron dispositivos USB montados en el servidor');
        return;
      }

      setUpdateStatus('Buscando APKs...');
      var apks = [];
      for (var i = 0; i < mountedDevices.length; i++) {
        const devApks = await usbService.findApksInDevice(mountedDevices[i]);
        if (devApks) { apks = apks.concat(devApks); }
      }

      if (apks.length === 0) {
        setIsUpdating(false);
        Alert.alert('USB', 'No se encontraron archivos .apk en el USB');
        return;
      }

      apks.sort(function(a, b) { return b.name.localeCompare(a.name); });
      const selectedApk = apks[0];

      setIsUpdating(false);

      Alert.alert(
        'Importar APK desde USB',
        'Se encontró: ' + selectedApk.name + '\n¿Importar al sistema?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Importar',
            onPress: async () => {
              setIsUpdating(true);
              setUpdateStatus('Copiando APK al servidor...');
              try {
                await usbService.importApk(selectedApk.path);
                setUpdateStatus('¡Importado!');
                setTimeout(() => {
                  setIsUpdating(false);
                  Alert.alert(
                    'Éxito',
                    'APK importado al servidor.\n\nAhora presione el botón de Actualización (Nube) para instalarlo.',
                    [{ text: 'OK' }]
                  );
                }, 1000);
              } catch (e) {
                setIsUpdating(false);
                Alert.alert('Error', 'Fallo al copiar el APK del USB');
              }
            }
          }
        ]
      );

    } catch (error) {
      setIsUpdating(false);
      console.error(error);
      Alert.alert('Error', 'Error de comunicación con el servicio USB');
    }
  };

  const supportsOTA = configService.supportsFeature('ota');

  return (
    <LinearGradient
      colors={["#2f2f2f", "#4f4f4f", themeColor]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      locations={[0, 0.5, 1]}
      style={commonStyles.absoluteFill}
    >
      <PromptModal
        visible={promptVisible}
        config={modalConfig}
        value={promptValue}
        onChangeText={setPromptValue}
        onSave={handlePromptSave}
        onClose={handlePromptClose}
      />

      <View style={[commonStyles.absoluteFill, commonStyles.p8]}>
        <View style={[commonStyles.pb8, { flex: 12, flexDirection: 'row' }]}>
          <HeaderSection isConfigured={isConfigured} navigation={navigation} />
        </View>
        <View style={[commonStyles.pt8, { flex: 88, flexDirection: 'row' }]}>
          <ActionButtonsColumn
            bluetooth={{
              isConnected: isConnectedBluetooth,
              deviceName,
              hasCapability: hasBluetoothCapability,
              checkStatus: checkBluetoothStatus,
            }}
            supportsOTA={supportsOTA}
            activeServer={activeServer}
            onServerChange={handleServerChange}
            onUpdatePress={handleUpdatePress}
            onUsbPress={handleUsbImport}
            host={customHost}
            port={customPort}
          />

          <VehicleInfoColumn
            settings={settings}
            onSeatPress={() => handlePromptOpen(PROMPT_TYPES.SEAT)}
            onPlatePress={() => handlePromptOpen(PROMPT_TYPES.PLATE)}
          />

          <ThemeConfigColumn
            settings={settings}
            onBerlinaToggle={handleBerlinaToggle}
            onThemeChange={handleThemeChange}
          />
        </View>
      </View>

      <UpdateProgressModal
        visible={isUpdating}
        progress={updateProgress}
        status={updateStatus}
      />
    </LinearGradient>
  );
}

const PromptModal = memo(
  ({ visible, config, value, onChangeText, onSave, onClose }) => (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      // FIX: navigationBarTranslucent no es una prop válida en React Native 0.60.
      // Se eliminó para evitar warnings y comportamiento inesperado en Android 4.4.
      // statusBarTranslucent tampoco está soportado en RN < 0.62, se eliminó también.
    >
      <KeyboardAvoidingView style={styles.modalOverlay} behavior="padding">
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{config.title}</Text>

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={config.placeholder}
            placeholderTextColor="#999"
            autoCapitalize={config.autoCapitalize}
            maxLength={config.maxLength}
            style={styles.textInput}
            autoFocus
          />

          <View style={styles.modalActions}>
            <TouchableOpacity onPress={onClose} style={styles.modalButton}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={onSave} style={styles.modalButton}>
              <Text style={styles.confirmText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
);

const ActionButtonsColumn = memo(({
  bluetooth,
  supportsOTA,
  activeServer,
  onServerChange,
  onUpdatePress,
  onUsbPress,
  host,
  port
}) => (
  <View style={[commonStyles.pr4, { flex: 22 }]}>
    <ServerSelector activeServer={activeServer} onServerChange={onServerChange} />

    <View style={{ alignItems: 'center', marginBottom: 8 }}>
      <Text style={{ color: '#888', fontSize: rh(12) }}>
        {'Conectando a: ' + host + ':' + port}
      </Text>
    </View>

    <View style={{ flex: 2 }}>
      <IconButtonFlex
        icon={bluetooth.hasCapability ? (bluetooth.isConnected ? "bluetooth-connect" : "bluetooth") : "bluetooth-off"}
        onPress={() => openSettings.bluetoothSettings()}
        iconColor="#FFFFFF"
        iconSize={rh(32)}
        disabled={!bluetooth.hasCapability}
        style={styles.gridItem}
      />

      <IconButtonFlex
        icon="update"
        onPress={onUpdatePress}
        iconSize={rh(32)}
        iconColor="#FFFFFF"
        style={[styles.gridItem, { marginBottom: 0, marginRight: 4, flex: 1 }]}
      />
    </View>
  </View>
));

const ServerSelector = memo(({ activeServer, onServerChange }) => (
  <View style={[styles.card, commonStyles.row, { marginBottom: 8 }]}>
    <TouchableOpacity
      style={[
        styles.card,
        styles.serverGridBtn,
        activeServer === SERVER_TYPES.CUSTOM && styles.serverGridBtnActive
      ]}
      onPress={() => onServerChange(SERVER_TYPES.CUSTOM)}
    >
      <Icon name="server" size={rh(28)} color={activeServer === SERVER_TYPES.CUSTOM ? "#fff" : "#aaa"} />
      <Text style={[styles.serverGridBtnText, activeServer === SERVER_TYPES.CUSTOM && styles.serverGridBtnTextActive]}>VEO</Text>
    </TouchableOpacity>

    <View style={{ width: 4 }} />

    <TouchableOpacity
      style={[
        styles.card,
        styles.serverGridBtn,
        activeServer === SERVER_TYPES.LTIME && styles.serverGridBtnActive
      ]}
      onPress={() => onServerChange(SERVER_TYPES.LTIME)}
    >
      <Icon name="server-network" size={rh(28)} color={activeServer === SERVER_TYPES.LTIME ? "#fff" : "#aaa"} />
      <Text style={[styles.serverGridBtnText, activeServer === SERVER_TYPES.LTIME && styles.serverGridBtnTextActive]}>LTIME</Text>
    </TouchableOpacity>
  </View>
));

const HeaderSection = memo(({ isConfigured, navigation }) => (
  <View style={{ flex: 1, flexDirection: "row" }}>
    {isConfigured && (
      <HeaderIconButton
        icon="close"
        onPress={() => navigation.navigate("Home")}
        iconColor="#FFFFFF"
        style={commonStyles.mr4}
      />
    )}

    <View style={styles.headerLogo}>
      <Image
        source={require("../assets/images/logo.png")}
        style={styles.logoImage}
        resizeMode="center"
      />
    </View>
  </View>
));

const VehicleInfoColumn = memo(({ settings, onSeatPress, onPlatePress }) => (
  <View style={[commonStyles.pr4, { flex: 45 }]}>
    <View style={{ flex: 60 }}>
      <View style={[styles.card, commonStyles.mb16, { flex: 1 }]}>
        <InfoCard
          icon="seat"
          title="NUMERO DE ASIENTO"
          value={settings.seatNumber}
          placeholder="A23"
          onPress={onSeatPress}
          style={commonStyles.mb8}
        />

        <InfoCard
          icon="numeric"
          title="NUMERO DE PLACA"
          value={settings.plate}
          placeholder="ABC123"
          onPress={onPlatePress}
        />
      </View>
    </View>

    <View style={{ flex: 45, flexDirection: 'row' }}>
      <IconButtonFlex
        icon="cog"
        onPress={() => openSettings.generalSettings()}
        iconSize={rh(40)}
        iconColor="#FFFFFF"
        style={commonStyles.mr4}
      />
      <IconButtonFlex
        icon="wifi"
        onPress={() => openSettings.wifiSettings()}
        iconSize={rh(40)}
        iconColor="#FFFFFF"
      />
    </View>
  </View>
));

const InfoCard = memo(({ icon, title, value, placeholder, onPress, style }) => (
  <View style={[styles.innerCard, style]}>
    <View style={[commonStyles.row, commonStyles.mb8]}>
      <Icon name={icon} size={rh(24)} color="#ffffff" />
      <Text style={styles.cardTitle}>{title}</Text>
    </View>
    <TouchableOpacity
      style={styles.valueButton}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text
        style={[
          commonStyles.textBold,
          styles.valueText,
          { color: value ? "#fff" : "#777" },
        ]}
      >
        {value || placeholder}
      </Text>
    </TouchableOpacity>
  </View>
));

const ThemeConfigColumn = memo(
  ({ settings, onBerlinaToggle, onThemeChange }) => (
    <View style={{ flex: 35 }}>
      <View style={[styles.card, { flex: 1 }]}>
        <View style={commonStyles.mb8}>
          <View style={[commonStyles.row, commonStyles.mb8]}>
            <Icon name="palette" size={rh(32)} color="#ffffff" />
            <Text style={styles.sectionTitle}>AJUSTES DE COLOR</Text>
          </View>

          <View style={[commonStyles.row, commonStyles.ml8]}>
            <TouchableOpacity
              style={[
                styles.berlinaToggle,
                {
                  backgroundColor: settings.isBerlina ? "#03509699" : "transparent",
                  borderColor: "#fff",
                  borderWidth: settings.isBerlina ? 2 : 1,
                },
              ]}
              onPress={onBerlinaToggle}
              activeOpacity={0.7}
            >
              {settings.isBerlina && (
                <Icon name="check" size={rh(14)} color="#ffffff" />
              )}
            </TouchableOpacity>
            <Text style={styles.berlinaText}>Berlinas</Text>
          </View>
        </View>

        <ThemeSelector settings={settings} onThemeChange={onThemeChange} />
      </View>
    </View>
  )
);

const ThemeSelector = memo(({ settings, onThemeChange }) => (
  <View style={[commonStyles.p4, { flex: 1 }]}>
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <ThemeButton
        color={THEMES.BLUE}
        isSelected={settings.themeColor === THEMES.BLUE}
        onThemeChange={onThemeChange}
        minHeight={70}
      />
      <View style={{ width: 8 }} />
      <ThemeButton
        color={THEMES.GREEN}
        isSelected={settings.themeColor === THEMES.GREEN}
        onThemeChange={onThemeChange}
        minHeight={70}
      />
    </View>

    <View style={[commonStyles.mt8, { flex: 1, flexDirection: 'row' }]}>
      <ThemeButton
        color={THEMES.GRAY}
        isSelected={settings.themeColor === THEMES.GRAY}
        onThemeChange={onThemeChange}
        minHeight={70}
      />
      <View style={{ width: 8 }} />
      <ThemeButton
        color={THEMES.ORANGE}
        isSelected={settings.themeColor === THEMES.ORANGE}
        onThemeChange={onThemeChange}
        minHeight={70}
      />
    </View>
  </View>
));

const styles = StyleSheet.create({
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    // FIX: "#000a" es un color hex de 4 dígitos (con alpha abreviado).
    // Android 4.4 no soporta hex de 4 u 8 dígitos en el renderer nativo.
    // Se reemplazó por rgba() que es universalmente compatible.
    backgroundColor: "rgba(0, 0, 0, 0.67)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "80%",
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 20,
  },
  modalTitle: {
    color: "#fff",
    fontSize: rh(20),
    fontWeight: "bold",
    marginBottom: 16,
  },
  textInput: {
    backgroundColor: "#333",
    color: "#fff",
    borderRadius: 8,
    padding: 12,
    fontSize: rh(16),
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 20,
  },
  modalButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelText: {
    color: "#999",
    fontSize: rh(16),
  },
  confirmText: {
    color: "#44aaff",
    fontSize: rh(16),
    fontWeight: "bold",
  },
  card: {
    ...commonStyles.borderRounded,
    ...commonStyles.column,
    ...commonStyles.shadowMd,
    ...commonStyles.p4,
    // FIX: "#7774" es hex de 4 dígitos, no compatible con Android 4.4.
    // Convertido a rgba equivalente: 77 hex = 119 dec, 4 hex = ~26% alpha (0x44/0xff ≈ 0.27)
    backgroundColor: "rgba(119, 119, 119, 0.27)",
  },
  innerCard: {
    ...commonStyles.borderRounded,
    ...commonStyles.column,
    ...commonStyles.shadowMd,
    ...commonStyles.p8,
    // FIX: mismo problema que .card
    backgroundColor: "rgba(119, 119, 119, 0.27)",
    flex: 1,
  },
  cardTitle: {
    ...commonStyles.textBold,
    ...commonStyles.ml4,
    color: "#ffffff",
    fontSize: rh(18),
  },
  valueButton: {
    ...commonStyles.borderRounded,
    ...commonStyles.p4,
    // FIX: mismo problema
    backgroundColor: "rgba(119, 119, 119, 0.27)",
    flex: 1,
  },
  valueText: {
    textAlignVertical: "center",
    fontSize: rh(12),
  },
  sectionTitle: {
    ...commonStyles.textBold,
    ...commonStyles.ml4,
    color: "#ffffff",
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
    color: "#ffffff",
    fontSize: rh(24),
  },
  headerLogo: {
    ...commonStyles.borderRounded,
    ...commonStyles.rowCenter,
    ...commonStyles.shadowMd,
    // FIX: mismo problema
    backgroundColor: "rgba(119, 119, 119, 0.27)",
    height: "100%",
    flex: 1,
  },
  logoImage: {
    height: "70%",
    aspectRatio: 9 / 2,
  },
  serverOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#333',
    borderRadius: 8,
    marginBottom: 12,
  },
  serverOptionActive: {
    backgroundColor: '#035096',
  },
  serverOptionText: {
    color: '#fff',
    fontSize: rh(16),
    marginLeft: 12,
    fontWeight: 'bold',
  },
  configButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#444',
    borderRadius: 8,
    marginBottom: 12,
  },
  serverGridContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 4,
  },
  serverGridBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  serverGridBtnActive: {
    backgroundColor: '#035096',
    elevation: 4,
  },
  serverGridBtnText: {
    color: '#aaa',
    fontSize: rh(10),
    fontWeight: 'bold',
    marginTop: 4,
  },
  serverGridBtnTextActive: {
    color: '#fff',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {
    flex: 1,
    marginBottom: rh(8),
  },
});