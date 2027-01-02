import { z } from "zod/v4";

// reconnectRequired: the person connected before, but Google's access must be renewed.
export const GmailConnection = z.object({
  connected: z.boolean(),
  reconnectRequired: z.boolean(),
  email: z.string().nullable(),
});
