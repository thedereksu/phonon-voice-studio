import { bannedList, countWords } from "./styleCheck";
import type { AppState, Formality, GlobalRules, ProposedRuleUpdate, VoiceProfile } from "./types";

const SIGN_OFFS =
  /^(best regards|kind regards|warm regards|regards|best wishes|best|thanks so much|many thanks|thanks|thank you|sincerely|cheers|warmly|talk soon|take care|yours truly|respectfully)[,.!]?$/i;

const FILLERS = ["very", "really", "just", "basically", "actually", "literally", "honestly", "simply"];

function normalizeSignOff(s: string | undefined): string {
  return (s ?? "").trim().replace(/[,.!]$/, "").toLowerCase();
}

function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) >= 2);
}

/** Compares a draft with the voice's rules and proposes updates. Deterministic: same text, same proposals. */
export function analyzeDraft(text: string, voice: VoiceProfile, global: GlobalRules): ProposedRuleUpdate[] {
  const out: ProposedRuleUpdate[] = [];
  const total = countWords(text);
  if (total < 25) return out;
  const add = (p: Omit<ProposedRuleUpdate, "id" | "selected">) =>
    out.push({ ...p, id: `${p.type}-${out.length}`, selected: true });

  // Sign-off: one of the last three non-empty lines.
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const signOffLine = lines.slice(-3).reverse().find((l) => SIGN_OFFS.test(l));
  if (signOffLine && normalizeSignOff(signOffLine) !== normalizeSignOff(voice.signOff)) {
    const value = `${signOffLine.replace(/[,.!]$/, "")},`;
    add({
      type: "set_signoff",
      label: `Set sign-off to "${value}"`,
      detail: voice.signOff ? `This draft ends differently from "${voice.signOff}".` : "This voice has no default sign-off yet.",
      value,
    });
  }

  const bangs = (text.match(/!/g) ?? []).length;
  if (bangs === 0 && global.maxExclamationMarks > 0) {
    add({
      type: "lower_exclamation_limit",
      label: "Lower exclamation limit to 0",
      detail: "This draft uses no exclamation marks.",
      value: "0",
    });
  } else if (bangs > global.maxExclamationMarks) {
    add({
      type: "lower_exclamation_limit",
      label: `Set exclamation limit to ${bangs}`,
      detail: `This draft uses ${bangs}; the current limit is ${global.maxExclamationMarks}.`,
      value: String(bangs),
    });
  }

  const dashes = (text.match(/—/g) ?? []).length;
  if (dashes > 0 && global.disallowEmDashes) {
    add({
      type: "toggle_em_dash",
      label: "Allow em-dashes",
      detail: dashes === 1 ? "This draft uses one." : `This draft uses ${dashes}.`,
      value: "allow",
    });
  } else if (dashes === 0 && !global.disallowEmDashes && total >= 60) {
    add({ type: "toggle_em_dash", label: "Disallow em-dashes", detail: "This draft uses none.", value: "disallow" });
  }

  const sentences = sentencesOf(text);
  const avg = sentences.length ? sentences.reduce((n, s) => n + countWords(s), 0) / sentences.length : 0;
  const contractions = (text.match(/\b\w+['’](?:m|re|ll|ve|d|s|t)\b/gi) ?? []).length;

  let formality: Formality | null = null;
  if (contractions >= 3 && voice.formality !== "casual") formality = "casual";
  else if (contractions === 0 && avg >= 22 && voice.formality !== "formal") formality = "formal";
  if (formality) {
    add({
      type: "update_formality",
      label: `Shift formality to ${formality}`,
      detail:
        formality === "casual"
          ? `This draft uses ${contractions} contractions.`
          : `Long sentences (about ${Math.round(avg)} words) and no contractions.`,
      value: formality,
    });
  }

  if (sentences.length >= 4 && avg > 0 && avg < 11) {
    const rule = `Keep sentences short, around ${Math.round(avg)} words`;
    if (!voice.customRules.some((r) => r.toLowerCase().startsWith("keep sentences short"))) {
      add({ type: "add_rule", label: "Add a pacing rule", detail: `Sentences average ${Math.round(avg)} words.`, value: rule });
    }
  }

  // Repeated opening phrase: the first two words of a sentence, used three times or more.
  const openings = new Map<string, number>();
  for (const s of sentences) {
    const w = s.replace(/[*_"“”]/g, "").split(/\s+/).slice(0, 2).join(" ").replace(/[,.;:!?]$/, "");
    if (w.split(" ").length === 2) openings.set(w, (openings.get(w) ?? 0) + 1);
  }
  const repeated = [...openings.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0];
  if (repeated) {
    const value = `Often opens sentences with "${repeated[0]}"`;
    if (!voice.customRules.includes(value)) {
      add({ type: "add_rule", label: `Save opening "${repeated[0]}" as a rule`, detail: `Used to open ${repeated[1]} sentences.`, value });
    }
  }

  const banned = new Set(bannedList(global, voice));
  for (const word of FILLERS) {
    if (banned.has(word)) continue;
    const n = (text.match(new RegExp(`\\b${word}\\b`, "gi")) ?? []).length;
    if (n >= 3) {
      add({ type: "add_banned_word", label: `Ban "${word}" for this voice`, detail: `Used ${n} times in this draft.`, value: word });
    }
  }

  return out;
}

/** Applies proposals to the given voice and the global rules; returns a new state. */
export function applyProposals(state: AppState, voiceId: string, proposals: ProposedRuleUpdate[]): AppState {
  let global = state.global;
  let voice = state.voices.find((v) => v.id === voiceId);
  if (!voice) return state;
  for (const p of proposals) {
    if (p.type === "set_signoff") voice = { ...voice, signOff: p.value };
    else if (p.type === "update_formality") voice = { ...voice, formality: p.value as Formality };
    else if (p.type === "add_rule") {
      if (!voice.customRules.includes(p.value)) voice = { ...voice, customRules: [...voice.customRules, p.value] };
    } else if (p.type === "add_banned_word") {
      if (!voice.extraBannedWords.includes(p.value)) voice = { ...voice, extraBannedWords: [...voice.extraBannedWords, p.value] };
    } else if (p.type === "toggle_em_dash") global = { ...global, disallowEmDashes: p.value === "disallow" };
    else if (p.type === "lower_exclamation_limit") global = { ...global, maxExclamationMarks: Number(p.value) };
  }
  const next = voice;
  return { ...state, global, voices: state.voices.map((v) => (v.id === voiceId ? next : v)) };
}
