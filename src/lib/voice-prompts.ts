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
  return Math.min(MAX_TARGET_WORDS, Math.max(1, Math.round(length.amount)));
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
  return `LENGTH: Aim for ${words} words. Stay between ${low} and ${high} words, counting the sign-off.`;
}

/** Who the model is on every call: the same engine, in one of three modes. */
export const ENGINE =
  'You are the Phonon writing-voice engine. You extract a person\'s real writing habits from their samples, draft strictly within those habits and rules, and propose targeted updates. Never impose default "polished AI" prose, and never invent facts or quirks the person did not state or show. You cannot reach Gmail, Google Drive, Google Classroom or any other account: work only from the text in this request.';

export const MAX_GUIDE_CHARS = 12000;

function guideSection(guide: string | undefined): string | null {
  const text = guide?.trim();
  if (!text) return null;
  return `WRITING VOICE GUIDE for this person. Follow its rhythm, paragraph length, openers, framing and structure. Its sample lines are style references only: never copy them. Use its background facts only when they are relevant to the task, and sparingly. Where it disagrees with the hard rules, the hard rules win:\n"""\n${text.slice(0, MAX_GUIDE_CHARS)}\n"""`;
}

const SILENT_CHECK =
  "SILENT CHECK before you answer: reread the text against the banned words, the punctuation and formatting limits, the sign-off and the length. Fix every violation. Do not mention the check.";

const OUTPUT =
  'OUTPUT: Return only the finished text as plain text. No title, no preface such as "Here is your draft:", no notes, no quotation marks around it, no markdown other than bold where allowed.';

export interface DraftPromptInput {
  voice: VoiceInputT;
  global: GlobalRulesInputT;
  replyContext?: string | undefined;
  length?: LengthTargetInputT | undefined;
  manualSamples?: ManualSampleInputT[] | undefined;
  voiceGuide?: string | undefined;
}

/** The system prompt for a new draft, rebuilt from the current voice and rules on every call. */
export function buildDraftSystemPrompt(input: DraftPromptInput): string {
  const { voice, global } = input;
  const sections = [
    ENGINE,
    "MODE: DRAFT. Write the requested text in this person's own voice. The hard rules below are binding unless the request itself explicitly overrides one. Match the voice's rhythm, paragraph length, opener, framing and sign-off. If the request contains the person's own text to edit, make the lightest possible changes and keep their vocabulary, rhythm and sentence structure.",
    voiceSection(voice),
    globalSection(global, voice),
  ];
  const guide = guideSection(input.voiceGuide);
  if (guide) sections.push(guide);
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
  sections.push(signOffSection(voice), SILENT_CHECK, OUTPUT);
  return sections.join("\n\n");
}

/** The system prompt for a targeted repair of a draft that broke the listed rules. */
export function buildRevisionSystemPrompt(input: DraftPromptInput & { failedRules: string[] }): string {
  const { voice, global } = input;
  const sections = [
    ENGINE,
    "MODE: DRAFT, editing the person's text with the lightest possible changes. The draft you receive broke some rules of the writer's voice. Fix exactly those problems and change nothing else: keep the original wording, order, paragraphs and meaning everywhere a rule is not broken.",
    `PROBLEMS TO FIX:\n${bullets(input.failedRules)}`,
    voiceSection(voice),
    globalSection(global, voice),
  ];
  const length = lengthSection(input.length);
  if (length) sections.push(length);
  sections.push(signOffSection(voice), SILENT_CHECK, OUTPUT.replace("finished text", "revised draft"));
  return sections.join("\n\n");
}

/** The system prompt for comparing a text with the voice and proposing rule updates. */
export function buildAnalysisSystemPrompt(voice: VoiceInputT, global: GlobalRulesInputT, voiceGuide?: string): string {
  const banned = allBannedWords(global, voice);
  const guide = voiceGuide?.trim();
  return [
    ENGINE,
    "MODE: UPDATE VOICE. Compare the text line by line with the global rules and the active voice below, and return only a short list of proposals the person can tick. Do not rewrite the guide.",
    ...(guide ? [`CURRENT VOICE GUIDE:\n"""\n${guide.slice(0, MAX_GUIDE_CHARS)}\n"""`] : []),
    `CURRENT VOICE: ${voice.name}
Tone: ${voice.description.trim() || "(none)"}
Formality: ${voice.formality}
Sign-off: ${voice.signOff?.trim() || "(none)"}
Custom rules: ${voice.customRules.length ? voice.customRules.join(" | ") : "(none)"}
Banned words: ${banned.length ? banned.join(", ") : "(none)"}
Em-dashes: ${global.disallowEmDashes ? "not allowed" : "allowed"}
Exclamation mark limit: ${global.maxExclamationMarks}`,
    `Flag only repeatable habits or deliberate corrections that differ from the current rules. Ignore typos, dates, one-off nouns and the topic of the text. Never propose weakening or removing a global rule: no allowing em-dashes, no raising the exclamation mark limit, no un-banning a word. Do not restate rules that already exist. If nothing qualifies, return an empty list. At most 6 proposals.`,
    `Each proposal has:
- type: one of the values below
- value: exactly as described for that type
- label: the exact line change in plain words, such as Set sign-off to "Cheers,"
- detail: a brief rationale, one short sentence with the evidence from the text

Types and values:
- set_signoff: the text ends with a different sign-off than the saved one. value = the sign-off as written, such as "Cheers,".
- update_formality: the text is clearly more casual or more formal than the saved formality. value = casual, balanced or formal.
- toggle_em_dash: em-dashes are allowed and a text of 60+ words uses none. value = disallow.
- lower_exclamation_limit: the text uses clearly fewer exclamation marks than the limit allows. value = the new, lower limit as a whole number, such as 0.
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

/** Which part of the guide a proposal changes: the rules shared by every voice, or this voice's profile. */
export function proposalSection(type: ProposalT["type"]): ProposalT["section"] {
  return type === "toggle_em_dash" || type === "lower_exclamation_limit" ? "global" : "profile";
}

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
      // Global rules are never weakened: only a tightening is kept.
      if (value !== "disallow" || global.disallowEmDashes) continue;
    } else if (type === "lower_exclamation_limit") {
      if (!/^\d{1,2}$/.test(value)) continue;
      value = String(Number(value));
      if (Number(value) >= global.maxExclamationMarks) continue;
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
    out.push({ type: type as ProposalT["type"], section: proposalSection(type as ProposalT["type"]), label: label.slice(0, 160), detail: detail.slice(0, 300), value });
    if (out.length === 8) break;
  }
  return out;
}

export function countWords(text: string): number {
  return text.trim().match(/\S+/g)?.length ?? 0;
}

export interface GuideInput {
  name: string;
  category: string;
  samples: ManualSampleInputT[];
  instructions?: string | undefined;
}

export const NO_SAMPLES_MESSAGE =
  "Gmail, Drive and Classroom are not connected yet, so phonon cannot read your accounts. Paste a few writing samples and it will build the voice from those.";

/** The message to show instead of calling the model, or null when there is something to build from. */
export function guideRefusal(input: Pick<GuideInput, "samples" | "instructions">): string | null {
  const hasSamples = input.samples.some((s) => s.text.trim());
  return hasSamples || input.instructions?.trim() ? null : NO_SAMPLES_MESSAGE;
}

const GUIDE_FORMAT = (name: string, category: string) => `Output exactly this Markdown and nothing else:
# ${name} — Writing Voice Guide
## 1. Global Rules
- Punctuation and formatting limits (only ones observed or requested).
- Vocabulary guardrails (avoid / prefer).
- Tone boundaries (formality, ego, humor, directness).
- Editing rule: preserve the person's vocabulary, rhythm and sentence structure.
## 2. Voice Profile: ${category}
- Purpose and context, tone and pacing (sentence length, paragraph density, formality).
- Openings and closings (recurring hooks or greetings, the exact default sign-off if it is consistent).
- Structure, arc and grounding habits (evidence, numbers, observation).
- 1-2 short verbatim sample lines, as style references only.
## 3. Background Facts
- Durable, recurring facts from the samples or instructions only. Leave this section empty when there are none.`;

/** The system prompt for building a voice guide from pasted samples and optional instructions. */
export function buildGuideSystemPrompt(input: GuideInput): string {
  return [
    ENGINE,
    `MODE: BUILD VOICE. Build the writing voice guide for "${input.name}" from the samples and instructions in the request.`,
    `Rules:
- Track recurring patterns only. Ignore one-off typos, temporary topics and text written by other people (quoted or forwarded text).
- Write testable behavioral rules, not vague adjectives: "main point in the first 2 sentences", not "concise".
- Separate permanent guardrails (section 1) from situational habits (section 2). Ignore anything that occurs once.
- State nothing you cannot point to in the samples or instructions. With instructions and no samples, record the instructions as rules and leave sample lines out.`,
    GUIDE_FORMAT(input.name, input.category),
  ].join("\n\n");
}

export function buildGuideUserMessage(input: GuideInput): string {
  const samples = input.samples.filter((s) => s.text.trim());
  const parts: string[] = [];
  if (input.instructions?.trim()) parts.push(`INSTRUCTIONS FROM THE PERSON:\n${input.instructions.trim()}`);
  parts.push(
    samples.length
      ? samples.map((s, i) => `SAMPLE ${i + 1}${s.title.trim() ? ` (${s.title.trim()})` : ""}:\n"""\n${s.text.trim()}\n"""`).join("\n\n")
      : "No writing samples were given.",
  );
  return parts.join("\n\n");
}

/** The system prompt for rewriting the full guide after the person approved the listed changes. */
export function buildGuideRevisionSystemPrompt(): string {
  return [
    ENGINE,
    "MODE: UPDATE VOICE, after approval. The person approved the changes listed in the request. Rewrite the full guide with exactly those changes applied: put a change marked global in section 1 and a change marked profile in section 2. Keep every other line, the headings and their order as they are. Never weaken or remove a global rule unless an approved change says so.",
    "OUTPUT: Return only the full guide as Markdown, with no preface and no notes.",
  ].join("\n\n");
}
