import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { completeText } from "@/lib/ai-provider.server";
import { runAi } from "@/lib/ai-route.server";
import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { GlobalRulesInput, Proposal, VoiceGuideInput, VoiceInput } from "@/lib/api-schemas/voice";
import { buildAnalysisSystemPrompt, countWords, PROPOSALS_JSON_SCHEMA, sanitizeProposals } from "@/lib/voice-prompts";

export const Route = createFileRoute("/api/public/rule-proposals")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "proposeRuleUpdates",
        summary: "Compares a text with the active voice and global rules and proposes rule updates.",
        input: z.object({
          text: z.string().max(30000),
          activeVoice: VoiceInput,
          globalRules: GlobalRulesInput,
          voiceGuide: VoiceGuideInput.optional(),
        }),
        output: z.object({ proposals: z.array(Proposal) }),
        handler: async ({ input }) => {
          // Too little text shows no recurring trait, so no model call is made.
          if (countWords(input.text) < 25) return { proposals: [] };
          const raw = await runAi(() =>
            completeText({
              system: buildAnalysisSystemPrompt(input.activeVoice, input.globalRules, input.voiceGuide),
              user: `TEXT TO ANALYZE:\n${input.text}`,
              json: { name: "rule_proposals", schema: PROPOSALS_JSON_SCHEMA },
            }),
          );
          let parsed: unknown;
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw apiError(502, "The AI could not finish. Try again.");
          }
          return { proposals: sanitizeProposals(parsed, input.activeVoice, input.globalRules) };
        },
      }),
    ),
  },
});
