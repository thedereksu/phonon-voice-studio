// Turns Gmail API messages into the person's own words: plain text only, with quoted replies,
// forwarded text and signature blocks cut off, so a voice is never learned from someone else's writing.

export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: GmailPart[];
}

export function decodeBase64Url(data: string): string {
  const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

function findPart(part: GmailPart | undefined, mimeType: string): GmailPart | undefined {
  if (!part) return undefined;
  if (part.mimeType === mimeType && !part.filename && part.body?.data) return part;
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return undefined;
}

function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|blockquote)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function plainTextOf(payload: GmailPart | undefined): string {
  const plain = findPart(payload, "text/plain");
  if (plain?.body?.data) return decodeBase64Url(plain.body.data);
  const html = findPart(payload, "text/html");
  return html?.body?.data ? htmlToText(decodeBase64Url(html.body.data)) : "";
}

export function headerOf(payload: GmailPart | undefined, name: string): string {
  return payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

const CUTS = [
  /^On\b[^\n]{0,200}(\n[^\n]{0,200})?\bwrote:\s*$/m,
  /^-{2,}\s*Forwarded message\s*-{2,}\s*$/m,
  /^-{3,}\s*Original Message\s*-{3,}\s*$/im,
  /^From:[^\n]+\n(Sent|Date):/m,
  /^-- $/m,
];

/** Keeps only what the sender wrote: everything from the first quote marker on is dropped. */
export function stripQuoted(text: string): string {
  let out = text.replace(/\r\n/g, "\n");
  for (const cut of CUTS) {
    const at = out.search(cut);
    if (at !== -1) out = out.slice(0, at);
  }
  return out
    .split("\n")
    .filter((line) => !line.startsWith(">"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface BatchPart {
  status: number;
  json: unknown;
}

/** Reads a Gmail multipart batch response into one status and JSON body per inner request. */
export function parseBatchResponse(contentType: string, body: string): BatchPart[] {
  const boundary = /boundary="?([^";]+)"?/i.exec(contentType)?.[1];
  if (!/multipart\/mixed/i.test(contentType) || !boundary) throw new Error("Batch response is not multipart/mixed");
  const parts: BatchPart[] = [];
  for (const chunk of body.replace(/\r\n/g, "\n").split(`--${boundary}`)) {
    const statusLine = /^HTTP\/[\d.]+ (\d{3})/m.exec(chunk);
    if (!statusLine) continue;
    const afterStatus = chunk.slice(statusLine.index);
    const blank = afterStatus.indexOf("\n\n");
    const raw = blank === -1 ? "" : afterStatus.slice(blank + 2).trim();
    let json: unknown = null;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch {
      json = null;
    }
    parts.push({ status: Number(statusLine[1]), json });
  }
  return parts;
}
