export interface GlobalRules {
  bannedWords: string[];
  disallowEmDashes: boolean;
  maxExclamationMarks: number;
  maxBoldSpans: number;
  generalNotes: string[];
}

export type ConnectorType = "gmail" | "classroom" | "drive" | "manual";

export interface SampleItem {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  category: string;
  folderOrLabel: string;
  excluded: boolean;
  snippet: string;
}

export type DateRange = "3m" | "6m" | "1y" | "all";

export interface ManualSample {
  id: string;
  title: string;
  text: string;
  createdAt: string;
}

export interface ImportExclusions {
  dateRange: DateRange;
  skipForwarded: boolean;
  skipAutomated: boolean;
  excludedGroups: string[];
  manualSamples: ManualSample[];
  previewItems: SampleItem[];
}

export interface ConnectorConfig {
  id: ConnectorType;
  name: string;
  connected: boolean;
  exclusions: ImportExclusions;
}

export type Formality = "casual" | "balanced" | "formal";

export interface VoiceProfile {
  id: string;
  name: string;
  isDefault: boolean;
  mappedConnector?: ConnectorType;
  description: string;
  sources: ConnectorType[];
  formality: Formality;
  signOff?: string;
  customRules: string[];
  extraBannedWords: string[];
  /** Markdown writing voice guide built from pasted samples. */
  guide?: string;
}

export type ProposalType =
  | "add_rule"
  | "add_banned_word"
  | "set_signoff"
  | "update_formality"
  | "toggle_em_dash"
  | "lower_exclamation_limit";

export interface ProposedRuleUpdate {
  id: string;
  label: string;
  detail: string;
  type: ProposalType;
  value: string;
  /** Whether it changes the rules shared by every voice or this voice only. */
  section?: "global" | "profile";
  selected: boolean;
}

export type LengthMode = "none" | "words";

export interface LengthTarget {
  mode: LengthMode;
  /** Target word count. */
  words: number;
}

export type Appearance = "system" | "light" | "dark";

export interface AppState {
  version: 1;
  global: GlobalRules;
  connectors: ConnectorConfig[];
  voices: VoiceProfile[];
  activeVoiceId: string;
  draftTitle: string;
  draftText: string;
  prompt: string;
  replyContext: string;
  target: LengthTarget;
  appearance: Appearance;
  freePromptUsed: boolean;
}
