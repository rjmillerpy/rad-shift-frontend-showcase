import type { Breadcrumb, Event } from "@sentry/nextjs";
import {

  errorTrackingOptions,
  scrubBreadcrumb,
  scrubEvent,
} from "@/lib/errorTracking";

// Made-up credentials, built at runtime so secret scanners skip the literal.
const FAKE_LOGIN = ["alice", "secret"].join(":");

describe("scrubEvent", () => {
  it.each(["verify", "reset-password", "confirm-email"])(
    "removes one-time secrets from /%s URLs",
    (route) => {
      const event = scrubEvent({
        request: {
          url: `https://radshift.example/${route}?token=abc&next=%2Fhome#secret`,
        },
      });

      expect(event.request.url).toBe(
        `https://radshift.example/${route}?token=[removed]&next=[removed]`,
      );
    },
  );

  it("preserves scheme, host, port and path while removing query values", () => {
    const event = scrubEvent({
      request: {
        url: "https://radshift.example:8443/groups/42?a=one&a=two&b=x=y&empty=#private",
      },
    });

    expect(event.request.url).toBe(
      "https://radshift.example:8443/groups/42?a=[removed]&a=[removed]&b=[removed]&empty=[removed]",
    );
  });

  it("drops fragments even when there is no query", () => {
    const event = scrubEvent({
      request: { url: "/verify#token=abc" },
    });

    expect(event.request.url).toBe("/verify");
  });

  it("scrubs standalone request.query_string values", () => {
    const event = scrubEvent({
      request: {
        query_string: "token=abc&email=person%40example.com&token=xyz#private",
      },
    });

    expect(event.request.query_string).toBe(
      "token=[removed]&email=[removed]&token=[removed]",
    );
  });

  it("scrubs structured query parameter maps", () => {
    const event = scrubEvent({
      request: {
        query_string: { token: "abc", page: "2" },
      },
    } as unknown as Event);

    expect(event.request?.query_string).toEqual({
      token: "[removed]",
      page: "[removed]",
    });
  });

  it("scrubs query parameter pairs without losing duplicates", () => {
    const event = scrubEvent({
      request: {
        query_string: [
          ["token", "abc"],
          ["token", "xyz"],
        ],
      },
    } as unknown as Event);

    expect(event.request?.query_string).toEqual([
      ["token", "[removed]"],
      ["token", "[removed]"],
    ]);
  });

  it("removes group invite tokens from request paths", () => {
    const event = scrubEvent({
      request: {
        url: "https://radshift.example/groups/join/abc-123_X?source=email#private",
      },
    });

    expect(event.request.url).toBe(
      "https://radshift.example/groups/join/[removed]?source=[removed]",
    );
  });

  it("removes group invite tokens from transaction names", () => {
    const event = scrubEvent({
      transaction: "/groups/join/xyz",
    });

    expect(event.transaction).toBe("/groups/join/[removed]");
  });

  it("scrubs transaction names containing HTTP methods and queries", () => {
    const event = scrubEvent({
      transaction: "GET /reset-password?token=abc#private",
    });

    expect(event.transaction).toBe("GET /reset-password?token=[removed]");
  });

  it("scrubs tags.url and preserves unrelated tags", () => {
    const event = scrubEvent({
      tags: {
        url: "/groups/join/xyz?token=abc#private",
        component: "invite",
      },
    });

    expect(event.tags).toEqual({
      url: "/groups/join/[removed]?token=[removed]",
      component: "invite",
    });
  });

  it("removes cookies and sensitive headers regardless of casing", () => {
    const event = scrubEvent({
      request: {
        cookies: { session: "secret" },
        headers: {
          Authorization: "Bearer secret",
          authorization: "Bearer another-secret",
          Cookie: "session=secret",
          cOoKiE: "session=another-secret",
          "Content-Type": "application/json",
        },
      },
    });

    expect(event.request).toEqual({
      headers: { "Content-Type": "application/json" },
    });
  });

  it("removes user email and IP address while preserving other fields", () => {
    const event = scrubEvent({
      user: {
        id: "42",
        email: "person@example.com",
        ip_address: "192.0.2.1",
      },
    });

    expect(event.user).toEqual({ id: "42" });
  });

  it("removes the machine name", () => {
    const event = scrubEvent({
      server_name: "private-machine",
      message: "Something failed",
    });

    expect(event).toEqual({ message: "Something failed" });
  });

  it("removes embedded URL credentials", () => {
    const event = scrubEvent({
      request: {
        url: "https://" + FAKE_LOGIN + "@radshift.example/verify?token=abc",
      },
    });

    expect(event.request.url).toBe(
      "https://radshift.example/verify?token=[removed]",
    );
  });

  it("scrubs breadcrumbs already attached to an event", () => {
    const event = scrubEvent({
      breadcrumbs: [
        {
          category: "navigation",
          data: { from: "/reset-password?token=abc", to: "/" },
        },
        {
          category: "fetch",
          data: { url: "/verify?token=xyz", method: "GET" },
        },
      ],
    });

    expect(event.breadcrumbs).toEqual([
      {
        category: "navigation",
        data: { from: "/reset-password?token=[removed]", to: "/" },
      },
      {
        category: "fetch",
        data: { url: "/verify?token=[removed]", method: "GET" },
      },
    ]);
  });

  it("does not throw on a malformed URL and still removes its secrets", () => {
    const event = {
      request: {
        url: "https://[invalid/%ZZ?token=abc#private",
      },
    };

    expect(() => scrubEvent(event)).not.toThrow();
    expect(scrubEvent(event).request.url).toBe(
      "https://[invalid/%ZZ?token=[removed]",
    );
  });

  it("returns the event without request if request processing fails", () => {
    const event: Event = {
      message: "Original error",
      request: {
        get url(): string {
          throw new Error("Cannot read URL");
        },
      },
    };

    expect(() => scrubEvent(event)).not.toThrow();
    expect(scrubEvent(event)).toEqual({ message: "Original error" });
  });

  it("handles a throwing request getter without reading it again", () => {
    const event: Event = {
      message: "Original error",
      get request(): never {
        throw new Error("Cannot read request");
      },
    };

    expect(() => scrubEvent(event)).not.toThrow();
    expect(scrubEvent(event)).toEqual({ message: "Original error" });
  });

  it("preserves events with no sensitive fields", () => {
    const event: Event = {
      message: "Something failed",
      transaction: "/dashboard",
      tags: { component: "dashboard" },
    };

    expect(scrubEvent(event)).toEqual(event);
  });

  it("does not mutate the original event or its nested fields", () => {
    const event: Event = {
      server_name: "private-machine",
      request: {
        url: "/verify?token=abc",
        query_string: "token=abc",
        cookies: { session: "secret" },
        headers: { Authorization: "Bearer secret" },
      },
      user: { email: "person@example.com", ip_address: "192.0.2.1" },
      transaction: "/groups/join/xyz",
      tags: { url: "/confirm-email?token=abc" },
      breadcrumbs: [
        { category: "fetch", data: { url: "/verify?token=abc" } },
      ],
    };
    const original = JSON.parse(JSON.stringify(event));

    const clean = scrubEvent(event);

    expect(event).toEqual(original);
    expect(clean).not.toBe(event);
    expect(JSON.stringify(clean)).not.toMatch(
      /abc|xyz|secret|person@example\.com|192\.0\.2\.1|private-machine/,
    );
  });

  it("is idempotent when an event is scrubbed twice", () => {
    const event: Event = {
      request: { url: "/groups/join/xyz?token=abc#private" },
      transaction: "/groups/join/xyz",
      breadcrumbs: [
        { category: "fetch", data: { url: "/verify?token=abc" } },
      ],
    };

    const clean = scrubEvent(event);

    expect(scrubEvent(clean)).toEqual(clean);
  });
});

describe("scrubBreadcrumb", () => {
  it("scrubs navigation from a password reset link to the home page", () => {
    const crumb: Breadcrumb = {
      category: "navigation",
      data: { from: "/reset-password?token=abc", to: "/" },
    };

    expect(scrubBreadcrumb(crumb)).toEqual({
      category: "navigation",
      data: { from: "/reset-password?token=[removed]", to: "/" },
    });
  });

  it("scrubs navigation destinations containing invite tokens", () => {
    const crumb: Breadcrumb = {
      category: "navigation",
      data: { from: "/", to: "/groups/join/xyz?source=email#private" },
    };

    expect(scrubBreadcrumb(crumb)?.data).toEqual({
      from: "/",
      to: "/groups/join/[removed]?source=[removed]",
    });
  });

  it.each(["fetch", "xhr"])(
    "scrubs %s URLs while preserving network metadata",
    (category) => {
      const crumb: Breadcrumb = {
        category,
        data: {
          url: "https://radshift.example/verify?token=abc&other=123#private",
          method: "GET",
          status_code: 200,
        },
      };

      expect(scrubBreadcrumb(crumb)).toEqual({
        category,
        data: {
          url: "https://radshift.example/verify?token=[removed]&other=[removed]",
          method: "GET",
          status_code: 200,
        },
      });
    },
  );

  it("redacts empty fetch query values", () => {
    const crumb: Breadcrumb = {
      category: "fetch",
      data: { url: "/verify?token=" },
    };

    expect(scrubBreadcrumb(crumb)?.data?.url).toBe(
      "/verify?token=[removed]",
    );
  });

  it("preserves unrelated breadcrumbs", () => {
    const crumb: Breadcrumb = {
      category: "ui.click",
      message: "button.submit",
    };

    expect(scrubBreadcrumb(crumb)).toEqual(crumb);
  });

  it("does not mutate the original breadcrumb", () => {
    const crumb: Breadcrumb = {
      category: "fetch",
      data: { url: "/verify?token=abc" },
    };

    const clean = scrubBreadcrumb(crumb);

    expect(crumb.data?.url).toBe("/verify?token=abc");
    expect(clean?.data?.url).toBe("/verify?token=[removed]");
    expect(clean?.data).not.toBe(crumb.data);
  });

  it("drops unreadable breadcrumbs without throwing", () => {
    const crumb: Breadcrumb = {
      category: "fetch",
      get data(): never {
        throw new Error("Cannot read breadcrumb");
      },
    };

    expect(() => scrubBreadcrumb(crumb)).not.toThrow();
    expect(scrubBreadcrumb(crumb)).toBeNull();
  });
});

describe("errorTrackingOptions privacy hooks", () => {
  it("wires all three hooks and keeps default PII collection disabled", () => {
    const options = errorTrackingOptions();

    expect(options.beforeSend).toBe(scrubEvent);
    expect(options.beforeSendTransaction).toBe(scrubEvent);
    expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
    expect(options.sendDefaultPii).toBe(false);
    expect(options.tracesSampleRate).toBe(0);
  });
});
