import { describe, expect, test } from "bun:test";

import { generateDraft } from "./draftGenerator";
import { includedCount, visibleItems } from "./importFilter";
import { analyzeDraft, applyProposals } from "./ruleAnalyzer";
import { createSeedState, sampleWithIssues } from "./seedData";
import { applyFix, countWords, progressLabel, runStyleCheck } from "./styleCheck";
import type { LengthTarget } from "./types";

const now = new Date("2026-12-24T12:00:00Z");
const seed = () => createSeedState(now);
const none: LengthTarget = { mode: "none", words: 200, minutes: 1.5 };
const kinds = (text: string, s = seed(), target = none) =>
  runStyleCheck(text, s.global, s.voices[0], target).map((f) => f.kind);

describe("style check", () => {
  test("flags a banned word with its count", () => {
    const s = seed();
    const flags = runStyleCheck("We delve in. They delve again.", s.global, s.voices[0], none);
    expect(flags).toHaveLength(1);
    expect(flags[0].snippet).toBe("delve");
    expect(flags[0].count).toBe(2);
  });

  test("combines global and voice banned words", () => {
    const s = seed();
    const voice = { ...s.voices[0], extraBannedWords: ["synergy"] };
    expect(runStyleCheck("Pure synergy.", s.global, voice, none)[0].id).toBe("banned-synergy");
    expect(runStyleCheck("Pure synergy.", s.global, s.voices[0], none)).toHaveLength(0);
  });

  test("em-dashes are flagged only while disallowed", () => {
    const s = seed();
    expect(kinds("One — two", s)).toEqual(["emdash"]);
    s.global.disallowEmDashes = false;
    expect(kinds("One — two", s)).toEqual([]);
  });

  test("exclamation marks are flagged above the limit of 1", () => {
    expect(kinds("Hi!")).toEqual([]);
    expect(kinds("Hi! There!")).toEqual(["exclamation"]);
  });

  test("bold spans are flagged above the limit of 2", () => {
    expect(kinds("**a** **b**")).toEqual([]);
    expect(kinds("**a** **b** **c**")).toEqual(["bold"]);
  });

  test("length is flagged more than 15% under or over the target", () => {
    const target: LengthTarget = { mode: "words", words: 100, minutes: 1 };
    const text = (n: number) => Array(n).fill("word").join(" ");
    expect(kinds(text(84), seed(), target)).toEqual(["length"]);
    expect(kinds(text(85), seed(), target)).toEqual([]);
    expect(kinds(text(115), seed(), target)).toEqual([]);
    expect(kinds(text(116), seed(), target)).toEqual(["length"]);
  });

  test("speaking time runs at 140 words per minute", () => {
    const text = Array(142).fill("word").join(" ");
    expect(progressLabel(text, { mode: "time", words: 200, minutes: 1.5 })).toBe("~1m 01s / 1m 30s");
    expect(progressLabel(text, { mode: "words", words: 200, minutes: 1.5 })).toBe("142 / 200 words");
  });

  test("quick fixes clear their flags", () => {
    const s = seed();
    let text = sampleWithIssues;
    expect(kinds(text)).toContain("emdash");
    text = applyFix(text, "replace_emdash", s.global);
    text = applyFix(text, "remove_exclamations", s.global);
    text = applyFix(text, "remove_bold", s.global);
    const left = kinds(text);
    expect(left).not.toContain("emdash");
    expect(left).not.toContain("exclamation");
    expect(left).not.toContain("bold");
    expect(text).not.toContain("—");
  });
});

describe("draft generator", () => {
  const s = seed();
  const prompt = "ask to move our meeting to Thursday";

  test("every default voice gives a clean draft that includes the prompt", () => {
    for (const voice of s.voices) {
      const draft = generateDraft({ voice, prompt, replyContext: "", target: none, global: s.global });
      expect(draft).toContain(prompt);
      expect(draft).not.toContain("—");
      expect(runStyleCheck(draft, s.global, voice, none)).toEqual([]);
    }
  });

  test("Gmail opens with a greeting and ends with its sign-off", () => {
    const draft = generateDraft({ voice: s.voices[0], prompt, replyContext: "", target: none, global: s.global });
    expect(draft.startsWith("Hello,")).toBe(true);
    expect(draft.endsWith("Best regards,")).toBe(true);
  });

  test("lands within 15% of a word or time target", () => {
    for (const voice of s.voices) {
      for (const words of [60, 100, 200, 350, 600]) {
        const draft = generateDraft({ voice, prompt, replyContext: "", target: { mode: "words", words, minutes: 1 }, global: s.global });
        const ratio = countWords(draft) / words;
        expect(ratio).toBeGreaterThanOrEqual(0.85);
        expect(ratio).toBeLessThanOrEqual(1.15);
      }
      const timed = generateDraft({ voice, prompt, replyContext: "", target: { mode: "time", words: 0, minutes: 1.5 }, global: s.global });
      expect(Math.abs(countWords(timed) / 210 - 1)).toBeLessThanOrEqual(0.15);
    }
  });

  test("a short casual message gets a shorter, casual reply", () => {
    const base = generateDraft({ voice: s.voices[0], prompt, replyContext: "", target: none, global: s.global });
    const reply = generateDraft({ voice: s.voices[0], prompt, replyContext: "Hey! Can't make it today, thanks.", target: none, global: s.global });
    expect(reply.startsWith("Hi,")).toBe(true);
    expect(countWords(reply)).toBeLessThan(countWords(base));
  });

  test("a custom voice uses its own sign-off", () => {
    const voice = { ...s.voices[0], id: "x", isDefault: false, mappedConnector: undefined, name: "Newsletter", signOff: "Until next time," };
    const draft = generateDraft({ voice, prompt, replyContext: "", target: none, global: s.global });
    expect(draft.endsWith("Until next time,")).toBe(true);
  });
});

describe("rule analyzer", () => {
  const long =
    "Hello,\n\nI'm writing about the plan. I think we should move the date. I think it's the right call. I think you'll agree. We can't wait much longer — the room is booked!\n\nThanks so much!\n\nCheers,";

  test("very short text proposes nothing", () => {
    const s = seed();
    expect(analyzeDraft("Too short to tell.", s.voices[0], s.global)).toEqual([]);
  });

  test("proposes sign-off, em-dash, exclamation, formality and opening updates", () => {
    const s = seed();
    const types = analyzeDraft(long, s.voices[0], s.global).map((p) => `${p.type}:${p.value}`);
    expect(types).toContain("set_signoff:Cheers,");
    expect(types).toContain("toggle_em_dash:allow");
    expect(types).toContain("lower_exclamation_limit:2");
    expect(types).toContain("update_formality:casual");
    expect(types.some((t) => t.startsWith("add_rule:Often opens sentences with \"I think\""))).toBe(true);
  });

  test("applying proposals changes the voice and the global rules", () => {
    const s = seed();
    const next = applyProposals(s, s.voices[0].id, analyzeDraft(long, s.voices[0], s.global));
    expect(next.voices[0].signOff).toBe("Cheers,");
    expect(next.voices[0].formality).toBe("casual");
    expect(next.global.disallowEmDashes).toBe(false);
    expect(next.global.maxExclamationMarks).toBe(2);
    expect(next.voices[1].signOff).toBeUndefined();
  });
});

describe("import filters", () => {
  test("date range, forwarded, automated and group filters each hide items", () => {
    const gmail = seed().connectors[0].exclusions;
    expect(includedCount(gmail, now)).toEqual({ included: 5, total: 5 });
    expect(visibleItems({ ...gmail, dateRange: "3m" }, now).map((i) => i.id)).toEqual(["g1", "g2"]);
    expect(visibleItems({ ...gmail, dateRange: "6m" }, now)).toHaveLength(3);
    expect(visibleItems({ ...gmail, dateRange: "1y" }, now)).toHaveLength(4);
    expect(visibleItems({ ...gmail, skipForwarded: true, skipAutomated: true }, now)).toHaveLength(3);
    expect(visibleItems({ ...gmail, excludedGroups: ["Personal"] }, now)).toHaveLength(3);
  });
});
