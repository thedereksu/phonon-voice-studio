// Builds the instructions sent to the AI for each call. Pure text in, text out: no provider code here.
import type {
  GlobalRulesInputT,
  LengthTargetInputT,
  ManualSampleInputT,
  ProposalT,
  VoiceInputT,
} from "./api-schemas/voice";

export const WORDS_PER_MINUTE = 140;
export const MAX_TARGET_WORDS = 3000;

/** The requested length in words, or null when no target is set. */
export function targetWordCount(length: LengthTargetInputT | undefined): number | null {
  if (!length) return null;
  const words = length.mode === "time" ? length.amount * WORDS_PER_MINUTE : length.amount;
  return Math.min(MAX_TARGET_WORDS, Math.max(1, Math.round(words)));
}

/** Global and voice banned words, lowercased, without duplicates. */
export function allBannedWords(global: GlobalRulesInputT, voice: VoiceInputT): string[] {
  const seen = new Set<string>();
  for (const raw of [...global.bannedWords, ...voice.extraBannedWords]) {
    const w = raw.trim().toLowerCase();
    if (w) seen.add(w);
  }
  return [...seen];
}

const FORMALITY: Record<VoiceInputT["formality"], string> = {
  casual: "Casual: relaxed, conversational, contractions are welcome.",
  balanced: "Balanced: clear and friendly, neither stiff nor chatty.",
  formal: "Formal: polished and respectful, no contractions or slang.",
};

function bullets(items: string[]): string {
  return items.map((i) => `- ${i.trim()}`).join("\n");
}

function voiceSection(voice: VoiceInputT): string {
  const parts = [`VOICE: ${voice.name}`];
  if (voice.description.trim()) parts.push(`Tone and pacing: ${voice.description.trim()}`);
  parts.push(`Formality: ${FORMALITY[voice.formality]}`);
  const rules = voice.customRules.filter((r) => r.trim());
  if (rules.length) parts.push(`Rules for this voice:\n${bullets(rules)}`);
  return parts.join("\n");
}

function globalSection(global: GlobalRulesInputT, voice: VoiceInputT): string {
  const lines: string[] = [];
  const banned = allBannedWords(global, voice);
  if (banned.length) {
    lines.push(
      `Never use these words or phrases, in any form (plural, -ed, -ing included): ${banned.join(", ")}.`,
    );
  }
  lines.push(
    global.disallowEmDashes
      ? "Use zero em-dashes (the character —). Use a comma, a period or parentheses instead."
      : "Em-dashes are allowed.",
  );
  lines.push(
    global.maxExclamationMarks === 0
      ? "Use zero exclamation marks."
      : `Use at most ${global.maxExclamationMarks} exclamation mark(s) in the whole text.`,
  );
  lines.push(
    global.maxBoldSpans === 0
      ? "Use no bold text (no **double asterisks**)."
      : `Use at most ${global.maxBoldSpans} bold span(s) written as **text**.`,
  );
  const notes = global.generalNotes.filter((n) => n.trim());
  if (notes.length) lines.push(`General notes:\n${bullets(notes)}`);
  return `HARD RULES (every one applies, no exceptions):\n${bullets(lines)}`;
}

function signOffSection(voice: VoiceInputT): string {
  const signOff = voice.signOff?.trim();
  return signOff
    ? `SIGN-OFF: End the text with exactly this sign-off on its own final line: ${signOff}`
    : "SIGN-OFF: Do not add a closing sign-off line unless the writing task itself clearly needs one.";
}

function lengthSection(length: LengthTargetInputT | undefined): string | null {
  const words = targetWordCount(length);
  if (!words || !length) return null;
  const low = Math.round(words * 0.9);
  const high = Math.round(words * 1.1);
  const why =
    length.mode === "time"
      ? ` (about ${length.amount} minute(s) of speaking at ${WORDS_PER_MINUTE} words per minute)`
      : "";
  return `LENGTH: Aim for ${words} words${why}. Stay between ${low} and ${high} words, counting the sign-off.`;
}

const OUTPUT =
  'OUTPUT: Return only the finished text as plain text. No title, no preface such as "Here is your draft:", no notes, no quotation marks around it, no markdown other than bold where allowed.';

export interface DraftPromptInput {
  voice: VoiceInputT;
  global: GlobalRulesInputT;
  replyContext?: string | undefined;
  length?: LengthTargetInputT | undefined;
  manualSamples?: ManualSampleInputT[] | undefined;
}

/** The system prompt for a new draft, rebuilt from the current voice and rules on every call. */
export function buildDraftSystemPrompt(input: DraftPromptInput): string {
  const { voice, global } = input;
  const sections = [
    "You are a writing assistant that drafts text in one person's own writing voice. Follow the voice and every rule below strictly.",
    voiceSection(voice),
    globalSection(global, voice),
  ];
  const samples = (input.manualSamples ?? []).filter((s) => s.text.trim());
  if (samples.length) {
    sections.push(
      `WRITING SAMPLES by this person. Match their rhythm, vocabulary and sentence length. Do not copy their content or sentences:\n${samples
        .map((s, i) => `Sample ${i + 1}${s.title.trim() ? ` (${s.title.trim()})` : ""}:\n"""\n${s.text.trim()}\n"""`)
        .join("\n\n")}`,
    );
  }
  if (input.replyContext?.trim()) {
    sections.push(
      `REPLY CONTEXT: The text is a reply to the message below. Subtly match the sender's level of formality and how brief they are, without copying their wording. The hard rules still win over the sender's style.\n"""\n${input.replyContext.trim()}\n"""`,
    );
  }
  const length = lengthSection(input.length);
  if (length) sections.push(length);
  sections.push(signOffSection(voice), OUTPUT);
  return sections.join("\n\n");
}

/** The system prompt for a targeted repair of a draft that broke the listed rules. */
export function buildRevisionSystemPrompt(input: DraftPromptInput & { failedRules: string[] }): string {
  const { voice, global } = input;
  const sections = [
    "You are an editor. The draft you receive broke some rules of the writer's voice. Fix exactly those problems and change nothing else: keep the original wording, order, paragraphs and meaning everywhere a rule is not broken.",
    `PROBLEMS TO FIX:\n${bullets(input.failedRules)}`,
    voiceSection(voice),
    globalSection(global, voice),
  ];
  const length = lengthSection(input.length);
  if (length) sections.push(length);
  sections.push(signOffSection(voice), OUTPUT.replace("finished text", "revised draft"));
  return sections.join("\n\n");
}

/** The system prompt for comparing a text with the voice and proposing rule updates. */
export function buildAnalysisSystemPrompt(voice: VoiceInputT, global: GlobalRulesInputT): string {
  const banned = allBannedWords(global, voice);
  return [
    "You compare a piece of writing with the saved rules of a writing voice and propose updates to those rules.",
    `CURRENT VOICE: ${voice.name}
Tone: ${voice.description.trim() || "(none)"}
Formality: ${voice.formality}
Sign-off: ${voice.signOff?.trim() || "(none)"}
Custom rules: ${voice.customRules.length ? voice.customRules.join(" | ") : "(none)"}
Banned words: ${banned.length ? banned.join(", ") : "(none)"}
Em-dashes: ${global.disallowEmDashes ? "not allowed" : "allowed"}
Exclamation mark limit: ${global.maxExclamationMarks}`,
    `Propose an update only for a style trait that clearly recurs in the text or is unmistakable, and that differs from the current rules. Do not invent filler rules, do not restate rules that already exist, and do not comment on the topic of the text. If nothing qualifies, return an empty list. At most 6 proposals.`,
    `Each proposal has:
- type: one of the values below
- value: exactly as described for that type
- label: a short action in plain words, such as Set sign-off to "Cheers,"
- detail: one short sentence with the evidence from the text

Types and values:
- set_signoff: the text ends with a different sign-off than the saved one. value = the sign-off as written, such as "Cheers,".
- update_formality: the text is clearly more casual or more formal than the saved formality. value = casual, balanced or formal.
- toggle_em_dash: the text uses em-dashes (—) while they are not allowed (value = allow), or a text of 60+ words uses none while they are allowed (value = disallow).
- lower_exclamation_limit: the number of exclamation marks in the text differs from the limit in a way that suggests a new limit. value = the new limit as a whole number, such as 0.
- add_rule: a concise phrasing or pacing habit, such as short sentences or a repeated way to open. value = the rule as one short sentence.
- add_banned_word: a filler or overused word the text repeats 3 or more times and that is not banned yet. value = the single word in lowercase.`,
  ].join("\n\n");
}

export const PROPOSALS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["proposals"],
  properties: {
    proposals: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "label", "detail", "value"],
        properties: {
          type: {
            type: "string",
            enum: ["add_rule", "add_banned_word", "set_signoff", "update_formality", "toggle_em_dash", "lower_exclamation_limit"],
          },
          label: { type: "string" },
          detail: { type: "string" },
          value: { type: "string" },
        },
      },
    },
  },
} as const;

const TYPES = new Set<string>(PROPOSALS_JSON_SCHEMA.properties.proposals.items.properties.type.enum);
const norm = (s: string) => s.trim().replace(/[,.!]$/, "").toLowerCase();

/** Keeps only well-formed proposals that would change something; drops duplicates and no-ops. */
export function sanitizeProposals(raw: unknown, voice: VoiceInputT, global: GlobalRulesInputT): ProposalT[] {
  const list = (raw as { proposals?: unknown } | null)?.proposals;
  if (!Array.isArray(list)) return [];
  const banned = new Set(allBannedWords(global, voice));
  const seen = new Set<string>();
  const out: ProposalT[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    const type = p["type"];
    const label = typeof p["label"] === "string" ? p["label"].trim() : "";
    const detail = typeof p["detail"] === "string" ? p["detail"].trim() : "";
    let value = typeof p["value"] === "string" ? p["value"].trim() : "";
    if (typeof type !== "string" || !TYPES.has(type) || !label || !value) continue;

    if (type === "update_formality") {
      value = value.toLowerCase();
      if (!["casual", "balanced", "formal"].includes(value) || value === voice.formality) continue;
    } else if (type === "toggle_em_dash") {
      value = value.toLowerCase();
      if (value !== "allow" && value !== "disallow") continue;
      if ((value === "disallow") === global.disallowEmDashes) continue;
    } else if (type === "lower_exclamation_limit") {
      if (!/^\d{1,2}$/.test(value)) continue;
      value = String(Number(value));
      if (Number(value) === global.maxExclamationMarks) continue;
    } else if (type === "set_signoff") {
      if (value.length > 120 || norm(value) === norm(voice.signOff ?? "")) continue;
    } else if (type === "add_banned_word") {
      value = value.toLowerCase();
      if (value.length > 60 || banned.has(value)) continue;
    } else if (type === "add_rule") {
      if (value.length > 300 || voice.customRules.some((r) => norm(r) === norm(value))) continue;
    }
    const key = type === "add_rule" || type === "add_banned_word" ? `${type}:${norm(value)}` : type;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ type: type as ProposalT["type"], label: label.slice(0, 160), detail: detail.slice(0, 300), value });
    if (out.length === 8) break;
  }
  return out;
}

export function countWords(text: string): number {
  return text.trim().match(/\S+/g)?.length ?? 0;
}
