import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "dist/**",
      "build/**",
      "node_modules/**",
      ".infrastructure/**",
      "public/**",
      "site/vendor/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["scripts/**/*.mjs", "site/data/**/*.mjs", "api/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    files: ["site/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: {
        ...globals.browser,
        Alpine: "readonly",
      },
    },
  },
];
