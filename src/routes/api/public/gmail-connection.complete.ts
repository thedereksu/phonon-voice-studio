import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { GmailConnection } from "@/lib/api-schemas/gmail";
import { runGmail } from "@/lib/gmail-route.server";

export const Route = createFileRoute("/api/public/gmail-connection/complete")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "completeGmailConnection",
        summary: "Finishes the Gmail consent: swaps the one-time code for the connection and saves it for this person.",
        input: z.object({ code: z.string().min(1).max(2000) }),
        output: GmailConnection,
        handler: async ({ input, userId }) => {
          const { completeGmailConnect, gmailStatus } = await import("@/lib/gmail.server");
          try {
            await completeGmailConnect(userId, input.code);
          } catch (error) {
            console.error("[gmail] completing the connection failed", error);
            throw apiError(502, "Gmail could not be connected. Try again.");
          }
          return runGmail(() => gmailStatus(userId));
        },
      }),
    ),
  },
});
