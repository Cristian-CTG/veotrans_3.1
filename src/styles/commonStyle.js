import {StyleSheet} from 'react-native';
import {rf, rh, rw, wp} from '../utils/responsive';

const commonStyles = StyleSheet.create({
  // Container Styles
  container: {
    flex: 1,
    backgroundColor: '#2F2F2F',
  },
  containerPadded: {
    flex: 1,
    paddingHorizontal: rw(16),
    paddingVertical: rh(16),
    backgroundColor: '#2F2F2F',
  },
  containerCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },

  // Flex Layouts
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAround:{
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  column: {
    flexDirection: 'column',
  },
  columnCenter: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Text Styles
  heading1: {
    fontSize: rf(32),
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: rh(8),
  },
  heading2: {
    fontSize: rf(28),
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: rh(6),
  },
  heading3: {
    fontSize: rf(24),
    fontWeight: '600',
    color: '#000000',
    marginBottom: rh(4),
  },
  heading4: {
    fontSize: rf(20),
    fontWeight: '600',
    color: '#000000',
  },
  bodyLarge: {
    fontSize: rf(18),
    color: '#333333',
    lineHeight: rf(26),
  },
  bodyMedium: {
    fontSize: rf(16),
    color: '#333333',
    lineHeight: rf(24),
  },
  bodySmall: {
    fontSize: rf(14),
    color: '#666666',
    lineHeight: rf(20),
  },
  caption: {
    fontSize: rf(12),
    color: '#999999',
    lineHeight: rf(16),
  },
  textCenter: {
    textAlign: 'center',
  },
  textBold: {
    fontWeight: 'bold',
  },
  textSemiBold: {
    fontWeight: '600',
  },

  // Spacing Utilities
  mt4: {marginTop: rh(4)},
  mt8: {marginTop: rh(8)},
  mt12: {marginTop: rh(12)},
  mt16: {marginTop: rh(16)},
  mt24: {marginTop: rh(24)},
  mt32: {marginTop: rh(32)},

  mb4: {marginBottom: rh(4)},
  mb8: {marginBottom: rh(8)},
  mb12: {marginBottom: rh(12)},
  mb16: {marginBottom: rh(16)},
  mb24: {marginBottom: rh(24)},
  mb32: {marginBottom: rh(32)},

  ml4: {marginLeft: rw(4)},
  ml8: {marginLeft: rw(8)},
  ml12: {marginLeft: rw(12)},
  ml16: {marginLeft: rw(16)},

  mr4: {marginRight: rw(4)},
  mr8: {marginRight: rw(8)},
  mr12: {marginRight: rw(12)},
  mr16: {marginRight: rw(16)},

  mx4: {marginHorizontal: rw(4)},
  mx8: {marginHorizontal: rw(8)},
  mx16: {marginHorizontal: rw(16)},
  mx24: {marginHorizontal: rw(24)},

  my8: {marginVertical: rh(8)},
  my16: {marginVertical: rh(16)},
  my24: {marginVertical: rh(24)},

  pt8: {paddingTop: rh(8)},
  pt16: {paddingTop: rh(16)},
  pt24: {paddingTop: rh(24)},

  pr4: {paddingRight: rw(4)},
  pr8: {paddingRight: rw(8)},
  pr16: {paddingRight: rw(16)},
  pr24: {paddingRight: rw(24)},

  pl4: {paddingLeft: rw(4)},
  pl8: {paddingLeft: rw(8)},
  pl16: {paddingLeft: rw(16)},
  pl24: {paddingLeft: rw(24)},

  pb8: {paddingBottom: rh(8)},
  pb16: {paddingBottom: rh(16)},
  pb24: {paddingBottom: rh(24)},

  px8: {paddingHorizontal: rw(8)},
  px12: {paddingHorizontal: rw(12)},
  px16: {paddingHorizontal: rw(16)},
  px24: {paddingHorizontal: rw(24)},

  py8: {paddingVertical: rh(8)},
  py12: {paddingVertical: rh(12)},
  py16: {paddingVertical: rh(16)},
  py24: {paddingVertical: rh(24)},
  
  p4: {padding: rw(4)},
  p8: {padding: rw(8)},
  p12: {padding: rw(12)},
  p16: {padding: rw(16)},
  p24: {padding: rw(24)},

  // Card Styles
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: rw(12),
    padding: rw(16),
    marginBottom: rh(16),
    shadowColor: '#000',
    shadowOffset: {width: 0, height: rh(2)},
    shadowOpacity: 0.1,
    shadowRadius: rw(8),
    elevation: 3,
  },
  cardFlat: {
    backgroundColor: '#FFFFFF',
    borderRadius: rw(12),
    padding: rw(16),
    marginBottom: rh(16),
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },

  // Button Styles
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: rh(12),
    paddingHorizontal: rw(24),
    borderRadius: rw(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: rf(16),
    fontWeight: '600',
  },
  buttonOutline: {
    backgroundColor: 'transparent',
    paddingVertical: rh(12),
    paddingHorizontal: rw(24),
    borderRadius: rw(8),
    borderWidth: 1,
    borderColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOutlineText: {
    color: '#007AFF',
    fontSize: rf(16),
    fontWeight: '600',
  },

  // Input Styles
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: rw(8),
    paddingHorizontal: rw(16),
    paddingVertical: rh(12),
    fontSize: rf(16),
    color: '#000000',
    backgroundColor: '#FFFFFF',
  },
  inputFocused: {
    borderColor: '#007AFF',
    borderWidth: 2,
  },

  // Shadow Styles
  shadowSm: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: rh(1)},
    shadowOpacity: 0.05,
    shadowRadius: rw(2),
    elevation: 1,
  },
  shadowMd: {
    shadowColor: '#000',
    shadowOffset: {width: rh(2), height: rh(2)},
    shadowOpacity: 0.1,
    shadowRadius: rw(4),
    elevation: 3,
  },
  shadowLg: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: rh(4)},
    shadowOpacity: 0.15,
    shadowRadius: rw(8),
    elevation: 5,
  },

  // Border Styles
  borderTop: {
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  borderRounded: {
    borderRadius: rw(8),
  },
  borderCircle: {
    borderRadius: rw(999),
  },

  // Divider
  divider: {
    height: 1,
    backgroundColor: '#E5E5E5',
    marginVertical: rh(16),
  },

  // Full Width
  fullWidth: {
    width: wp(100),
  },

  // Absolute Positioning
  absoluteFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default commonStyles;
