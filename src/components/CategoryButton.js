import { View, Text, TouchableOpacity } from 'react-native'
import React from 'react'
import commonStyles from '../styles/commonStyle';
import { rh } from '../utils/responsive';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const CategoryButton = React.memo(({category, onPress, hasMargin}) => (
  <TouchableOpacity
    style={[
      commonStyles.borderRounded,
      commonStyles.columnCenter,
      commonStyles.shadowMd,
      {
        backgroundColor: category.color,
        flex: 1,
        overflow: 'hidden',
        paddingVertical: rh(16),
      },
      hasMargin && commonStyles.mr4,
    ]}
    onPress={() => onPress(category.id, category.type)}
    activeOpacity={0.7}>
    <Icon
      name={category.icon}
      size={rh(32)}
      color="#fff"
      style={commonStyles.mb4}
    />
    <Text style={[commonStyles.textBold, {color: '#fff', fontSize: rh(14)}]}>
      {category.label}
    </Text>
  </TouchableOpacity>
));

export default CategoryButton