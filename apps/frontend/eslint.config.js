import baseConfig, { restrictEnvAccess } from "@app/eslint-config/base";
import reactConfig from "@app/eslint-config/react";

/** @type {import('typescript-eslint').Config} */
export default [
  {
    ignores: [".dist/**", "public/**"],
  },
  ...baseConfig,
  ...reactConfig,
  ...restrictEnvAccess,
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.app.json", "./tsconfig.node.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
