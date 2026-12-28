import { ApiError } from "@/lib/lovable-api";
import type { VoiceProfile } from "@/lib/register/types";

export const NO_SAMPLES_MESSAGE =
  "Gmail, Drive and Classroom are not connected yet. Paste a few writing samples and phonon will build the voice from those.";

/** The voice fields the AI operations take. */
export function toVoiceInput(voice: VoiceProfile) {
  return {
    name: voice.name,
    description: voice.description,
    formality: voice.formality,
    ...(voice.signOff ? { signOff: voice.signOff } : {}),
    customRules: voice.customRules,
    extraBannedWords: voice.extraBannedWords,
  };
}

/** The server's plain message for a failed call, or the fallback when it sent none. */
export function apiMessage(error: unknown, fallback: string): string {
  const body = error instanceof ApiError && typeof error.body === "object" && error.body !== null ? (error.body as { message?: unknown }) : null;
  return typeof body?.message === "string" ? body.message : fallback;
}
