import type { GlobalRules, LengthTarget, VoiceProfile } from "./types";

export const WORDS_PER_MINUTE = 140;

export type FlagKind = "banned" | "emdash" | "exclamation" | "bold" | "length";
export type FixKind = "replace_emdash" | "remove_exclamations" | "remove_bold";

export interface Flag {
  id: string;
  kind: FlagKind;
  title: string;
  detail: string;
  /** The offending word or snippet. */
  snippet?: string;
  count: number;
  /** Range of the first occurrence in the text, for selecting it in the editor. */
  start?: number;
  end?: number;
  fix?: { label: string; kind: FixKind };
}

export function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export function speakingSeconds(words: number): number {
  return Math.round((words / WORDS_PER_MINUTE) * 60);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/** Target in words, or null when no limit is set. */
export function targetWords(target: LengthTarget): number | null {
  if (target.mode === "words") return target.words > 0 ? target.words : null;
  if (target.mode === "time") return target.minutes > 0 ? Math.round(target.minutes * WORDS_PER_MINUTE) : null;
  return null;
}

export function progressLabel(text: string, target: LengthTarget): string | null {
  const words = countWords(text);
  if (target.mode === "words" && target.words > 0) return `${words} / ${target.words} words`;
  if (target.mode === "time" && target.minutes > 0) {
    return `~${formatDuration(speakingSeconds(words))} / ${formatDuration(Math.round(target.minutes * 60))}`;
  }
  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function bannedList(global: GlobalRules, voice?: Pick<VoiceProfile, "extraBannedWords">): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...global.bannedWords, ...(voice?.extraBannedWords ?? [])]) {
    const w = raw.trim().toLowerCase();
    if (w && !seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  return out;
}

export function bannedRegex(word: string): RegExp {
  // Single words also match simple endings (delves, fostered, showcasing is left to its own entry).
  const suffix = /\s/.test(word) ? "" : "(?:s|es|d|ed|ing)?";
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}${suffix}(?![\\p{L}\\p{N}])`, "giu");
}

const BOLD = /\*\*[^*\n]+\*\*/g;

export function runStyleCheck(
  text: string,
  global: GlobalRules,
  voice: Pick<VoiceProfile, "extraBannedWords"> | undefined,
  target: LengthTarget,
): Flag[] {
  const flags: Flag[] = [];
  if (!text.trim()) return flags;

  for (const word of bannedList(global, voice)) {
    const matches = [...text.matchAll(bannedRegex(word))];
    if (matches.length === 0) continue;
    const first = matches[0];
    flags.push({
      id: `banned-${word}`,
      kind: "banned",
      title: `Banned word: ${word}`,
      detail: matches.length === 1 ? "Used once. Try a plainer word." : `Used ${matches.length} times. Try a plainer word.`,
      snippet: first[0],
      count: matches.length,
      start: first.index,
      end: (first.index ?? 0) + first[0].length,
    });
  }

  if (global.disallowEmDashes) {
    const count = (text.match(/—/g) ?? []).length;
    if (count > 0) {
      const at = text.indexOf("—");
      flags.push({
        id: "emdash",
        kind: "emdash",
        title: count === 1 ? "1 em-dash" : `${count} em-dashes`,
        detail: "Em-dashes are turned off in your global rules.",
        snippet: "—",
        count,
        start: at,
        end: at + 1,
        fix: { label: "Replace — with comma", kind: "replace_emdash" },
      });
    }
  }

  const bangs = [...text.matchAll(/!/g)];
  if (bangs.length > global.maxExclamationMarks) {
    const extra = bangs[global.maxExclamationMarks];
    flags.push({
      id: "exclamation",
      kind: "exclamation",
      title: `${bangs.length} exclamation marks`,
      detail: `Your limit is ${global.maxExclamationMarks}.`,
      snippet: "!",
      count: bangs.length,
      start: extra.index,
      end: (extra.index ?? 0) + 1,
      fix: { label: "Remove extra !", kind: "remove_exclamations" },
    });
  }

  const bolds = [...text.matchAll(BOLD)];
  if (bolds.length > global.maxBoldSpans) {
    const extra = bolds[global.maxBoldSpans];
    flags.push({
      id: "bold",
      kind: "bold",
      title: `${bolds.length} bold spans`,
      detail: `Your limit is ${global.maxBoldSpans}.`,
      snippet: extra[0],
      count: bolds.length,
      start: extra.index,
      end: (extra.index ?? 0) + extra[0].length,
      fix: { label: "Remove extra bold", kind: "remove_bold" },
    });
  }

  const goal = targetWords(target);
  if (goal) {
    const words = countWords(text);
    const ratio = words / goal;
    if (ratio < 0.85 || ratio > 1.15) {
      const pct = Math.round(Math.abs(ratio - 1) * 100);
      flags.push({
        id: "length",
        kind: "length",
        title: ratio < 1 ? "Shorter than target" : "Longer than target",
        detail: `${progressLabel(text, target)}. That is ${pct}% ${ratio < 1 ? "under" : "over"}.`,
        count: 1,
      });
    }
  }

  return flags;
}

export function applyFix(text: string, kind: FixKind, global: GlobalRules): string {
  if (kind === "replace_emdash") {
    return text.replace(/[ \t]*—[ \t]*/g, ", ");
  }
  if (kind === "remove_exclamations") {
    let seen = 0;
    return text.replace(/!/g, () => (++seen > global.maxExclamationMarks ? "." : "!"));
  }
  let seen = 0;
  return text.replace(BOLD, (m) => (++seen > global.maxBoldSpans ? m.slice(2, -2) : m));
}
