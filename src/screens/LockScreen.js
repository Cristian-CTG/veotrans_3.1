import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Animated,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import commonStyles from '../styles/commonStyle';
import { rh, rw } from '../utils/responsive';
import { strings } from '../utils/I18n';
import { useAppStore } from '../store/appStore';

// Constantes
const CORRECT_PIN = '2858'; // ✅ PIN correcto (cámbialo según necesites)
const PIN_LENGTH = 4;
const MAX_ATTEMPTS = 5;
const LOCKOUT_TIME = 30000; // 30 segundos de bloqueo
const SHAKE_DURATION = 500;

// Teclado numérico
const KEYBOARD_LAYOUT = [
  [{ value: '1' }, { value: '2' }, { value: '3' }],
  [{ value: '4' }, { value: '5' }, { value: '6' }],
  [{ value: '7' }, { value: '8' }, { value: '9' }],
  [{ value: 'clear', icon: 'backspace-outline' }, { value: '0' }, { value: 'delete', icon: 'close-circle-outline' }],
];

export default function LockScreen({ navigation }) {
  // Selectores de Zustand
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

  // Estado local
  const [pin, setPin] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutTimeRemaining, setLockoutTimeRemaining] = useState(0);

  // Referencias para animaciones
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const scaleAnimation = useRef(new Animated.Value(1)).current;
  const isMountedRef = useRef(true);
  const lockoutTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);

  /**
   * 🌐 Configura el idioma al montar
   */
  useEffect(() => {
    isMountedRef.current = true;
    if (language) {
      strings.setLanguage(language);
    }

    return () => {
      isMountedRef.current = false;

      if (lockoutTimerRef.current) {
        clearTimeout(lockoutTimerRef.current);
      }

      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [language]);

  /**
   * ✅ Verifica el PIN cuando se completa
   */
  useEffect(() => {
    if (pin.length === PIN_LENGTH && !isLocked) {
      verifyPin();
    }
  }, [pin, isLocked]);

  /**
   * 🔐 Verifica si el PIN es correcto
   */
  const verifyPin = useCallback(() => {
    if (pin === CORRECT_PIN) {
      // ✅ PIN correcto
      animateSuccess();

      setTimeout(() => {
        if (isMountedRef.current) {
          navigation.replace('Setup');
        }
      }, 500);
    } else {
      // ❌ PIN incorrecto
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);

      animateError();

      // Limpiar PIN después de la animación
      setTimeout(() => {
        if (isMountedRef.current) {
          setPin('');
        }
      }, SHAKE_DURATION);

      // Bloquear después de MAX_ATTEMPTS intentos fallidos
      if (newAttempts >= MAX_ATTEMPTS) {
        lockScreen();
      } else {
        Alert.alert(
          strings.incorrectPin || 'PIN Incorrecto',
          `${strings.attemptsRemaining || 'Intentos restantes'}: ${MAX_ATTEMPTS - newAttempts}`,
          [{ text: 'OK', onPress: () => setPin('') }],
        );
      }
    }
  }, [pin, attempts, navigation]);

  /**
   * 🔒 Bloquea la pantalla temporalmente
   */
  const lockScreen = useCallback(() => {
    setIsLocked(true);
    setLockoutTimeRemaining(LOCKOUT_TIME / 1000);

    Alert.alert(
      strings.screenLocked || 'Pantalla Bloqueada',
      `${strings.tooManyAttempts || 'Demasiados intentos fallidos'}. ${strings.tryAgainIn || 'Intenta de nuevo en'} ${LOCKOUT_TIME / 1000} ${strings.seconds || 'segundos'}.`,
      [{ text: 'OK' }],
    );

    // Contador regresivo
    countdownIntervalRef.current = setInterval(() => {
      setLockoutTimeRemaining(prev => {
        if (prev <= 1) {
          if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Desbloquear después del tiempo de bloqueo
    lockoutTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setIsLocked(false);
        setAttempts(0);
        setPin('');
        setLockoutTimeRemaining(0);

        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
        }
      }
    }, LOCKOUT_TIME);
  }, []);

  /**
   * ✅ Animación de éxito
   */
  const animateSuccess = useCallback(() => {
    Animated.sequence([
      Animated.timing(scaleAnimation, {
        toValue: 1.2,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnimation, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnimation]);

  /**
   * ❌ Animación de error (shake)
   */
  const animateError = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shakeAnimation]);

  /**
   * 🔢 Maneja la presión de una tecla
   */
  const handleKeyPress = useCallback(
    (value) => {
      if (isLocked) return;

      if (value === 'clear') {
        // Borrar último dígito
        setPin(prev => prev.slice(0, -1));
      } else if (value === 'delete') {
        // Limpiar todo
        setPin('');
      } else if (pin.length < PIN_LENGTH) {
        // Agregar dígito
        setPin(prev => prev + value);
      }
    },
    [pin, isLocked],
  );

  /**
   * 🏠 Volver al inicio
   */
  const handleBackPress = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  /**
   * 📊 Determina el color del punto según el estado
   */
  const getDotColor = useCallback((index) => {
    if (isLocked) return '#ff4444';
    return index < pin.length ? '#00F0FF' : '#ffffff33';
  }, [pin.length, isLocked]);

  /**
   * 🎨 Mensaje de estado
   */
  const statusMessage = useMemo(() => {
    if (isLocked) {
      return `${strings.blockedFor || 'Bloqueado por'} ${lockoutTimeRemaining}s`;
    }
    if (attempts > 0) {
      return `${strings.attemptsRemaining || 'Intentos restantes'}: ${MAX_ATTEMPTS - attempts}`;
    }
    return strings.enterPin || 'Ingrese el PIN de acceso';
  }, [isLocked, lockoutTimeRemaining, attempts]);

  /**
   * 🎨 Color del mensaje
   */
  const statusColor = useMemo(() => {
    if (isLocked) return '#ff4444';
    if (attempts > 0) return '#ffa500';
    return '#ffffff99';
  }, [isLocked, attempts]);

  return (
    <LinearGradient
      style={[commonStyles.container, commonStyles.p8]}
      colors={['#202124', themeColor || '#287233']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}>
      <View style={{ flex: 1 }}>
        {/* ===== HEADER ===== */}
        <View style={[commonStyles.pb8, { flex: 12, flexDirection: 'row' }]}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <TouchableOpacity
              style={[
                commonStyles.borderRounded,
                commonStyles.rowCenter,
                commonStyles.shadowMd,
                commonStyles.mr4,
                { backgroundColor: '#7773', height: '100%', aspectRatio: 1 },
              ]}
              onPress={handleBackPress}
              activeOpacity={0.7}>
              <Icon name="chevron-left" size={rh(36)} color="#fff" />
            </TouchableOpacity>

            <View
              style={[
                commonStyles.borderRounded,
                commonStyles.rowCenter,
                commonStyles.shadowMd,
                { backgroundColor: '#7773', height: '100%', flex: 1 },
              ]}>
              <Image
                source={require('../assets/images/logo.png')}
                style={{ height: '70%', aspectRatio: 9 / 2 }}
                resizeMode="center"
              />
            </View>
          </View>
        </View>

        {/* ===== CONTENIDO PRINCIPAL ===== */}
        <View style={[commonStyles.pt8, { flex: 88, flexDirection: 'column' }]}>
          <View
            style={[
              commonStyles.borderRounded,
              commonStyles.column,
              commonStyles.shadowMd,
              commonStyles.p8,
              { backgroundColor: '#7773', flex: 1 },
            ]}>
            <View style={{ flex: 1, flexDirection: 'column' }}>
              {/* Área superior: Icono y mensaje */}
              <View style={{ flex: 35, flexDirection: 'row' }}>
                <View style={[commonStyles.columnCenter, { flex: 1 }]}>
                  <View
                    style={[
                      commonStyles.columnCenter,
                      {
                        backgroundColor: isLocked ? '#ff444433' : '#ffffff11',
                        width: rh(80),
                        height: rh(80),
                        borderRadius: rh(60),
                        marginBottom: rh(10),
                      },
                    ]}>
                    <Icon
                      name={isLocked ? 'lock' : 'shield-lock'}
                      size={rh(40)}
                      color={isLocked ? '#ff4444' : '#00F0FF'}
                    />
                  </View>

                  <Text style={styles.titleText}>
                    {strings.restrictedArea || 'ÁREA RESTRINGIDA'}
                  </Text>

                  <Animated.View
                    style={{
                      transform: [
                        { translateX: shakeAnimation },
                        { scale: scaleAnimation },
                      ],
                    }}>
                    <View style={styles.dotsContainer}>
                      {[...Array(PIN_LENGTH)].map((_, index) => (
                        <View
                          key={index}
                          style={[
                            styles.dot,
                            { backgroundColor: getDotColor(index) },
                          ]}
                        />
                      ))}
                    </View>
                  </Animated.View>

                  <Text style={[styles.statusText, { color: statusColor }]}>
                    {statusMessage}
                  </Text>
                </View>
              </View>

              {/* Área inferior: Teclado numérico */}
              <View style={[commonStyles.pt8, { flex: 65, flexDirection: 'row' }]}>
                <View style={[commonStyles.column, { flex: 1 }]}>
                  {KEYBOARD_LAYOUT.map((row, rowIndex) => (
                    <View key={rowIndex} style={styles.keyboardRow}>
                      {row.map((key, keyIndex) => (
                        <KeyButton
                          key={keyIndex}
                          value={key.value}
                          icon={key.icon}
                          onPress={handleKeyPress}
                          disabled={isLocked}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
}

// ===== COMPONENTES AUXILIARES =====

/**
 * ⌨️ Botón del teclado numérico
 */
const KeyButton = React.memo(({ value, icon, onPress, disabled }) => {
  const isSpecial = value === 'clear' || value === 'delete';

  return (
    <TouchableOpacity
      style={[
        styles.keyButton,
        isSpecial && styles.keyButtonSpecial,
        disabled && styles.keyButtonDisabled,
      ]}
      onPress={() => onPress(value)}
      disabled={disabled}
      activeOpacity={0.7}>
      {icon ? (
        <Icon
          name={icon}
          size={rh(28)}
          color={disabled ? '#ffffff33' : '#fff'}
        />
      ) : (
        <Text
          style={[
            styles.keyButtonText,
            disabled && styles.keyButtonTextDisabled,
          ]}>
          {value}
        </Text>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  titleText: {
    color: '#fff',
    fontSize: rh(20),
    fontWeight: 'bold',
    marginBottom: rh(12),
    letterSpacing: 2,
  },
  dotsContainer: {
    flexDirection: 'row',
    marginBottom: rh(16),
  },
  dot: {
    width: rh(22),
    height: rh(22),
    borderRadius: rh(10),
    marginHorizontal: rw(2)
  },
  statusText: {
    fontSize: rh(14),
    fontWeight: '600',
    textAlign: 'center',
  },
  keyboardRow: {
    flex: 1,
    flexDirection: 'row',
    marginTop: rh(12),
    marginHorizontal: rw(4)
  },
  keyButton: {
    flex: 1,
    backgroundColor: '#ffffff22',
    borderRadius: rh(12),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ffffff11',
    marginHorizontal: rw(4)
  },
  keyButtonSpecial: {
    backgroundColor: '#ffffff11',
  },
  keyButtonDisabled: {
    backgroundColor: '#ffffff05',
    borderColor: '#ffffff05',
  },
  keyButtonText: {
    color: '#fff',
    fontSize: rh(32),
    fontWeight: '600',
  },
  keyButtonTextDisabled: {
    color: '#ffffff33',
  },
});