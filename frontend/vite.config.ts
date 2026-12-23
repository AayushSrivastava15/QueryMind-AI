import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || "http://localhost:8080";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        // Point to modular source entry so Rollup tree-shakes unused Three.js engines
        // and splits Three.js cleanly below the 500 kB chunk threshold.
        three: "three/src/Three.js",
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("/react-router")) {
              return "react-vendor";
            }
            if (id.includes("/motion/") || id.includes("/framer-motion/")) {
              return "motion";
            }
            if (id.includes("/firebase/") || id.includes("/@firebase/")) {
              return "firebase";
            }
            if (id.includes("/@codemirror/") || id.includes("/@lezer/")) {
              return "codemirror";
            }
            if (id.includes("/three/src/renderers/")) {
              return "three-renderers";
            }
            if (id.includes("/three/")) {
              return "three-core";
            }
            if (id.includes("/@react-three/") || id.includes("/three-stdlib/")) {
              return "r3f-vendor";
            }
            return undefined;
          },
        },
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: "./src/test/setup.ts",
    },
  };
});
