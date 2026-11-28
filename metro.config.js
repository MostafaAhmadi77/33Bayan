// فونت سراسری: ماژول «fontjsx» (runtime سفارشی JSX در src/lib/fontjsx) باید
// از هر جایی، حتی کدهای داخل node_modules، پیدا شود.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  fontjsx: path.resolve(__dirname, 'src/lib/fontjsx'),
};
module.exports = config;
