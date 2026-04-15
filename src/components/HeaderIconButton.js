import {memo} from 'react';
import {TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons'; // Ajusta según el conjunto de iconos que uses
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';

const HeaderIconButton = memo(
  ({
    icon,
    onPress,
    backgroundColor = '#7774',
    style,
    iconColor = '#fff',
    iconSize = rh(30), // 2.5% de la altura de la pantalla
    disabled = false,
  }) => (
    <TouchableOpacity
      style={[
        commonStyles.borderRounded,
        commonStyles.rowCenter,
        commonStyles.shadowMd,
        {backgroundColor, height: '100%', aspectRatio: 1},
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

// Display name para mejor debugging en React DevTools
HeaderIconButton.displayName = 'HeaderIconButton';

export default HeaderIconButton;
