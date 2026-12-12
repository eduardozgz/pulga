import { z } from "zod/v4";

// index.html loads /config.js before the application. A container of the
// image writes that file when it starts; the development server answers it.
export const env = z
  .object({ BACKEND_BASE_URL: z.string().min(1) })
  .parse({ BACKEND_BASE_URL: window.__APP_CONFIG__?.backendBaseUrl });
