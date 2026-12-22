interface CspOptions {
  nonce: string;
  apiUrl: string;
  sentryDsn?: string | undefined;
  dev: boolean;
  https: boolean;
  /** The page's path: two pages need one extra script permission each. */
  path?: string;
}

// The profile canvas's height reporter, the one script a canvas may run
// (app/profile/canvas.py SIZE_REPORTER_JS in the backend, which pins the same
// hash in tests/profile/test_canvas.py). The editor previews the canvas in a
// srcdoc frame, which inherits this page's policy.
export const CANVAS_REPORTER_HASH = "'sha256-LwZqgi78WgfuY6IKjiX/E0Y2rnzcMIkRBTkkLuEC2qM='";

// Keep in sync with EMBED_ORIGINS in components/profile/MusicLinks.tsx.
// CSP allows origins here. The player also validates the embed URL path.
const FRAME_ORIGINS = [
  "https://open.spotify.com",
  "https://embed.music.apple.com",
  "https://www.youtube-nocookie.com",
  "https://w.soundcloud.com",
  "https://widget.deezer.com",
  "https://embed.tidal.com",
  "https://audiomack.com",
];

export function cspReportUrl(apiUrl: string): string {
  return `${new URL(apiUrl).origin}/security/csp-report`;
}

export function buildCsp({
  nonce,
  apiUrl,
  sentryDsn,
  dev,
  https,
  path = "/",
}: CspOptions): string {
  const api = new URL(apiUrl);
  const apiOrigin = api.origin;
  const wsOrigin = `${api.protocol === "https:" ? "wss:" : "ws:"}//${api.host}`;

  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "'wasm-unsafe-eval'",
  ];

  // Amble's game engine (Phaser) compiles code from strings: only on its pages.
  if (dev || path === "/amble" || path.startsWith("/amble/")) {
    scriptSources.push("'unsafe-eval'");
  }
  if (path === "/profile/customize") {
    scriptSources.push(CANVAS_REPORTER_HASH);
  }

  const connectSources = ["'self'", apiOrigin, wsOrigin];

  if (sentryDsn) {
    // Only expose the ingest origin, never the DSN credentials or project ID.
    try {
      const sentry = new URL(sentryDsn);
      if (sentry.protocol === "https:" || sentry.protocol === "http:") {
        connectSources.push(sentry.origin);
      }
    } catch {
      // A malformed optional DSN must not break every page request.
    }
  }

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https: ${apiOrigin}`,
    `media-src 'self' blob: https: ${apiOrigin}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    // 'self': Amble shows the site's own pages (the radio) in a frame.
    `frame-src 'self' ${apiOrigin} ${FRAME_ORIGINS.join(" ")}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Only RadShift's own pages may frame it (Amble frames /radio).
    "frame-ancestors 'self'",
  ];

  if (https) {
    directives.push("upgrade-insecure-requests");
  }

  directives.push(`report-uri ${cspReportUrl(apiUrl)}`, "report-to csp");

  return directives.join("; ");
}
