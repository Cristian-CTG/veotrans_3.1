import { memo } from 'react';
import { View } from 'react-native'
import commonStyles from '../styles/commonStyle';

const MenuPlaceholder = memo(({style}) => (
  <View
    style={[
      commonStyles.borderRounded,
      commonStyles.shadowMd,
      commonStyles.p8,
      {backgroundColor: '#7779', flex: 1},
      style,
    ]}
  />
));

export default MenuPlaceholder