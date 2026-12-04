// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/components/ui/**/*.tsx'],
    rules: {
      // React Three Fiber uses Three.js JSX props (attach, args, uniforms, etc.)
      'react/no-unknown-property': 'off',
    },
  },
]);
