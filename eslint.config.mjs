import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["**/dist/**", "node_modules/**"],
  },
  {
    files: [
      "eslint.config.mjs",
      "vite.config.mjs",
      "ml_models/computer_vision/frontend/js/**/*.js",
    ],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: js.configs.recommended.rules,
  },
];
