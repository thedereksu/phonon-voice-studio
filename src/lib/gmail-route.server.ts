// Turns a Gmail failure into a plain message the phone can show.
import { apiError } from "./api-route";
import { GmailAccessError, type GmailFailure } from "./gmail.server";

const FAILURES: Record<GmailFailure, [number, string]> = {
  not_connected: [409, "Gmail is not connected. Connect it on the Voices tab, or paste writing samples instead."],
  reconnect: [409, "Your Gmail access needs to be renewed. Reconnect Gmail on the Voices tab."],
  failed: [502, "Gmail could not be read right now. Try again."],
};

export async function runGmail<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof GmailAccessError) {
      const [status, message] = FAILURES[error.kind];
      throw apiError(status, message);
    }
    throw error;
  }
}
