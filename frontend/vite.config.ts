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
            if (id.includes("commonjsHelpers")) {
              return "react-vendor";
            }
            if (!id.includes("node_modules")) return undefined;
            if (
              id.includes("/node_modules/react/") ||
              id.includes("/node_modules/react-dom/") ||
              id.includes("/node_modules/react-router") ||
              id.includes("/node_modules/scheduler/")
            ) {
              return "react-vendor";
            }
            if (id.includes("/node_modules/motion/") || id.includes("/node_modules/framer-motion/")) {
              return "motion";
            }
            if (id.includes("/node_modules/firebase/") || id.includes("/node_modules/@firebase/")) {
              return "firebase";
            }
            if (id.includes("/node_modules/@codemirror/") || id.includes("/node_modules/@lezer/")) {
              return "codemirror";
            }
            if (id.includes("/node_modules/three/src/renderers/")) {
              return "three-renderers";
            }
            if (id.includes("/node_modules/three/")) {
              return "three-core";
            }
            if (
              id.includes("/node_modules/@react-three/") ||
              id.includes("/node_modules/three-stdlib/") ||
              id.includes("/node_modules/three-mesh-bvh/")
            ) {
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
