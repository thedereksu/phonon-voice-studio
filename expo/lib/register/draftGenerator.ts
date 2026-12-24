import { bannedList, bannedRegex, countWords, targetWords } from "./styleCheck";
import type { Formality, GlobalRules, LengthTarget, VoiceProfile } from "./types";

export interface DraftInput {
  voice: VoiceProfile;
  prompt: string;
  replyContext: string;
  target: LengthTarget;
  global: GlobalRules;
}

type Kind = "email" | "assignment" | "essay" | "general";

const POOLS: Record<Kind, string[][]> = {
  email: [
    ["I am writing about the following: {topic}.", "I wanted to raise it now so there is time to sort out the details."],
    [
      "The short version is that I would like to agree on a next step this week.",
      "If the timing does not work on your side, please say so.",
      "Another day is fine with me.",
    ],
    [
      "For context, I have gone through what we have so far and noted two open questions.",
      "The first is who needs to be involved.",
      "The second is what a realistic date looks like.",
    ],
    [
      "I can prepare a short summary before we talk if that would help.",
      "It would cover what is done, what is left, and where I need your input.",
    ],
    ["There is no rush on a reply.", "A line or two is enough, and I am happy to follow up in person if that is easier."],
  ],
  assignment: [
    [
      "The prompt asks about the following: {topic}.",
      "My answer is that the question is best handled by looking at one specific case and working outward from it.",
    ],
    [
      "The first point is about evidence.",
      "A claim holds up only when it rests on something that can be checked, such as a date, a measurement, or a direct quotation.",
      "Without that, it is an opinion.",
    ],
    [
      "The second point is about cause.",
      "It is easy to list events in order and harder to show that one led to another.",
      "A good answer names the link and explains why it matters.",
    ],
    [
      "The third point is about limits.",
      "Every source leaves something out.",
      "Saying what is missing makes the argument more honest and easier to trust.",
    ],
    [
      "A concrete example helps here.",
      "In class we looked at a single case in detail, and the pattern we found there also appears in the wider material.",
    ],
    [
      "Taken together, these points answer the prompt directly.",
      "The specific case supports the claim, the cause is stated, and the limits are noted.",
    ],
  ],
  essay: [
    [
      "Most discussions of this subject begin too far away from it.",
      "This one begins close: {topic}.",
      "The aim is to describe it plainly and then ask what follows.",
    ],
    [
      "Start with what can be observed.",
      "The details are ordinary, and that is the reason they are worth recording.",
      "People tend to skip the ordinary parts and then wonder why the larger picture does not hold together.",
    ],
    [
      "The usual explanation is tidy.",
      "It names one cause and stops.",
      "A closer look shows several smaller causes working at once, none of them enough alone, each of them easy to miss.",
    ],
    [
      "There is a cost to seeing it this way.",
      "A simple story is easier to repeat, and a careful one asks more of the reader.",
      "Still, the careful version is the one that survives a second reading.",
    ],
    [
      "Consider a single afternoon as an example.",
      "Nothing remarkable happens, yet by evening a decision has been made.",
      "It was shaped by habit, by the room, and by who happened to speak first.",
    ],
    [
      "None of this settles the matter.",
      "It does suggest where to look next and which questions are worth the time.",
      "That is a modest result, and a useful one.",
    ],
  ],
  general: [
    ["Here is the subject in one line: {topic}.", "What follows sets out the main points in order."],
    [
      "First, the background.",
      "The situation is simple to describe and has been the same for some time.",
      "What has changed is how much attention it is getting.",
    ],
    [
      "Second, what matters most.",
      "One part deserves more care than the rest, because a mistake there is hard to undo.",
      "The other parts can be adjusted later.",
    ],
    ["Third, the next step.", "It is small, it can be done this week, and it will show whether the plan is sound."],
    ["That is the whole of it for now.", "More detail can follow once the first step is done."],
  ],
};

const EXTRA: string[][] = [
  [
    "It is worth adding a little more detail at this point.",
    "The order of events matters, and so does who was present for each one.",
    "Writing them down in sequence makes gaps easy to spot.",
  ],
  [
    "A second example points the same way.",
    "The setting is different and the people are different.",
    "The result is close enough to the first that the comparison is fair.",
  ],
  [
    "Some objections deserve a reply.",
    "The strongest one is that the sample is small.",
    "That is true, and it is a reason for caution, though not a reason to ignore what the sample shows.",
  ],
  [
    "Numbers help when they are available.",
    "A count, a duration, or a simple before and after gives the reader something firm to hold.",
    "Where there are no numbers, a plain description does the same work.",
  ],
  [
    "Time changes the picture.",
    "What looked settled a month ago is open again, and what looked urgent has faded.",
    "Any plan should leave room for that.",
  ],
  [
    "It also helps to say what was left out.",
    "Several smaller matters were set aside to keep this short.",
    "They can be taken up separately if they turn out to matter.",
  ],
  [
    "One more practical note.",
    "The work goes faster when each person knows which part is theirs.",
    "A short list with names beside each item is usually enough.",
  ],
  [
    "Looking back over the points so far, a pattern is visible.",
    "Each one starts from something specific and moves to something general.",
    "That order is deliberate and makes the reasoning easier to check.",
  ],
];

const DEFAULT_PARAGRAPHS: Record<Kind, number> = { email: 2, assignment: 3, essay: 4, general: 3 };

const GREETING: Record<Formality, string> = { casual: "Hi,", balanced: "Hello,", formal: "Good afternoon," };
const SIGN_OFF: Record<Formality, string> = { casual: "Thanks,", balanced: "Best regards,", formal: "Sincerely," };

const CONTRACTIONS: [RegExp, string][] = [
  [/\bI am\b/g, "I'm"],
  [/\bI would\b/g, "I'd"],
  [/\bI have\b/g, "I've"],
  [/\bI will\b/g, "I'll"],
  [/\bdoes not\b/g, "doesn't"],
  [/\bdo not\b/g, "don't"],
  [/\bIt is\b/g, "It's"],
  [/\bit is\b/g, "it's"],
  [/\bThat is\b/g, "That's"],
  [/\bthat is\b/g, "that's"],
  [/\bThere is\b/g, "There's"],
  [/\bthere is\b/g, "there's"],
];

export function voiceKind(voice: VoiceProfile): Kind {
  if (voice.mappedConnector === "gmail") return "email";
  if (voice.mappedConnector === "classroom") return "assignment";
  if (voice.mappedConnector === "drive") return "essay";
  const d = `${voice.name} ${voice.description}`.toLowerCase();
  if (/(email|e-mail|reply|replies|letter|newsletter|message|note to)/.test(d) || voice.signOff?.trim()) return "email";
  if (/(essay|report|long-form|article|story)/.test(d)) return "essay";
  if (/(assignment|coursework|reflection|homework|lab|class)/.test(d)) return "assignment";
  const first = voice.sources[0];
  if (first === "gmail") return "email";
  if (first === "classroom") return "assignment";
  if (first === "drive") return "essay";
  return "general";
}

export interface ReplyTone {
  brief: boolean;
  formality: Formality | null;
}

export function readReplyContext(context: string): ReplyTone {
  const text = context.trim();
  if (!text) return { brief: false, formality: null };
  const brief = countWords(text) < 40;
  const formal = /\b(dear|sincerely|regards|respectfully|kindly)\b/i.test(text);
  const casual = /\b(hey|hi|hiya|thanks|cheers|yeah|ok|okay)\b|!|\b\w+'(m|re|ll|ve|d)\b|n't\b/i.test(text);
  return { brief, formality: formal ? "formal" : casual ? "casual" : "balanced" };
}

function cleanTopic(prompt: string): string {
  const t = prompt.trim().replace(/\s+/g, " ").replace(/[.!?…]+$/, "").replace(/—/g, ",");
  return t || "the subject I mentioned";
}

function words(sentences: string[]): number {
  return countWords(sentences.join(" "));
}

/** A deterministic draft: the same inputs always give the same text. */
export function generateDraft({ voice, prompt, replyContext, target, global }: DraftInput): string {
  const kind = voiceKind(voice);
  const reply = readReplyContext(replyContext);
  const formality: Formality = reply.formality ?? voice.formality;
  const topic = cleanTopic(prompt);
  const banned = bannedList(global, voice);
  const allowed = (s: string) => !banned.some((w) => bannedRegex(w).test(s));

  const isEmail = kind === "email";
  const head = isEmail ? [GREETING[formality]] : [];
  const signOff = voice.signOff?.trim() || (isEmail ? SIGN_OFF[formality] : "");
  const tail = signOff ? [signOff] : [];

  const fill = (s: string) => {
    let out = s.replace("{topic}", topic);
    if (formality === "casual") for (const [re, to] of CONTRACTIONS) out = out.replace(re, to);
    if (global.disallowEmDashes) out = out.replace(/\s*—\s*/g, ", ");
    return out;
  };
  const paragraph = (p: string[]) => p.map(fill).filter((s) => s.includes(topic) || allowed(s));

  const pool = POOLS[kind];
  const goal = targetWords(target);
  const fixed = countWords([...head, ...tail].join(" "));
  let body: string[][] = [];

  if (!goal) {
    const n = reply.brief ? Math.max(1, DEFAULT_PARAGRAPHS[kind] - 1) : DEFAULT_PARAGRAPHS[kind];
    body = pool.slice(0, n).map(paragraph);
    if (isEmail && reply.brief) body = body.map((p) => p.slice(0, 2));
  } else {
    const total = () => fixed + body.reduce((n, p) => n + words(p), 0);
    let i = 0;
    while (total() < goal && i < 400) {
      const source = i < pool.length ? pool[i] : EXTRA[(i - pool.length) % EXTRA.length];
      body.push(paragraph(source));
      i++;
    }
    // Trim one sentence at a time, always the one that lands closest to the target; the opening sentence stays.
    for (;;) {
      const now = total();
      let best: { p: number; s: number; diff: number } | null = null;
      for (let p = body.length - 1; p >= 0; p--) {
        for (let s = body[p].length - 1; s >= 0; s--) {
          if (p === 0 && s === 0) continue;
          const diff = Math.abs(now - countWords(body[p][s]) - goal);
          if (!best || diff < best.diff) best = { p, s, diff };
        }
      }
      if (!best || best.diff >= Math.abs(now - goal)) break;
      body[best.p].splice(best.s, 1);
      body = body.filter((p) => p.length > 0);
    }
  }

  const blocks = [...head, ...body.filter((p) => p.length > 0).map((p) => p.join(" ")), ...tail];
  return blocks.join("\n\n");
}
