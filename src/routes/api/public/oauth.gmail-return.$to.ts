// The page Google's consent window lands on. It needs no sign-in and holds no secret: it only hands the
// one-time code back to the phone app (by its own link) or to the Quick view page that opened the window.
import { createFileRoute } from "@tanstack/react-router";

import { decodeReturnTarget } from "@/lib/oauth-return";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(message: string, script = "", status = 200): Response {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>phonon</title></head>
<body style="font-family: system-ui, sans-serif; padding: 24px; color: #1C1C1A; background: #FAFAF9">
  <p>${escapeHtml(message)}</p>
  ${script ? `<script>${script}</script>` : ""}
</body>
</html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export const Route = createFileRoute("/api/public/oauth/gmail-return/$to")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const target = decodeReturnTarget(params.to);
        if (!target) return page("This link is not valid. Close this window and try again from phonon.", "", 400);

        const url = new URL(request.url);
        const code = url.searchParams.get("code") ?? "";
        const ok = url.searchParams.get("success") === "true" && code !== "";
        const connectorId = url.searchParams.get("connector_id") ?? "";

        if (target.kind === "app") {
          const back = new URL(target.url);
          if (ok) back.searchParams.set("code", code);
          else back.searchParams.set("error", "failed");
          return new Response(null, { status: 302, headers: { Location: back.toString(), "Cache-Control": "no-store" } });
        }

        const message = { type: ok ? "phononGmailConnected" : "phononGmailFailed", connectorId, code: ok ? code : null };
        // Keeps a value like "</script>" from ending the inline script early.
        const safe = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
        const script = `
          if (window.opener && window.opener !== window) {
            window.opener.postMessage(${safe(message)}, ${safe(target.origin)});
          }
          window.close();`;
        return page(ok ? "Gmail connected. You can close this window." : "Gmail was not connected. Close this window and try again.", script);
      },
    },
  },
});
