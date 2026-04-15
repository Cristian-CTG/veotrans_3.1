import React, { memo, useCallback, useMemo } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';

const ThemeButton = memo(({ 
  color, 
  isSelected, 
  onThemeChange,
  minHeight = 60,
  style 
}) => {
  const handlePress = useCallback(() => {
    onThemeChange?.(color);
  }, [color, onThemeChange]);

  const buttonStyle = useMemo(() => [
    commonStyles.borderRounded,
    commonStyles.shadowMd,
    styles.button,
    {
      backgroundColor: isSelected ? color : `${color}90`,
      minHeight: rh(minHeight),
    },
    style,
  ], [color, isSelected, minHeight, style]);

  return (
    <TouchableOpacity
      style={buttonStyle}
      onPress={handlePress}
      activeOpacity={0.7}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={`Theme color ${color}, ${isSelected ? 'selected' : 'not selected'}`}
      accessibilityState={{ selected: isSelected }}
      hitSlop={{ top: 5, bottom: 5, left: 5, right: 5 }}
    />
  );
});

const styles = StyleSheet.create({
  button: {
    flex: 1,
    // Puedes agregar más estilos base aquí si es necesario
  },
});

ThemeButton.defaultProps = {
  minHeight: 60,
};

ThemeButton.displayName = 'ThemeButton';

export default ThemeButton;