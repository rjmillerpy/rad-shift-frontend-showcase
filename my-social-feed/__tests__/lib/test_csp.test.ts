import { buildCsp, cspReportUrl, CANVAS_REPORTER_HASH } from "../../src/lib/csp";

const options = {
  nonce: "AAECAwQFBgcICQoLDA0ODw==",
  apiUrl: "https://api.example.com:8443/v1/",
  dev: false,
  https: true,
};

function directive(policy: string, name: string): string[] {
  const entry = policy
    .split(";")
    .map((part) => part.trim().split(/\s+/))
    .find((parts) => parts[0] === name);

  if (!entry) {
    throw new Error(`Missing CSP directive: ${name}`);
  }

  return entry.slice(1);
}

describe("buildCsp", () => {
  it("uses the supplied nonce and strict-dynamic without inline scripts", () => {
    const policy = buildCsp(options);
    const scripts = directive(policy, "script-src");

    expect(scripts).toEqual([
      "'self'",
      `'nonce-${options.nonce}'`,
      "'strict-dynamic'",
      "'wasm-unsafe-eval'",
    ]);
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it("uses a different nonce when supplied", () => {
    const nonce = "Dw4NDAsKCQgHBgUEAwIBAA==";
    const policy = buildCsp({ ...options, nonce });

    expect(directive(policy, "script-src")).toContain(`'nonce-${nonce}'`);
    expect(policy).not.toContain(options.nonce);
  });

  it("allows unsafe-eval only in development", () => {
    const development = buildCsp({ ...options, dev: true });
    const production = buildCsp({ ...options, dev: false });

    expect(directive(development, "script-src")).toContain("'unsafe-eval'");
    expect(directive(production, "script-src")).not.toContain("'unsafe-eval'");
    expect(directive(development, "script-src")).not.toContain(
      "'unsafe-inline'",
    );
  });

  it("allows inline styles and restricts document capabilities", () => {
    const policy = buildCsp(options);

    expect(directive(policy, "default-src")).toEqual(["'self'"]);
    expect(directive(policy, "style-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
    expect(directive(policy, "font-src")).toEqual(["'self'", "data:"]);
    expect(directive(policy, "worker-src")).toEqual(["'self'", "blob:"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
    expect(directive(policy, "frame-ancestors")).toEqual(["'self'"]);
  });

  it("uses the API origin and secure WebSocket equivalent without URL paths", () => {
    const policy = buildCsp(options);
    const apiOrigin = "https://api.example.com:8443";

    expect(directive(policy, "connect-src")).toEqual([
      "'self'",
      apiOrigin,
      "wss://api.example.com:8443",
    ]);
    expect(directive(policy, "img-src")).toEqual([
      "'self'",
      "data:",
      "blob:",
      "https:",
      apiOrigin,
    ]);
    expect(directive(policy, "media-src")).toEqual([
      "'self'",
      "blob:",
      "https:",
      apiOrigin,
    ]);
    expect(directive(policy, "frame-src")).toContain(apiOrigin);
    expect(policy).not.toContain("/v1/");
  });

  it("allows the local HTTP API and its ws origin", () => {
    const apiUrl = "http://localhost:5000";
    const policy = buildCsp({ ...options, apiUrl, https: false });

    expect(directive(policy, "connect-src")).toEqual([
      "'self'",
      apiUrl,
      "ws://localhost:5000",
    ]);

    for (const name of ["img-src", "media-src", "frame-src"]) {
      expect(directive(policy, name)).toContain(apiUrl);
    }
  });

  it("allows only the site itself, the API and the seven supported player origins in frames", () => {
    const frames = directive(buildCsp(options), "frame-src");

    expect(frames).toEqual([
      "'self'",
      "https://api.example.com:8443",
      "https://open.spotify.com",
      "https://embed.music.apple.com",
      "https://www.youtube-nocookie.com",
      "https://w.soundcloud.com",
      "https://widget.deezer.com",
      "https://embed.tidal.com",
      "https://audiomack.com",
    ]);
  });

  it("adds only the Sentry ingest origin when a DSN is configured", () => {
    const sentryDsn = "https://publickey@o123.ingest.sentry.io/456";
    const policy = buildCsp({ ...options, sentryDsn });

    expect(directive(policy, "connect-src")).toEqual([
      "'self'",
      "https://api.example.com:8443",
      "wss://api.example.com:8443",
      "https://o123.ingest.sentry.io",
    ]);
    expect(policy).not.toContain("publickey");
    expect(policy).not.toContain("/456");
  });

  it("omits Sentry when the DSN is absent, empty or malformed", () => {
    const expected = [
      "'self'",
      "https://api.example.com:8443",
      "wss://api.example.com:8443",
    ];

    for (const sentryDsn of [undefined, "", "not-a-url"]) {
      const policy = buildCsp({ ...options, sentryDsn });
      expect(directive(policy, "connect-src")).toEqual(expected);
    }
  });

  it("upgrades insecure requests only on HTTPS pages", () => {
    const secure = buildCsp({ ...options, https: true });
    const insecure = buildCsp({ ...options, https: false });

    expect(directive(secure, "upgrade-insecure-requests")).toEqual([]);
    expect(insecure).not.toContain("upgrade-insecure-requests");
  });

  it("reports to the API origin through both reporting mechanisms", () => {
    const policy = buildCsp(options);
    const endpoint = "https://api.example.com:8443/security/csp-report";

    expect(cspReportUrl(options.apiUrl)).toBe(endpoint);
    expect(directive(policy, "report-uri")).toEqual([endpoint]);
    expect(directive(policy, "report-to")).toEqual(["csp"]);
  });

  it("produces a single-line HTTP header value", () => {
    expect(buildCsp(options)).not.toMatch(/[\r\n]/);
  });
});

describe("per-page script permissions", () => {
  const base = { nonce: "n", apiUrl: "http://localhost:5000", dev: false, https: false };
  const scripts = (path: string) =>
    buildCsp({ ...base, path }).split("; ").find((d) => d.startsWith("script-src")) ?? "";

  it("allows string evaluation only on Amble's pages", () => {
    expect(scripts("/amble")).toContain("'unsafe-eval'");
    expect(scripts("/amble/room")).toContain("'unsafe-eval'");
    expect(scripts("/ambler")).not.toContain("'unsafe-eval'");
    expect(scripts("/")).not.toContain("'unsafe-eval'");
  });

  it("allows the canvas height reporter only on the canvas editor", () => {
    expect(scripts("/profile/customize")).toContain(CANVAS_REPORTER_HASH);
    expect(scripts("/profile/someone")).not.toContain("sha256");
  });

  it("lets the site frame its own pages and nobody else", () => {
    const policy = buildCsp(base);
    expect(policy).toContain("frame-ancestors 'self'");
    expect(policy).toMatch(/frame-src 'self' /);
  });
});
