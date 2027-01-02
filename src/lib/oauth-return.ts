// Where the Gmail consent window hands its one-time code back: the phone app's own link, or the
// Quick view page that opened the window. Anything else is refused, so the code never goes elsewhere.

export const APP_SCHEME = "pc9ce30c6b0e0428ea397fc38088bc600";
export const APP_GMAIL_CALLBACK = `${APP_SCHEME}://gmail-callback`;

const WEB_HOST_SUFFIXES = [".lovable.app", ".lovableproject.com", ".lovable.dev"];

export type ReturnTarget = { kind: "app"; url: string } | { kind: "web"; origin: string };

export function parseReturnTarget(raw: string): ReturnTarget | null {
  if (raw === APP_GMAIL_CALLBACK) return { kind: "app", url: raw };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (local && (url.protocol === "http:" || url.protocol === "https:")) return { kind: "web", origin: url.origin };
  if (url.protocol === "https:" && WEB_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix))) {
    return { kind: "web", origin: url.origin };
  }
  return null;
}

export function encodeReturnTarget(raw: string): string {
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeReturnTarget(encoded: string): ReturnTarget | null {
  try {
    return parseReturnTarget(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}
