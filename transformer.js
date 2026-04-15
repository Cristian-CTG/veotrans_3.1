const upstreamTransformer = require('metro-react-native-babel-transformer');

module.exports.transform = function(src, filename, options) {
  return upstreamTransformer.transform(src, filename, options);
};
