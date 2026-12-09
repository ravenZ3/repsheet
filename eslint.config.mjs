import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The site's images are small pixel-art sprites and animated GIFs drawn
    // with image-rendering: pixelated. next/image would resample them (blurring
    // the pixels) for almost no size saving, so plain <img> is deliberate.
    rules: { "@next/next/no-img-element": "off" },
  },
  {
    // Plain CommonJS config files and one-off Node scripts.
    files: ["**/*.js", "**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "extension/dist/**",
    ".vercel/**",
  ]),
]);
