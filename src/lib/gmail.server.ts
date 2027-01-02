// Reads the signed-in person's own Gmail through the connector gateway. Only these helpers touch the
// connection key; they return plain text and never a token.
import {
  appUserConnectionKeyUnknown,
  appUserReconnectRequired,
  authorizeAppUserOAuth,
  callAsAppUser,
  disconnectAppUser,
  exchangeAppUserOAuthCode,
} from "@/integrations/lovable/appUserConnector";
import type { ManualSampleInputT } from "@/lib/api-schemas/voice";
import {
  deleteConnectionKeyForUser,
  getConnectionKeyForUser,
  saveConnectionKeyForUser,
} from "@/lib/appUserConnections.server";
import { type GmailPart, headerOf, parseBatchResponse, plainTextOf, stripQuoted } from "@/lib/gmail-text";
import { encodeReturnTarget, parseReturnTarget } from "@/lib/oauth-return";
import { countWords } from "@/lib/voice-prompts";

const GATEWAY_BASE_URL = "https://connector-gateway.lovable.dev";
export const GMAIL_CONNECTOR = "google_mail";
// Read-only: phonon never sends, changes or deletes mail.
export const GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"];

export const MAX_GMAIL_SAMPLES = 8;
const LIST_SIZE = 20;
const MAX_SAMPLE_CHARS = 3000;
const MIN_SAMPLE_WORDS = 15;

export type GmailFailure = "not_connected" | "reconnect" | "failed";

export class GmailAccessError extends Error {
  readonly kind: GmailFailure;
  constructor(kind: GmailFailure) {
    super(`Gmail access: ${kind}`);
    this.name = "GmailAccessError";
    this.kind = kind;
  }
}

export async function startGmailConnect(userId: string, request: Request, returnTo: string): Promise<string | null> {
  if (!parseReturnTarget(returnTo)) return null;
  const clientAPIKey = process.env["GOOGLE_MAIL_APP_USER_CONNECTOR_CLIENT_API_KEY"];
  if (!clientAPIKey) throw new Error("GOOGLE_MAIL_APP_USER_CONNECTOR_CLIENT_API_KEY is not set");
  // A browser must be able to open the return page, so prefer the site address over the request's host.
  const site = process.env["LOVABLE_SITE_URL"] || new URL(request.url).origin;
  const returnUrl = new URL(`/api/public/oauth/gmail-return/${encodeReturnTarget(returnTo)}`, site).toString();
  const { authorizationUrl } = await authorizeAppUserOAuth({
    gatewayBaseUrl: GATEWAY_BASE_URL,
    connectorId: GMAIL_CONNECTOR,
    appUserId: userId,
    clientAPIKey,
    returnUrl,
    credentialsConfiguration: { scopes: GMAIL_SCOPES },
  });
  return authorizationUrl;
}

export async function completeGmailConnect(userId: string, code: string): Promise<void> {
  const { connectionAPIKey, connectorId } = await exchangeAppUserOAuthCode(GATEWAY_BASE_URL, code);
  if (connectorId !== GMAIL_CONNECTOR) throw new Error("OAuth completion returned the wrong connector");
  await saveConnectionKeyForUser(userId, connectorId, connectionAPIKey);
}

// One Gmail call as this person. A 401 is sorted into its real meaning before anything else reads it.
async function gmailCall(userId: string, path: string, init?: RequestInit): Promise<Response> {
  const connectionAPIKey = await getConnectionKeyForUser(userId, GMAIL_CONNECTOR);
  if (!connectionAPIKey) throw new GmailAccessError("not_connected");
  const res = await callAsAppUser({
    gatewayBaseUrl: GATEWAY_BASE_URL,
    connectionAPIKey,
    connectorId: GMAIL_CONNECTOR,
    path,
    ...(init ? { init } : {}),
    requiredScopes: GMAIL_SCOPES,
  });
  if (await appUserConnectionKeyUnknown(res)) {
    await deleteConnectionKeyForUser(userId, GMAIL_CONNECTOR);
    throw new GmailAccessError("not_connected");
  }
  if (await appUserReconnectRequired(res)) throw new GmailAccessError("reconnect");
  return res;
}

async function failed(what: string, res: Response): Promise<never> {
  console.error(`[gmail] ${what} failed [${res.status}]: ${(await res.text()).slice(0, 500)}`);
  throw new GmailAccessError("failed");
}

export interface GmailStatus {
  connected: boolean;
  reconnectRequired: boolean;
  email: string | null;
}

export async function gmailStatus(userId: string): Promise<GmailStatus> {
  try {
    const res = await gmailCall(userId, "/gmail/v1/users/me/profile");
    if (!res.ok) return failed("profile", res);
    const profile = (await res.json()) as { emailAddress?: unknown };
    return { connected: true, reconnectRequired: false, email: typeof profile.emailAddress === "string" ? profile.emailAddress : null };
  } catch (error) {
    if (error instanceof GmailAccessError && error.kind !== "failed") {
      return { connected: false, reconnectRequired: error.kind === "reconnect", email: null };
    }
    throw error;
  }
}

interface GmailMessage {
  id?: string;
  labelIds?: string[];
  payload?: GmailPart;
}

const MESSAGE_QUERY = "format=full&fields=id,labelIds,payload";

async function fetchMessages(userId: string, ids: string[]): Promise<GmailMessage[]> {
  const boundary = `batch_${crypto.randomUUID()}`;
  const body =
    ids
      .map((id) => `--${boundary}\r\nContent-Type: application/http\r\n\r\nGET /gmail/v1/users/me/messages/${id}?${MESSAGE_QUERY}\r\n\r\n`)
      .join("") + `--${boundary}--`;
  const batch = await gmailCall(userId, "/batch/gmail/v1", {
    method: "POST",
    headers: { "Content-Type": `multipart/mixed; boundary=${boundary}` },
    body,
  });
  if (batch.ok) {
    try {
      const parts = parseBatchResponse(batch.headers.get("Content-Type") ?? "", await batch.text());
      const bad = parts.filter((p) => p.status < 200 || p.status >= 300);
      if (bad.length) console.error(`[gmail] ${bad.length} of ${parts.length} batched messages failed`, bad.map((p) => p.status));
      return parts.filter((p) => p.status >= 200 && p.status < 300).map((p) => p.json as GmailMessage);
    } catch (error) {
      console.error("[gmail] batch response could not be read, reading messages one by one", error);
    }
  } else {
    console.error(`[gmail] batch failed [${batch.status}], reading messages one by one: ${(await batch.text()).slice(0, 300)}`);
  }
  // The batch route is unavailable: read the few messages one at a time.
  const messages: GmailMessage[] = [];
  for (const id of ids.slice(0, MAX_GMAIL_SAMPLES + 4)) {
    const res = await gmailCall(userId, `/gmail/v1/users/me/messages/${id}?${MESSAGE_QUERY}`);
    if (!res.ok) return failed("message", res);
    messages.push((await res.json()) as GmailMessage);
  }
  return messages;
}

/** The person's most recent sent emails as writing samples, newest first, in their own words only. */
export async function gmailSentSamples(userId: string): Promise<ManualSampleInputT[]> {
  const list = await gmailCall(
    userId,
    `/gmail/v1/users/me/messages?labelIds=SENT&maxResults=${LIST_SIZE}&q=${encodeURIComponent("-in:chats")}&fields=messages/id`,
  );
  if (!list.ok) return failed("list", list);
  const ids = (((await list.json()) as { messages?: { id?: string }[] }).messages ?? [])
    .map((m) => m.id)
    .filter((id): id is string => typeof id === "string" && /^[A-Za-z0-9_-]+$/.test(id));
  if (ids.length === 0) return [];

  const samples: ManualSampleInputT[] = [];
  for (const message of await fetchMessages(userId, ids)) {
    // A thread lookup can hand back unsent drafts; only mail that was really sent counts.
    if (message.labelIds?.includes("DRAFT")) continue;
    const subject = headerOf(message.payload, "Subject");
    if (/^\s*fwd?:/i.test(subject)) continue;
    const text = stripQuoted(plainTextOf(message.payload));
    if (countWords(text) < MIN_SAMPLE_WORDS) continue;
    samples.push({ title: `Sent email: ${subject || "no subject"}`.slice(0, 120), text: text.slice(0, MAX_SAMPLE_CHARS) });
    if (samples.length === MAX_GMAIL_SAMPLES) break;
  }
  return samples;
}

/** Ends the connection at Google's side first, then forgets the stored key. */
export async function disconnectGmail(userId: string): Promise<void> {
  const connectionAPIKey = await getConnectionKeyForUser(userId, GMAIL_CONNECTOR);
  if (!connectionAPIKey) return;
  try {
    await disconnectAppUser({ gatewayBaseUrl: GATEWAY_BASE_URL, connectionAPIKey, connectorId: GMAIL_CONNECTOR });
  } catch (error) {
    // A key the gateway no longer knows is already disconnected; anything else must not leave access behind.
    if (!(error instanceof Error && /\(401\)|\(404\)/.test(error.message))) throw error;
  }
  await deleteConnectionKeyForUser(userId, GMAIL_CONNECTOR);
}
