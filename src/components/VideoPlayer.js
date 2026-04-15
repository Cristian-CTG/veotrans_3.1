import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
  StatusBar
} from 'react-native';
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { SERVER_TYPES } from '../constants/serverConfig';
import useSmartBuffer from '../hooks/useSmartBuffer';
import Video from 'react-native-video';
import Slider from '@react-native-community/slider';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import commonStyles from '../styles/commonStyle';
import { rf, rh, rw } from '../utils/responsive';
import VerticalSlider from 'rn-vertical-slider';
import screenService from '../service/ScreenService';
import VolumeModule from '../service/VolumeModule';
import { useServer } from '../context/ServerContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const VideoPlayer = ({
  source,
  style,
  resizeMode = 'contain',
  onPressBack,
  onEnd,
  onLoad,
  onError,
  autoPlay = false,
  showControls = true,
  controlsTimeout = 5000,
  contentId,
  contentType = 'movie',
  ...videoProps
}) => {
  const { bufferConfig, handleBuffer: smartHandleBuffer } = useSmartBuffer();

  const [paused, setPaused] = useState(!autoPlay);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seekableDuration, setSeekableDuration] = useState(0);
  const [buffering, setBuffering] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(showControls);
  const [muted, setMuted] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const isMounted = useRef(true);
  const videoRef = useRef(null);
  const controlsTimeoutRef = useRef(null);
  const fadeAnim = useRef(new Animated.Value(showControls ? 1 : 0)).current;
  const [volumePercent, setVolumePercent] = useState(100);
  const [volume, setVolume] = useState(1);
  const debounceTimerRef = useRef(null);
  const brightnessTimerRef = useRef(null);
  const isUserChangingVolumeRef = useRef(false);
  const volumeUpdateTimeoutRef = useRef(null);

  const { sendSeatEvent } = useServer();

  useEffect(() => {
    isMounted.current = true;
    if (contentId) {
      if (!paused) {
        sendSeatEvent('start_streaming', { contentType, contentId });
      } else {
        // Report as 'ocupado' if paused while in player
        sendSeatEvent('update_seat_status', { status: 'ocupado' });
      }
    }
    return () => {
      isMounted.current = false;
      if (contentId) {
        sendSeatEvent('stop_streaming', {});
        // Al salir del video, volvemos al menú -> Ocupado
        sendSeatEvent('update_seat_status', { status: 'ocupado' });
      }
    };
  }, [contentId, contentType, sendSeatEvent, paused]);

  const formatTime = useCallback((seconds) => {
    if (!seconds || isNaN(seconds)) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  useEffect(() => {
    let sub;
    const init = async () => {
      try {
        const [max, current] = await Promise.all([
          VolumeModule.getMaxVolume(),
          VolumeModule.getSystemVolume()
        ]);
        if (!isMounted.current) return;
        const percent = max > 0 ? Math.round((current * 100) / max) : 100;
        setVolumePercent(percent);
        setVolume(percent / 100);
      } catch (err) {
        console.warn('Error initializing volume:', err);
      }
    };
    init();

    sub = VolumeModule.addListener(event => {
      if (isUserChangingVolumeRef.current || !isMounted.current) return;
      try {
        let percent = null;
        if (event?.percent != null) percent = Math.round(event.percent);
        else if (event?.current != null && event?.max != null) {
          percent = Math.round((event.current * 100) / event.max);
        }
        if (percent != null) {
          setVolumePercent(percent);
          setVolume(percent / 100);
        }
      } catch (e) {
        console.warn('Error in volume listener:', e);
      }
    });

    return () => {
      if (sub?.remove) sub.remove();
      VolumeModule.removeAllListeners();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (brightnessTimerRef.current) clearTimeout(brightnessTimerRef.current);
      if (volumeUpdateTimeoutRef.current) clearTimeout(volumeUpdateTimeoutRef.current);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, []);

  const progress = useMemo(() => {
    return duration > 0 ? (currentTime / duration) * 100 : 0;
  }, [currentTime, duration]);

  const toggleControls = useCallback(() => {
    if (!showControls) return;
    const visible = !controlsVisible;
    setControlsVisible(visible);
    Animated.timing(fadeAnim, {
      toValue: visible ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();

    if (visible) {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = setTimeout(() => {
        if (!paused && isMounted.current) {
          setControlsVisible(false);
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }).start();
        }
      }, controlsTimeout);
    } else {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
        controlsTimeoutRef.current = null;
      }
    }
  }, [controlsVisible, showControls, fadeAnim, controlsTimeout, paused]);

  const handlePlayPause = useCallback(() => {
    setPaused(prev => !prev);
  }, []);

  const handleSeek = useCallback((value) => {
    if (videoRef.current && duration > 0) {
      const seekTime = (value / 100) * duration;
      videoRef.current.seek(seekTime);
      setCurrentTime(seekTime);
    }
  }, [duration]);

  const handleVolumeSliderChange = useCallback((percentage) => {
    isUserChangingVolumeRef.current = true;
    const clampedPercent = Math.max(0, Math.min(100, Math.round(percentage)));
    setVolumePercent(clampedPercent);
    setVolume(clampedPercent / 100);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (volumeUpdateTimeoutRef.current) clearTimeout(volumeUpdateTimeoutRef.current);

    debounceTimerRef.current = setTimeout(() => {
      if (!isMounted.current) return;
      VolumeModule.setSystemVolumePercent(clampedPercent).catch(err => console.warn(err));
      volumeUpdateTimeoutRef.current = setTimeout(() => {
        if (isMounted.current) isUserChangingVolumeRef.current = false;
      }, 500);
    }, 100);
  }, []);

  const handleBrightnessChange = useCallback((percentage) => {
    const clampedBrightness = Math.max(0, Math.min(100, Math.round(percentage)));
    setBrightness(clampedBrightness);
    if (brightnessTimerRef.current) clearTimeout(brightnessTimerRef.current);
    brightnessTimerRef.current = setTimeout(() => {
      if (!isMounted.current) return;
      screenService.setBrightnessPercentage(clampedBrightness).catch(err => console.warn(err));
    }, 100);
  }, []);

  const handleSkip = useCallback((seconds) => {
    if (videoRef.current && duration > 0) {
      const newTime = Math.max(0, Math.min(duration, currentTime + seconds));
      videoRef.current.seek(newTime);
      setCurrentTime(newTime);
    }
  }, [duration, currentTime]);

  const handleLoad = useCallback((data) => {
    setLoading(false);
    setDuration(data.duration);
    setSeekableDuration(data.seekableDuration || data.duration);
    if (onLoad) onLoad(data);
  }, [onLoad]);

  const handleLoadStart = useCallback(() => {
    if (isMounted.current) {
      setLoading(true);
    }
  }, []);

  const handleProgress = useCallback((data) => {
    if (isMounted.current) {
      setCurrentTime(data.currentTime);
      // Fallback: If progress is firing, the video is definitely loaded
      if (loading) {
        setLoading(false);
      }
    }
  }, [loading]);

  const handleEnd = useCallback(() => {
    setPaused(true);
    setCurrentTime(0);
    if (onEnd) onEnd();
  }, [onEnd]);

  const handleError = useCallback((error) => {
    setLoading(false);
    console.error('VideoPlayer Error:', error);
    if (onError) onError(error);
  }, [onError]);

  const handleBuffer = useCallback((data) => {
    setBuffering(data.isBuffering);
    if (smartHandleBuffer) smartHandleBuffer(data);
  }, [smartHandleBuffer]);

  const clearControlsTimeout = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (paused && showControls) {
      setControlsVisible(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [paused, showControls, fadeAnim]);

  useEffect(() => {
    const initScreen = async () => {
      try {
        await screenService.initialize();
        const b = await screenService.getBrightnessPercentage();
        if (isMounted.current && b !== null) setBrightness(b);
      } catch (e) { console.error(e); }
    };
    initScreen();
  }, []);

  useEffect(() => {
    const manageScreen = async () => {
      try {
        if (!paused && screenService.isReady()) await screenService.keepAwake('bright');
        else if (paused && screenService.isReady()) await screenService.allowSleep();
      } catch (e) { console.error(e); }
    };
    manageScreen();
  }, [paused]);

  const volumeIconName = useMemo(() => {
    if (muted) return 'volume-off';
    return volume < 0.5 ? 'volume-low' : 'volume-high';
  }, [muted, volume]);

  const volumeIndicator = useMemo(() => (
    <View style={styles.indicatorContainer}>
      <Icon name="volume-high" size={rf(16)} color="#fff" />
      <Text style={styles.indicatorText}>{volumePercent}%</Text>
    </View>
  ), [volumePercent]);

  const brightnessIndicator = useMemo(() => (
    <View style={styles.indicatorContainer}>
      <Icon name="brightness-6" size={rf(16)} color="#fff" />
      <Text style={styles.indicatorText}>{brightness}%</Text>
    </View>
  ), [brightness]);

  return (
    <View style={[styles.container, style]}>
      <StatusBar hidden={true} />
      <TouchableOpacity
        style={styles.videoContainer}
        activeOpacity={1}
        onPress={toggleControls}>
        <Video
          ref={videoRef}
          source={source}
          style={styles.video}
          resizeMode={resizeMode}
          paused={paused}
          volume={muted ? 0 : 1}
          rate={1.0}
          onLoadStart={handleLoadStart}
          onLoad={handleLoad}
          onProgress={handleProgress}
          onEnd={handleEnd}
          onError={handleError}
          onBuffer={handleBuffer}
          onReadyForDisplay={() => isMounted.current && setLoading(false)}
          progressUpdateInterval={250}
          bufferConfig={bufferConfig}
          {...videoProps}
        />

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>Cargando video...</Text>
          </View>
        )}

        {buffering && !loading && (
          <View style={styles.bufferingContainer}>
            <ActivityIndicator size="small" color="#FFFFFF" />
          </View>
        )}

        {showControls && (
          <Animated.View style={[styles.controlsContainer, { opacity: fadeAnim }]} pointerEvents={controlsVisible ? 'auto' : 'none'}>
            <View style={styles.topControls}>
              <TouchableOpacity style={commonStyles.p4} onPress={onPressBack}>
                <Icon color="#ffffff" size={rf(28)} name="arrow-left" />
              </TouchableOpacity>
            </View>

            <View style={styles.centerControls}>
              <View style={styles.sliderWrapper}>
                <Icon name={volumeIconName} size={rf(28)} color="#FFFFFF" style={styles.sliderIcon} />
                <VerticalSlider
                  value={volumePercent}
                  onChange={handleVolumeSliderChange}
                  height={rh(200)}
                  width={rw(20)}
                  min={0}
                  max={100}
                  borderRadius={5}
                  minimumTrackTintColor="#2979FF"
                  maximumTrackTintColor="#D1D1D6"
                  showIndicator
                  renderIndicator={() => volumeIndicator}
                />
              </View>
              <View style={styles.sliderWrapper}>
                <Icon name="brightness-6" size={rf(28)} color="#FFFFFF" style={styles.sliderIcon} />
                <VerticalSlider
                  value={brightness}
                  onChange={handleBrightnessChange}
                  height={rh(200)}
                  width={rw(20)}
                  min={0}
                  max={100}
                  borderRadius={5}
                  minimumTrackTintColor="#FFB300"
                  maximumTrackTintColor="#D1D1D6"
                  showIndicator
                  renderIndicator={() => brightnessIndicator}
                />
              </View>
            </View>

            <View style={styles.bottomControls}>
              <View style={styles.skipControls}>
                <TouchableOpacity style={styles.skipButton} onPress={() => handleSkip(-10)}>
                  <Icon name="rewind-10" size={rf(28)} color="#FFFFFF" />
                  <Text style={styles.skipText}>10</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.playPauseButtonSmall} onPress={handlePlayPause}>
                  <Icon name={paused ? 'play' : 'pause'} size={rf(32)} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity style={styles.skipButton} onPress={() => handleSkip(10)}>
                  <Icon name="fast-forward-10" size={rf(28)} color="#FFFFFF" />
                  <Text style={styles.skipText}>10</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.progressContainer}>
                <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
                <Slider
                  style={styles.slider}
                  value={progress}
                  minimumValue={0}
                  maximumValue={100}
                  minimumTrackTintColor="#FFFFFF"
                  maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
                  thumbTintColor="#FFFFFF"
                  onValueChange={handleSeek}
                  onSlidingStart={clearControlsTimeout}
                  onSlidingComplete={() => { if (!paused) toggleControls(); }}
                />
                <Text style={styles.timeText}>{formatTime(duration)}</Text>
              </View>
            </View>
          </Animated.View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  videoContainer: {
    flex: 1,
  },
  video: {
    ...commonStyles.absoluteFill,
  },
  loadingContainer: {
    ...commonStyles.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    fontSize: rf(16),
    marginTop: rh(16),
  },
  bufferingContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -12,
    marginTop: -12,
  },
  controlsContainer: {
    ...commonStyles.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'space-between',
  },
  topControls: {
    padding: rw(16),
  },
  centerControls: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  sliderWrapper: {
    alignItems: 'center',
  },
  sliderIcon: {
    marginBottom: rh(8),
  },
  bottomControls: {
    paddingHorizontal: rw(16),
    paddingBottom: rh(16),
  },
  skipControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rh(16),
  },
  skipButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rw(12),
  },
  skipText: {
    color: '#fff',
    fontSize: rf(10),
  },
  playPauseButtonSmall: {
    width: rw(50),
    height: rw(50),
    borderRadius: rw(25),
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeText: {
    color: '#fff',
    fontSize: rf(12),
    width: rw(45),
    textAlign: 'center',
  },
  slider: {
    flex: 1,
    height: rh(40),
  },
  indicatorContainer: {
    height: 40,
    width: 60,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 5,
  },
  indicatorText: {
    color: '#fff',
    fontSize: rf(10),
  },
});

export default VideoPlayer;