/**
 * Sentry settings shared by the Node server, the edge runtime and the
 * browser (roadmap item 25; the backend's side is app/error_tracking/).
 *
 * Off unless NEXT_PUBLIC_SENTRY_DSN was set when the image was built
 * (Publish passes it from the repository variable), so tests, CI and local
 * builds send nothing. NEXT_PUBLIC_* values are inlined at build time, which
 * is why each one is spelled out in full below.
 */

import type { Breadcrumb, Event } from "@sentry/nextjs";

export const DEFAULT_SENTRY_ENVIRONMENT = "local";

const REMOVED = "[removed]";

export interface ErrorTrackingOptions {
  dsn: string | undefined;
  enabled: boolean;
  environment: string;
  release: string | undefined;
  // Errors only: performance traces count against a separate quota.
  tracesSampleRate: number;
  // No IP addresses, cookies or request bodies on events.
  sendDefaultPii: false;
  beforeSend: typeof scrubEvent;
  beforeSendTransaction: typeof scrubEvent;
  beforeBreadcrumb: typeof scrubBreadcrumb;
}

/**
 * Preserve parameter names, ordering and duplicates. Work on the raw
 * string so malformed URLs and relative paths are safe to process too.
 */
function scrubQueryString(query: string): string {
  return query
    .split("#", 1)[0]
    .split("&")
    .map((parameter) => {
      const equals = parameter.indexOf("=");
      return equals === -1
        ? parameter
        : `${parameter.slice(0, equals)}=${REMOVED}`;
    })
    .join("&");
}

function scrubUrl(value: string): string {
  const withoutFragment = value.split("#", 1)[0];
  const question = withoutFragment.indexOf("?");
  const path = question === -1
    ? withoutFragment
    : withoutFragment.slice(0, question);

  const cleanPath = path
    // Remove embedded URL credentials while retaining the host.
    .replace(/\/\/[^/]*@/g, "//")
    .replace(/(\/groups\/join\/)[^/]+/gi, `$1${REMOVED}`);

  if (question === -1) {
    return cleanPath;
  }

  return `${cleanPath}?${scrubQueryString(withoutFragment.slice(question + 1))}`;
}

/**
 * Sentry can represent a query as a string, a parameter map or pairs.
 * Preserve the representation without retaining any parameter values.
 */
function scrubQuery(query: unknown): unknown {
  if (typeof query === "string") {
    return scrubQueryString(query);
  }

  if (Array.isArray(query)) {
    return query.map((pair) => {
      if (!Array.isArray(pair) || typeof pair[0] !== "string") {
        throw new TypeError("Invalid query parameter");
      }
      return [pair[0], REMOVED];
    });
  }

  if (query !== null && typeof query === "object") {
    return Object.fromEntries(
      Object.keys(query).map((name) => [name, REMOVED]),
    );
  }

  throw new TypeError("Invalid query string");
}

/**
 * Scrub navigation and network breadcrumbs before Sentry stores them.
 * Drop an unreadable breadcrumb rather than forwarding its raw contents.
 */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  try {
    if (!crumb.data) {
      return { ...crumb };
    }

    const data = { ...crumb.data };

    for (const key of ["from", "to", "url"]) {
      if (typeof data[key] === "string") {
        data[key] = scrubUrl(data[key]);
      }
    }

    return { ...crumb, data };
  } catch {
    return null;
  }
}

/**
 * Apply the same protections to errors and transactions. Copy each
 * modified object so callers retain their original event.
 */
export function scrubEvent<T extends Event>(event: T): T {
  try {
    const clean = { ...event };

    delete clean.server_name;

    if (event.request) {
      const request = { ...event.request };

      delete request.cookies;

      if (typeof request.url === "string") {
        request.url = scrubUrl(request.url);
      }

      if (request.query_string !== undefined) {
        request.query_string = scrubQuery(
          request.query_string,
        ) as typeof request.query_string;
      }

      if (request.headers) {
        const headers = { ...request.headers };

        for (const name of Object.keys(headers)) {
          if (/^(authorization|cookie)$/i.test(name)) {
            delete headers[name];
          }
        }

        request.headers = headers;
      }

      clean.request = request;
    }

    if (event.user) {
      const user = { ...event.user };
      delete user.ip_address;
      delete user.email;
      clean.user = user;
    }

    if (typeof event.transaction === "string") {
      clean.transaction = scrubUrl(event.transaction);
    }

    if (typeof event.tags?.url === "string") {
      clean.tags = { ...event.tags, url: scrubUrl(event.tags.url) };
    }

    // Also cover breadcrumbs attached directly to an event.
    if (event.breadcrumbs) {
      clean.breadcrumbs = event.breadcrumbs
        .map(scrubBreadcrumb)
        .filter((crumb): crumb is Breadcrumb => crumb !== null);
    }

    return clean;
  } catch {
    // Never let a scrubbing failure interfere with error reporting.
    // Avoid reading request again in case its getter caused the failure.
    try {
      return Object.fromEntries(
        Object.entries(Object.getOwnPropertyDescriptors(event))
          .filter(([key]) => key !== "request")
          .filter(([, descriptor]) => descriptor.enumerable && "value" in descriptor)
          .map(([key, descriptor]) => [key, descriptor.value]),
      ) as T;
    } catch {
      return {} as T;
    }
  }
}

export function errorTrackingOptions(): ErrorTrackingOptions {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;
  return {
    dsn,
    enabled: dsn !== undefined,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || DEFAULT_SENTRY_ENVIRONMENT,
    // The commit the image was built from, so an issue names its deploy.
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
    tracesSampleRate: 0,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
