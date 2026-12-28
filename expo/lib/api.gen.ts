// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface BuildVoiceGuideInput {
  name: string;
  category?: string;
  /**
   * @maxItems 6
   */
  samples: {
    title: string;
    text: string;
  }[];
  instructions?: string;
}
export interface BuildVoiceGuideOutput {
  guide: string;
}
/** Builds a writing voice guide from pasted samples and optional instructions. */
export function buildVoiceGuide(input: BuildVoiceGuideInput): Promise<BuildVoiceGuideOutput> {
  return api.post<BuildVoiceGuideOutput>(`/api/public/voice-guides`, input);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
/** Deletes the signed-in person's account. The user ID comes only from the verified token. */
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface GenerateDraftInput {
  prompt: string;
  activeVoice: {
    name: string;
    description: string;
    formality: "casual" | "balanced" | "formal";
    signOff?: string;
    /**
     * @maxItems 40
     */
    customRules: string[];
    /**
     * @maxItems 100
     */
    extraBannedWords: string[];
  };
  globalRules: {
    /**
     * @maxItems 200
     */
    bannedWords: string[];
    disallowEmDashes: boolean;
    maxExclamationMarks: number;
    maxBoldSpans: number;
    /**
     * @maxItems 40
     */
    generalNotes: string[];
  };
  replyContext?: string;
  lengthTarget?: {
    mode: "words";
    amount: number;
  };
  /**
   * @maxItems 5
   */
  manualSamples?: {
    title: string;
    text: string;
  }[];
  voiceGuide?: string;
}
export interface GenerateDraftOutput {
  draft: string;
}
/** Writes a draft in the active voice, following every global and voice rule. */
export function generateDraft(input: GenerateDraftInput): Promise<GenerateDraftOutput> {
  return api.post<GenerateDraftOutput>(`/api/public/drafts`, input);
}

export interface ProposeRuleUpdatesInput {
  text: string;
  activeVoice: {
    name: string;
    description: string;
    formality: "casual" | "balanced" | "formal";
    signOff?: string;
    /**
     * @maxItems 40
     */
    customRules: string[];
    /**
     * @maxItems 100
     */
    extraBannedWords: string[];
  };
  globalRules: {
    /**
     * @maxItems 200
     */
    bannedWords: string[];
    disallowEmDashes: boolean;
    maxExclamationMarks: number;
    maxBoldSpans: number;
    /**
     * @maxItems 40
     */
    generalNotes: string[];
  };
  voiceGuide?: string;
}
export interface ProposeRuleUpdatesOutput {
  proposals: {
    type:
      | "add_rule"
      | "add_banned_word"
      | "set_signoff"
      | "update_formality"
      | "toggle_em_dash"
      | "lower_exclamation_limit"
      | "__unknown__";
    section: "global" | "profile" | "__unknown__";
    label: string;
    detail: string;
    value: string;
  }[];
}
/** Compares a text with the active voice and global rules and proposes rule updates. */
export function proposeRuleUpdates(input: ProposeRuleUpdatesInput): Promise<ProposeRuleUpdatesOutput> {
  return api.post<ProposeRuleUpdatesOutput>(`/api/public/rule-proposals`, input).then((data) => _knownEnums(data, {"props":{"proposals":{"items":{"props":{"type":{"enum":["add_rule","add_banned_word","set_signoff","update_formality","toggle_em_dash","lower_exclamation_limit"]},"section":{"enum":["global","profile"]}}}}}}) as ProposeRuleUpdatesOutput);
}

export interface ReviseDraftInput {
  draft: string;
  /**
   * @minItems 1
   * @maxItems 40
   */
  failedRules: string[];
  activeVoice: {
    name: string;
    description: string;
    formality: "casual" | "balanced" | "formal";
    signOff?: string;
    /**
     * @maxItems 40
     */
    customRules: string[];
    /**
     * @maxItems 100
     */
    extraBannedWords: string[];
  };
  globalRules: {
    /**
     * @maxItems 200
     */
    bannedWords: string[];
    disallowEmDashes: boolean;
    maxExclamationMarks: number;
    maxBoldSpans: number;
    /**
     * @maxItems 40
     */
    generalNotes: string[];
  };
  lengthTarget?: {
    mode: "words";
    amount: number;
  };
}
export interface ReviseDraftOutput {
  draft: string;
}
/** Repairs only the listed rule violations in a draft and keeps the rest of the wording. */
export function reviseDraft(input: ReviseDraftInput): Promise<ReviseDraftOutput> {
  return api.post<ReviseDraftOutput>(`/api/public/drafts/revise`, input);
}

export interface UpdateVoiceGuideInput {
  guide: string;
  /**
   * @minItems 1
   * @maxItems 8
   */
  approved: {
    section: "global" | "profile";
    label: string;
    detail: string;
  }[];
}
export interface UpdateVoiceGuideOutput {
  guide: string;
}
/** Rewrites a voice guide with the changes the person approved. */
export function updateVoiceGuide(input: UpdateVoiceGuideInput): Promise<UpdateVoiceGuideOutput> {
  return api.post<UpdateVoiceGuideOutput>(`/api/public/voice-guides/revise`, input);
}
