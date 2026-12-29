import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["app/list-page.tsx", "app/canvas.tsx"],
    rules: {
      // The ported Page mutates module-level board data and DOM styles the same way the canvas source does.
      "react-hooks/immutability": "off",
      "react-hooks/globals": "off",
    },
  },
]);

export default eslintConfig;
