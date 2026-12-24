import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { jsdoc } from 'eslint-plugin-jsdoc';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';
import svelteConfig from './svelte.config.js';

export default defineConfig([
  globalIgnores(['dist/', 'node_modules/', 'test-results/', 'playwright-report/', 'coverage/', '.tmp/', 'android/']),
  js.configs.recommended,
  ...svelte.configs.recommended,
  jsdoc({ config: 'flat/recommended-typescript-flavor' }),
  {
    rules: {
      'jsdoc/require-jsdoc': ['warn', { publicOnly: true }],
      'jsdoc/tag-lines': 'off',
      // Data read back from storage has no known type until it is checked.
      'jsdoc/reject-any-type': 'off',
    },
  },
  { languageOptions: { globals: { ...globals.browser } } },
  { files: ['*.config.js', 'tests/**/*.js', '**/*.test.js'], languageOptions: { globals: { ...globals.node } } },
  { files: ['**/*.svelte', '**/*.svelte.js'], languageOptions: { parserOptions: { svelteConfig } } },
  {
    // The rules stay deterministic: the same seed and shots always replay the same game.
    files: ['src/game/**/*.js', 'src/modes/**/*.js'],
    ignores: ['**/*.test.js'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'performance'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random' },
        { object: 'Date', property: 'now' },
      ],
    },
  },
]);
