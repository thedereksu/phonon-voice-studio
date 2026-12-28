import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { completeText } from "@/lib/ai-provider.server";
import { runAi } from "@/lib/ai-route.server";
import { apiHandlers, apiPost } from "@/lib/api-route";
import { GlobalRulesInput, LengthTargetInput, ManualSampleInput, VoiceGuideInput, VoiceInput } from "@/lib/api-schemas/voice";
import { buildDraftSystemPrompt } from "@/lib/voice-prompts";

export const Route = createFileRoute("/api/public/drafts")({
  server: {
    handlers: apiHandlers(
      apiPost({
        public: true,
        name: "generateDraft",
        summary: "Writes a draft in the active voice, following every global and voice rule.",
        input: z.object({
          prompt: z.string().trim().min(1).max(4000),
          activeVoice: VoiceInput,
          globalRules: GlobalRulesInput,
          replyContext: z.string().max(8000).optional(),
          lengthTarget: LengthTargetInput.optional(),
          manualSamples: z.array(ManualSampleInput).max(5).optional(),
          voiceGuide: VoiceGuideInput.optional(),
        }),
        output: z.object({ draft: z.string() }),
        handler: async ({ input }) => {
          const system = buildDraftSystemPrompt({
            voice: input.activeVoice,
            global: input.globalRules,
            replyContext: input.replyContext,
            length: input.lengthTarget,
            manualSamples: input.manualSamples,
            voiceGuide: input.voiceGuide,
          });
          const draft = await runAi(() => completeText({ system, user: `Write this: ${input.prompt}` }));
          return { draft };
        },
      }),
    ),
  },
});
