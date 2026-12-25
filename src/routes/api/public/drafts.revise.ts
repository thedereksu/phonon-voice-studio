import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { completeText } from "@/lib/ai-provider.server";
import { runAi } from "@/lib/ai-route.server";
import { apiHandlers, apiPost } from "@/lib/api-route";
import { GlobalRulesInput, LengthTargetInput, VoiceInput } from "@/lib/api-schemas/voice";
import { buildRevisionSystemPrompt } from "@/lib/voice-prompts";

export const Route = createFileRoute("/api/public/drafts/revise")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reviseDraft",
        summary: "Repairs only the listed rule violations in a draft and keeps the rest of the wording.",
        input: z.object({
          draft: z.string().trim().min(1).max(30000),
          failedRules: z.array(z.string().max(300)).min(1).max(40),
          activeVoice: VoiceInput,
          globalRules: GlobalRulesInput,
          lengthTarget: LengthTargetInput.optional(),
        }),
        output: z.object({ draft: z.string() }),
        handler: async ({ input }) => {
          const system = buildRevisionSystemPrompt({
            voice: input.activeVoice,
            global: input.globalRules,
            length: input.lengthTarget,
            failedRules: input.failedRules,
          });
          const draft = await runAi(() => completeText({ system, user: `DRAFT TO FIX:\n${input.draft}` }));
          return { draft };
        },
      }),
    ),
  },
});
