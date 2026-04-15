import { View, Text, TouchableOpacity } from 'react-native'
import React from 'react'
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';

const LanguageButton = React.memo(({code, label, isActive, onPress}) => (
  <TouchableOpacity
    style={[
      commonStyles.columnCenter,
      {
        height: '100%',
        aspectRatio: 1,
        backgroundColor: isActive ? '#088F8F90' : '#7773',
      },
    ]}
    disabled={isActive}
    onPress={() => onPress(code)}
    activeOpacity={0.7}>
    <Text style={[commonStyles.textBold, {color: '#fff', fontSize: rh(14)}]}>
      {label}
    </Text>
  </TouchableOpacity>
));


export default LanguageButton