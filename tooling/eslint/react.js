import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig } from "eslint/config";

/** @type {Awaited<import('typescript-eslint').Config>} */
export default defineConfig([
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: {
      react: reactPlugin,
    },
    rules: {
      ...reactPlugin.configs["jsx-runtime"].rules,
    },
    extends: [reactRefresh.configs.vite, reactHooks.configs.flat.recommended],
    languageOptions: {
      globals: {
        React: "writable",
      },
    },
  },
]);
