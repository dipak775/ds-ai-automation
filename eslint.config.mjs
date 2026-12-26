import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import hooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['**/node_modules/**', '**/dist/**'] },
  {
    files: ['server/**/*.{js,mjs}'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node } },
    rules: { ...js.configs.recommended.rules, 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }] }
  },
  {
    files: ['client/src/**/*.{js,jsx}', 'student-portal/src/**/*.{js,jsx}', 'public-website/src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': hooks },
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser } },
    settings: { react: { version: '18' } },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^React$' }],
      'react/jsx-uses-vars': 'error', 'react/jsx-uses-react': 'off', 'react/jsx-no-undef': 'error', 'react/jsx-key': 'warn',
      'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'warn'
    }
  }
];
