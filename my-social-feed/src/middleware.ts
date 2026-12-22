import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "./lib/config";
import { buildCsp, cspReportUrl } from "./lib/csp";

const CSP_ENFORCE = process.env.CSP_ENFORCE === "1";

const CSP_HEADER = CSP_ENFORCE
  ? "Content-Security-Policy"
  : "Content-Security-Policy-Report-Only";

export function middleware(request: NextRequest) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = btoa(String.fromCharCode(...bytes));

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();

  const https = forwardedProto
    ? forwardedProto === "https"
    : request.nextUrl.protocol === "https:";

  const policy = buildCsp({
    nonce,
    apiUrl: API_URL,
    sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    dev: process.env.NODE_ENV === "development",
    https,
    path: request.nextUrl.pathname,
  });

  // Next reads the request CSP to nonce its framework and hydration scripts.
  // Only the response header below determines browser enforcement.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  requestHeaders.delete("Content-Security-Policy-Report-Only");

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set(CSP_HEADER, policy);
  response.headers.set(
    "Reporting-Endpoints",
    `csp="${cspReportUrl(API_URL)}"`,
  );

  return response;
}

export const STATIC_SKIP =
  "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|svg|ico|webp|avif|css|js|mjs|map|txt|xml|json|woff2?|ttf|otf|mp3|wav|ogg|mp4|webm|wasm|pdf)$).*)";

export const config = {
  matcher: [
    {
      // Static files only, by type: a username may contain a dot
      // (/profile/john.doe), and that page needs its policy too.
      // Next reads this at build time, so it must be the literal; the test
      // checks it equals STATIC_SKIP.
      source: "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|svg|ico|webp|avif|css|js|mjs|map|txt|xml|json|woff2?|ttf|otf|mp3|wav|ogg|mp4|webm|wasm|pdf)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
