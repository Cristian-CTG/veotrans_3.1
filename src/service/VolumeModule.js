import { NativeModules, NativeEventEmitter, Platform } from 'react-native';

const { VolumeModule } = NativeModules;

const emitter = VolumeModule ? new NativeEventEmitter(VolumeModule) : null;

const safeCall = async (fn, fallback = null) => {
  try {
    if (!fn) return Promise.resolve(fallback);
    const res = await fn();
    return res;
  } catch (e) {
    console.warn('VolumeModule call failed', e);
    return fallback;
  }
};

export default {
  // devuelve { current, max, percent }
  getSystemVolume: () => safeCall(() => VolumeModule.getSystemVolume()),
  getMaxVolume: () => safeCall(() => VolumeModule.getMaxVolume()),
  // recibe int (0..max) -> devuelve Promise con objeto {current, max, percent}
  setSystemVolume: (value) => safeCall(() => VolumeModule.setSystemVolume(value)),
  // recibe porcentaje 0..100
  setSystemVolumePercent: (percent) => safeCall(() => VolumeModule.setSystemVolumePercent(percent)),
  // helpers de conveniencia
  getSystemVolumePercent: async () => {
    try {
      const current = await VolumeModule.getSystemVolume();
      const max = await VolumeModule.getMaxVolume();
      return (max > 0) ? (current * 100.0 / max) : 0;
    } catch (e) {
      return 0;
    }
  },
  // events
  addListener: (handler) => {
    if (!emitter) return { remove: () => {} };
    const sub = emitter.addListener('onVolumeChanged', handler);
    return sub;
  },
  removeAllListeners: () => {
    if (!emitter) return;
    emitter.removeAllListeners('onVolumeChanged');
  },
};
