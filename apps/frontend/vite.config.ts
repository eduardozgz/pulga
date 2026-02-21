import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({}) => {
  return {
    plugins: [tailwindcss(), react(), tsconfigPaths()],
    server: {
      host: true,
      allowedHosts: ["host.docker.internal"],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            // React ecosystem
            if (
              id.includes("node_modules/react/") ||
              id.includes("node_modules/react-dom/") ||
              id.includes("node_modules/scheduler/")
            ) {
              return "react-vendor";
            }

            // React Router
            if (
              id.includes("node_modules/react-router") ||
              id.includes("node_modules/react-router-typesafe-routes")
            ) {
              return "react-router";
            }

            // tanstack
            if (id.includes("node_modules/@tanstack")) {
              return "tanstack-vendor";
            }

            // i18next
            if (
              id.includes("node_modules/i18next") ||
              id.includes("node_modules/react-i18next")
            ) {
              return "i18n-vendor";
            }

            // UI components and icons
            if (id.includes("node_modules/@mui")) {
              return "ui-vendor";
            }

            // Other node_modules
            if (id.includes("node_modules/")) {
              return "vendor";
            }
          },
        },
      },
    },
  };
});
