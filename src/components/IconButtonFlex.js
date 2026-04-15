import { View, Text, TouchableOpacity } from 'react-native'
import React, { memo } from 'react'
import  Icon  from 'react-native-vector-icons/MaterialCommunityIcons';
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';

const IconButtonFlex = memo(
  ({
    icon,
    onPress,
    backgroundColor = '#7773',
    style,
    iconColor = '#fff',
    iconSize = rh(30), // 2.5% de la altura de la pantalla
    disabled = false,
  }) => (
    <TouchableOpacity
      style={[
        commonStyles.borderRounded,
        commonStyles.columnCenter,
        commonStyles.shadowMd,
        {backgroundColor, flex:1},
        style,
      ]}
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.7}
      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}} // Mejora la experiencia táctil
    >
      <Icon name={icon} color={iconColor} size={iconSize} />
    </TouchableOpacity>
  ),
);

export default IconButtonFlex