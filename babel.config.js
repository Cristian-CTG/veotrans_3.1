module.exports = {
  presets: [
    ['module:metro-react-native-babel-preset', { disableImportExportTransform: false }],
    [
      '@babel/preset-env',
      {
        targets: { android: '4.4' },
        forceAllTransforms: true,
        loose: true,
        modules: false
      },
    ],
  ],
};
