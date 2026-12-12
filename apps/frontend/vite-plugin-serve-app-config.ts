import type { Connect, Plugin } from "vite";

/**
 * The application reads its settings from /config.js, as window.__APP_CONFIG__.
 * A container of the image writes that file when it starts. This plugin
 * answers it on the development server and the preview server.
 */
export function serveAppConfig(config: Record<string, unknown>): Plugin {
  const serveConfig: Connect.NextHandleFunction = (_req, res) => {
    res.setHeader("Content-Type", "text/javascript");
    res.end(`window.__APP_CONFIG__ = ${JSON.stringify(config)};\n`);
  };
  return {
    name: "vite-plugin-serve-app-config",
    configureServer: (server) => {
      server.middlewares.use("/config.js", serveConfig);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use("/config.js", serveConfig);
    },
  };
}
