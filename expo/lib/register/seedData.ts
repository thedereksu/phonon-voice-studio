import type { AppState, ConnectorConfig, GlobalRules, SampleItem, VoiceProfile } from "./types";

export const defaultGlobalRules: GlobalRules = {
  bannedWords: [
    "delve",
    "tapestry",
    "leverage",
    "testament",
    "foster",
    "underscore",
    "crucial",
    "pivotal",
    "resonate",
    "holistic",
    "dynamic",
    "groundbreaking",
    "showcase",
    "seamlessly",
    "multifaceted",
  ],
  disallowEmDashes: true,
  maxExclamationMarks: 1,
  maxBoldSpans: 2,
  generalNotes: ["Keep sentences clear and direct", "Prefer concrete specifics over abstract filler"],
};

export const defaultVoices: VoiceProfile[] = [
  {
    id: "voice-gmail",
    name: "Gmail",
    isDefault: true,
    mappedConnector: "gmail",
    description: "Clear, polite, and concise for everyday emails and replies.",
    sources: ["gmail"],
    formality: "balanced",
    signOff: "Best regards,",
    customRules: [
      "Get to the main point in the first two sentences",
      "Keep replies short when the sender is brief",
      "Make it easy for the recipient to decline or suggest another time",
    ],
    extraBannedWords: [],
  },
  {
    id: "voice-classroom",
    name: "Google Classroom",
    isDefault: true,
    mappedConnector: "classroom",
    description: "Direct, structured, and focused for coursework, reflections, and assignments.",
    sources: ["classroom"],
    formality: "balanced",
    customRules: [
      "Answer the prompt directly without padded intros",
      "Use clear topic sentences for each paragraph",
      "Support claims with concrete examples",
    ],
    extraBannedWords: [],
  },
  {
    id: "voice-drive",
    name: "Google Drive",
    isDefault: true,
    mappedConnector: "drive",
    description: "Thoughtful, grounded, and well-paced for essays, reports, and long-form drafts.",
    sources: ["drive"],
    formality: "formal",
    customRules: [
      "Vary sentence length for readability",
      "Avoid vague generalizations and clichés",
      "Keep transitions natural rather than formulaic",
    ],
    extraBannedWords: [],
  },
];

function daysAgo(now: Date, days: number): string {
  const d = new Date(now.getTime() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function item(
  now: Date,
  id: string,
  title: string,
  days: number,
  category: string,
  folderOrLabel: string,
  snippet: string,
): SampleItem {
  return { id, title, date: daysAgo(now, days), category, folderOrLabel, excluded: false, snippet };
}

/** Mock import items, dated relative to `now` so every date-range filter has something to hide. */
export function createConnectors(now: Date): ConnectorConfig[] {
  const base = { dateRange: "all" as const, skipForwarded: false, skipAutomated: false, excludedGroups: [], manualSamples: [] };
  return [
    {
      id: "gmail",
      name: "Gmail",
      connected: true,
      exclusions: {
        ...base,
        previewItems: [
          item(now, "g1", "Project check-in", 12, "Sent", "Work", "Quick update on where things stand this week."),
          item(now, "g2", "Re: Schedule question", 75, "Sent", "Personal", "Thursday afternoon works well for me."),
          item(now, "g3", "Fwd: Newsletter digest", 130, "Forwarded", "Updates", "Passing this along in case it is useful."),
          item(now, "g4", "No-reply: Account receipt", 250, "Automated", "Receipts", "Your receipt for this month is attached."),
          item(now, "g5", "Thank you note", 600, "Sent", "Personal", "Thank you again for the help last week."),
        ],
      },
    },
    {
      id: "classroom",
      name: "Google Classroom",
      connected: true,
      exclusions: {
        ...base,
        previewItems: [
          item(now, "c1", "Primary source reflection", 20, "Coursework", "History 101", "The letter shows how ordinary people saw the event."),
          item(now, "c2", "Unit 3 short response", 110, "Coursework", "History 101", "Two causes stand out in the readings."),
          item(now, "c3", "Enzyme lab write-up", 45, "Coursework", "Biology Lab", "Reaction rate rose with temperature up to a point."),
          item(now, "c4", "Cell diagram notes", 300, "Coursework", "Biology Lab", "Each structure is labelled with its function."),
        ],
      },
    },
    {
      id: "drive",
      name: "Google Drive",
      connected: true,
      exclusions: {
        ...base,
        previewItems: [
          item(now, "d1", "Essay draft: public spaces", 30, "Draft Doc", "Essays", "A park is used differently at each hour of the day."),
          item(now, "d2", "Report outline", 100, "Draft Doc", "Essays", "Three sections, each with one main finding."),
          item(now, "d3", "Reading notes", 200, "Draft Doc", "Notes", "Key terms and page references from chapter four."),
          item(now, "d4", "Old course summary", 700, "Draft Doc", "Archive", "Summary of last year's main topics."),
        ],
      },
    },
    { id: "manual", name: "Manual text", connected: true, exclusions: { ...base, previewItems: [] } },
  ];
}

export function createSeedState(now: Date = new Date()): AppState {
  return {
    version: 1,
    global: { ...defaultGlobalRules, bannedWords: [...defaultGlobalRules.bannedWords], generalNotes: [...defaultGlobalRules.generalNotes] },
    connectors: createConnectors(now),
    voices: defaultVoices.map((v) => ({ ...v, sources: [...v.sources], customRules: [...v.customRules], extraBannedWords: [] })),
    activeVoiceId: "voice-gmail",
    draftTitle: "Untitled draft",
    draftText: "",
    prompt: "",
    replyContext: "",
    target: { mode: "none", words: 200, minutes: 1.5 },
    appearance: "system",
    freePromptUsed: false,
  };
}

export const sampleWithIssues = [
  "Hello!",
  "",
  "I wanted to delve into the plan for next week — it is a **crucial** step and a **pivotal** one for the whole group!",
  "",
  "We can leverage the notes from last time to move quickly. The schedule is **dynamic** — so please tell me what works for you!",
  "",
  "Best regards,",
].join("\n");
