// The one place that talks to the AI provider. To swap providers (for example to the Gemini API),
// reimplement completeText here; routes, prompts and the phone app stay as they are.
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

const MODEL = "openai/gpt-6-astra";

export interface TextRequest {
  /** Instructions for the model. */
  system: string;
  /** The person's content. */
  user: string;
  /** Set to get JSON that matches this schema instead of prose. */
  json?: { name: string; schema: Record<string, unknown> };
}

export type AiFailure = "credits" | "busy" | "blocked" | "failed";

export class AiProviderError extends Error {
  readonly kind: AiFailure;
  constructor(kind: AiFailure, message: string) {
    super(message);
    this.name = "AiProviderError";
    this.kind = kind;
  }
}

function toProviderError(error: unknown): AiProviderError {
  if (error instanceof AiProviderError) return error;
  if (error instanceof GatewayError) {
    console.error("[ai] gateway error", error.code, error.httpStatus, JSON.stringify(error.ids ?? {}));
    if (error.remote?.code === "content_filter") return new AiProviderError("blocked", "content filter");
    if (error.httpStatus === 402) return new AiProviderError("credits", "payment required");
    if (error.httpStatus === 429) return new AiProviderError("busy", "rate limited");
    return new AiProviderError("failed", error.code);
  }
  console.error("[ai] unexpected error", error);
  return new AiProviderError("failed", "unexpected");
}

/** Sends one request to the model and returns its full text once the model reports it completed. */
export async function completeText(request: TextRequest): Promise<string> {
  try {
    const input = [{ role: "user" as const, content: request.user }];
    const stream = request.json
      ? await streamResponse({
          model: MODEL,
          instructions: request.system,
          input,
          text: { format: { type: "json_schema", name: request.json.name, schema: request.json.schema, strict: true } },
        })
      : await streamResponse({ model: MODEL, instructions: request.system, input });

    let text = "";
    let completed = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      else if (event.type === "response.completed") completed = true;
    }
    if (!completed || !text.trim()) throw new AiProviderError("failed", "incomplete response");
    return text.trim();
  } catch (error) {
    throw toProviderError(error);
  }
}
