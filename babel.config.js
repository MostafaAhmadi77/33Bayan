// فونت سراسری Vazirmatn: JSX از مسیر src/lib/fontjsx می‌گذرد تا به هر
// Text و TextInput خانواده‌ی فونت متناسب با وزنش اضافه شود.
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: '@/lib/fontjsx' }]],
  };
};
