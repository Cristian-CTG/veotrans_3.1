import { memo } from 'react'
import { Text, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';

const MenuButton = memo(({icon, label, onPress, style}) => (
  <TouchableOpacity
    style={[
      commonStyles.borderRounded,
      commonStyles.columnCenter,
      commonStyles.shadowMd,
      commonStyles.p8,
      {backgroundColor: '#7773', flex: 1},
      style,
    ]}
    onPress={onPress}
    activeOpacity={0.7}>
    <Icon name={icon} color="#fff" size={rh(30)} />
    <Text
      style={[
        commonStyles.textCenter,
        commonStyles.mt4,
        {color: '#fff', fontSize: rh(14)},
      ]}>
      {label}
    </Text>
  </TouchableOpacity>
));

export default MenuButton