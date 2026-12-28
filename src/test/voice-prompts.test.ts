import { describe, expect, it } from "vitest";

import type { GlobalRulesInputT, VoiceInputT } from "@/lib/api-schemas/voice";
import { buildDraftSystemPrompt, guideRefusal, NO_SAMPLES_MESSAGE, sanitizeProposals } from "@/lib/voice-prompts";

const voice: VoiceInputT = { name: "Gmail", description: "", formality: "balanced", signOff: "Best,", customRules: [], extraBannedWords: [] };
const global: GlobalRulesInputT = { bannedWords: ["delve"], disallowEmDashes: true, maxExclamationMarks: 1, maxBoldSpans: 2, generalNotes: [] };
const p = (type: string, value: string) => ({ type, value, label: "Change", detail: "Seen in the text." });

describe("voice update proposals", () => {
  it("never weakens a global rule", () => {
    const out = sanitizeProposals({ proposals: [p("toggle_em_dash", "allow"), p("lower_exclamation_limit", "3")] }, voice, global);
    expect(out).toEqual([]);
  });

  it("keeps a tightening and marks it global", () => {
    const loose = { ...global, disallowEmDashes: false };
    const out = sanitizeProposals({ proposals: [p("toggle_em_dash", "disallow"), p("lower_exclamation_limit", "0")] }, voice, loose);
    expect(out.map((x) => [x.type, x.section])).toEqual([
      ["toggle_em_dash", "global"],
      ["lower_exclamation_limit", "global"],
    ]);
  });

  it("marks voice habits as profile changes", () => {
    const out = sanitizeProposals({ proposals: [p("set_signoff", "Cheers,"), p("add_rule", "Main point in the first 2 sentences")] }, voice, global);
    expect(out.map((x) => x.section)).toEqual(["profile", "profile"]);
  });
});

describe("voice guide", () => {
  it("refuses to build from nothing and points to pasted samples", () => {
    expect(guideRefusal({ samples: [{ title: "", text: "  " }] })).toBe(NO_SAMPLES_MESSAGE);
    expect(NO_SAMPLES_MESSAGE).toMatch(/not connected/);
  });

  it("builds from pasted samples or from instructions alone", () => {
    expect(guideRefusal({ samples: [{ title: "", text: "Hi Sam, quick note." }] })).toBeNull();
    expect(guideRefusal({ samples: [], instructions: "No exclamation marks." })).toBeNull();
  });

  it("asks drafts to stay within 10% of the length target", () => {
    const prompt = buildDraftSystemPrompt({ voice, global, length: { mode: "words", amount: 200 } });
    expect(prompt).toContain("between 180 and 220 words");
  });
});
