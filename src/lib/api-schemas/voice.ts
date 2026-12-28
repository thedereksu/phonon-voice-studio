// Shapes the phone sends to the AI operations. Limits bound how much text one call can send to the model.
import { z } from "zod/v4";

export const Formality = z.enum(["casual", "balanced", "formal"]);

export const VoiceInput = z.object({
  name: z.string().max(80),
  description: z.string().max(1000),
  formality: Formality,
  signOff: z.string().max(120).optional(),
  customRules: z.array(z.string().max(300)).max(40),
  extraBannedWords: z.array(z.string().max(60)).max(100),
});

export const GlobalRulesInput = z.object({
  bannedWords: z.array(z.string().max(60)).max(200),
  disallowEmDashes: z.boolean(),
  maxExclamationMarks: z.number().int().min(0).max(50),
  maxBoldSpans: z.number().int().min(0).max(50),
  generalNotes: z.array(z.string().max(300)).max(40),
});

// "words" carries a word count, "time" carries minutes of speaking at 140 words per minute.
export const LengthTargetInput = z.object({
  mode: z.literal("words"),
  amount: z.number().positive().max(3000),
});

export const ManualSampleInput = z.object({
  title: z.string().max(120),
  text: z.string().max(6000),
});

export const ProposalType = z.enum([
  "add_rule",
  "add_banned_word",
  "set_signoff",
  "update_formality",
  "toggle_em_dash",
  "lower_exclamation_limit",
]);

// "global" changes the rules shared by every voice, "profile" changes the active voice only.
export const ProposalSection = z.enum(["global", "profile"]);

export const VoiceGuideInput = z.string().max(12000);

export const Proposal = z.object({
  type: ProposalType,
  section: ProposalSection,
  label: z.string(),
  detail: z.string(),
  value: z.string(),
});

export type VoiceInputT = z.output<typeof VoiceInput>;
export type GlobalRulesInputT = z.output<typeof GlobalRulesInput>;
export type LengthTargetInputT = z.output<typeof LengthTargetInput>;
export type ManualSampleInputT = z.output<typeof ManualSampleInput>;
export type ProposalT = z.output<typeof Proposal>;
