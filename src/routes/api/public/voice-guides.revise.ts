import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { completeText } from "@/lib/ai-provider.server";
import { runAi } from "@/lib/ai-route.server";
import { apiHandlers, apiPost } from "@/lib/api-route";
import { ProposalSection, VoiceGuideInput } from "@/lib/api-schemas/voice";
import { buildGuideRevisionSystemPrompt, MAX_GUIDE_CHARS } from "@/lib/voice-prompts";

export const Route = createFileRoute("/api/public/voice-guides/revise")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "updateVoiceGuide",
        summary: "Rewrites a voice guide with the changes the person approved.",
        input: z.object({
          guide: VoiceGuideInput.min(1),
          approved: z
            .array(z.object({ section: ProposalSection, label: z.string().max(160), detail: z.string().max(300) }))
            .min(1)
            .max(8),
        }),
        output: z.object({ guide: z.string() }),
        handler: async ({ input }) => {
          const changes = input.approved.map((c) => `- [${c.section}] ${c.label}${c.detail ? ` (${c.detail})` : ""}`).join("\n");
          const guide = await runAi(() =>
            completeText({
              system: buildGuideRevisionSystemPrompt(),
              user: `APPROVED CHANGES:\n${changes}\n\nCURRENT GUIDE:\n"""\n${input.guide}\n"""`,
            }),
          );
          return { guide: guide.slice(0, MAX_GUIDE_CHARS) };
        },
      }),
    ),
  },
});
