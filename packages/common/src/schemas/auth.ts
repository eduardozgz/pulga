import { z } from "zod/v4";

export const authSchema = {
  api: {
    getAuthProviders: {
      output: z.array(z.enum(["discord", "google"])),
    },
  },
};
