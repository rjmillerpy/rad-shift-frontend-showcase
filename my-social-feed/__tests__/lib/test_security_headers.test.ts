import type { NextConfig } from "next";
import nextConfig from "../../next.config";

// Isolate the application configuration from Sentry's build integration.
jest.mock("@sentry/nextjs/config", () => ({
  withSentryConfig: (config: NextConfig) => config,
}));

describe("Next.js security headers", () => {
  it("disables the X-Powered-By header", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("sets every required security header on every path", async () => {
    expect(nextConfig.headers).toBeDefined();

    const rules = await nextConfig.headers?.();
    const allPaths = rules?.find((rule) => rule.source === "/:path*");

    expect(allPaths).toBeDefined();

    const headers = Object.fromEntries(
      (allPaths?.headers ?? []).map(({ key, value }) => [key, value]),
    );

    expect(headers).toMatchObject({
      "Strict-Transport-Security": "max-age=31536000",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "SAMEORIGIN",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()",
    });
  });

  it("leaves nonce-based CSP generation to middleware", async () => {
    const rules = await nextConfig.headers?.();

    for (const rule of rules ?? []) {
      for (const { key } of rule.headers) {
        expect(key.toLowerCase()).not.toBe("content-security-policy");
        expect(key.toLowerCase()).not.toBe(
          "content-security-policy-report-only",
        );
      }
    }
  });
});
