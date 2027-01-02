import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { GmailConnection } from "@/lib/api-schemas/gmail";
import { runGmail } from "@/lib/gmail-route.server";

export const Route = createFileRoute("/api/public/gmail-connection")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getGmailConnection",
        summary: "Says whether the signed-in person connected their Gmail, and which address.",
        output: GmailConnection,
        handler: async ({ userId }) => {
          const { gmailStatus } = await import("@/lib/gmail.server");
          return runGmail(() => gmailStatus(userId));
        },
      }),
      apiPost({
        name: "startGmailConnection",
        summary: "Starts Google's read-only Gmail consent for the signed-in person and returns the page to open.",
        input: z.object({ returnTo: z.string().min(1).max(300) }),
        output: z.object({ authorizationUrl: z.string() }),
        handler: async ({ input, userId, request }) => {
          const { startGmailConnect } = await import("@/lib/gmail.server");
          const authorizationUrl = await startGmailConnect(userId, request, input.returnTo);
          if (!authorizationUrl) throw apiError(400, "Gmail cannot be connected from this page.");
          return { authorizationUrl };
        },
      }),
      apiDelete({
        name: "disconnectGmail",
        summary: "Ends the signed-in person's Gmail connection and forgets its key.",
        output: GmailConnection,
        handler: async ({ userId }) => {
          const { disconnectGmail } = await import("@/lib/gmail.server");
          await disconnectGmail(userId);
          return { connected: false, reconnectRequired: false, email: null };
        },
      }),
    ),
  },
});
