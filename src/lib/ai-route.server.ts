// Turns a provider failure into a plain message the phone can show.
import { AiProviderError, type AiFailure } from "./ai-provider.server";
import { apiError } from "./api-route";

const FAILURES: Record<AiFailure, [number, string]> = {
  credits: [402, "AI usage for this app has run out. Try again later."],
  busy: [429, "The AI is busy right now. Try again in a moment."],
  blocked: [422, "The AI declined this request. Try rewording it."],
  failed: [502, "The AI could not finish. Try again."],
};

export async function runAi<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AiProviderError) {
      const [status, message] = FAILURES[error.kind];
      throw apiError(status, message);
    }
    throw error;
  }
}
