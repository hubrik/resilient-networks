// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // UI copy uses plain apostrophes on purpose
    rules: { 'react/no-unescaped-entities': 'off' },
  },
]);
