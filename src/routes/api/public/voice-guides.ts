import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { completeText } from "@/lib/ai-provider.server";
import { runAi } from "@/lib/ai-route.server";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { ManualSampleInput } from "@/lib/api-schemas/voice";
import { buildGuideSystemPrompt, buildGuideUserMessage, guideRefusal, MAX_GUIDE_CHARS } from "@/lib/voice-prompts";

export const Route = createFileRoute("/api/public/voice-guides")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "buildVoiceGuide",
        summary: "Builds a writing voice guide from pasted samples and optional instructions.",
        input: z.object({
          name: z.string().trim().min(1).max(80),
          category: z.string().trim().max(80).optional(),
          samples: z.array(ManualSampleInput).max(6),
          instructions: z.string().max(2000).optional(),
        }),
        output: z.object({ guide: z.string() }),
        handler: async ({ input }) => {
          // Nothing to learn from: say so instead of letting the model invent a voice.
          const refusal = guideRefusal(input);
          if (refusal) throw apiError(400, refusal);
          const guideInput = { ...input, category: input.category || input.name };
          const guide = await runAi(() =>
            completeText({ system: buildGuideSystemPrompt(guideInput), user: buildGuideUserMessage(guideInput) }),
          );
          return { guide: guide.slice(0, MAX_GUIDE_CHARS) };
        },
      }),
    ),
  },
});
