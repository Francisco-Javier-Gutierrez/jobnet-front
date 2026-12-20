import tseslint from "typescript-eslint";
import pluginVue from "eslint-plugin-vue";
import vueParser from "vue-eslint-parser";

const sharedRules = {
  // Fase 2 cerrada: prohibido `any` explícito en código fuente (tests exentos).
  "@typescript-eslint/no-explicit-any": "error",
  "@typescript-eslint/no-unused-vars": [
    "warn",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      caughtErrors: "none",
      ignoreRestSiblings: true,
    },
  ],
  "@typescript-eslint/no-empty-object-type": "warn",
  "@typescript-eslint/no-require-imports": "warn",
};

export default [
  {
    ignores: [
      ".nuxt/**",
      ".output/**",
      "dist/**",
      "node_modules/**",
      "coverage/**",
      "public/**",
      "scripts/**",
      "terraform/**",
      "test/**",
    ],
  },
  ...pluginVue.configs["flat/base"],
  ...pluginVue.configs["flat/essential"],
  ...tseslint.configs.recommended,
  {
    files: ["**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".vue"],
        sourceType: "module",
      },
    },
    rules: {
      ...sharedRules,
      // TypeScript y los auto-imports de Nuxt resuelven los identificadores.
      "no-undef": "off",
      // Nuxt usa enrutamiento por archivos: pages/layouts de una sola palabra son válidos.
      "vue/multi-word-component-names": "off",
    },
  },
  {
    files: ["**/*.{ts,mts,cts,tsx}"],
    rules: {
      ...sharedRules,
    },
  },
  {
    files: ["**/*.d.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    // Datos geográficos generados: se migrarán a JSON en la Fase 3.
    files: ["app/utils/edoMexGeoJSON.ts"],
    rules: {
      "@typescript-eslint/no-namespace": "off",
    },
  },
  {
    // Shims CommonJS de dependencias de NextAuth.
    files: ["server/shims/**/*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    // Los tests pueden usar `any` para mocks y stubs.
    files: ["**/*.test.ts", "**/*.spec.ts", "**/*.test.js", "**/*.spec.js"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/ban-ts-comment": "off",
    },
  },
];
