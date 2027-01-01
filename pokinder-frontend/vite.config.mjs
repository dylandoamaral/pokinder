import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { compression } from "vite-plugin-compression2";

const CONFIGURATION_DIRECTORY = fileURLToPath(new URL("../configuration", import.meta.url));
const EXPOSED_VARIABLES = ["VERSION", "BACKEND_HOST", "BACKEND_PORT", "MINIO_HOST", "MINIO_PORT"];

// Expose only the variables needed by the frontend, since the configuration also holds secrets.
function exposeConfiguration() {
  // The "shared" mode makes Vite read both .env and .env.shared.
  const configuration = loadEnv("shared", CONFIGURATION_DIRECTORY, EXPOSED_VARIABLES);

  EXPOSED_VARIABLES.filter((name) => name in configuration).forEach((name) => {
    process.env[`VITE_${name}`] ??= configuration[name];
  });
}

export default defineConfig(({ mode }) => {
  // The production build receives its variables from the Dockerfile and the tests define their own.
  if (mode === "development") exposeConfiguration();

  return {
    plugins: [
      react({ include: /\.(js|jsx)$/ }),
      // Precompress assets so nginx serves .br/.gz files without compressing on each request.
      compression({ algorithms: ["brotliCompress", "gzip"], threshold: 1024 }),
    ],
    // The sources contain JSX in .js files.
    esbuild: { loader: "jsx", include: /(src|test)\/.*\.jsx?$/, exclude: [] },
    optimizeDeps: { esbuildOptions: { loader: { ".js": "jsx" } } },
    server: { port: 3000 },
    build: {
      outDir: "build",
      // nginx serves and caches hashed files under /static/.
      assetsDir: "static",
    },
    test: {
      environment: "jsdom",
      globals: true,
      include: ["test/**/*.test.js"],
      env: {
        VITE_BACKEND_HOST: "localhost",
        VITE_BACKEND_PORT: "8000",
        VITE_MINIO_HOST: "localhost",
        VITE_MINIO_PORT: "9000",
      },
    },
  };
});
