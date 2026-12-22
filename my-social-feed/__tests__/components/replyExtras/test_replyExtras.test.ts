import {
  appendReplyExtras,
  parseSourceUrl,
  replyErrorMessage,
} from "@/components/replyExtras/replyExtras";

describe("reply extras request helpers", () => {
  it.each(["form", "params"])(
    "omits all optional fields for a plain reply using %s",
    (format) => {
      const body = format === "form"
        ? new FormData()
        : new URLSearchParams();

      body.set("text", "plain reply");
      appendReplyExtras(body, {});

      expect(body.get("text")).toBe("plain reply");
      expect(body.has("reply_intent")).toBe(false);
      expect(body.has("source_url")).toBe(false);
      expect(body.has("source_quote")).toBe(false);
    },
  );

  it("sends a link and intent using the backend names", () => {
    const body = new FormData();

    appendReplyExtras(body, {
      intent: "pushing_back",
      source: {
        kind: "link",
        domain: "library.example.org",
        url: "https://library.example.org/Sunday?Branch=East",
      },
    });

    expect(body.get("reply_intent")).toBe("pushing_back");
    expect(body.get("source_url")).toBe(
      "https://library.example.org/Sunday?Branch=East",
    );
    expect(body.has("source_quote")).toBe(false);
    expect(body.has("domain")).toBe(false);
  });

  it("preserves exact quoted text", () => {
    const body = new URLSearchParams();

    appendReplyExtras(body, {
      source: {
        kind: "quote",
        text: "East Branch\nSunday Hours",
      },
    });

    expect(body.get("source_quote")).toBe("East Branch\nSunday Hours");
    expect(body.has("source_url")).toBe(false);
    expect(body.has("reply_intent")).toBe(false);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://example.org",
    "/relative",
    "example.org",
    "https://",
    "",
  ])("rejects an invalid source URL %s", (value) => {
    expect(parseSourceUrl(value)).toBeNull();
  });

  it("accepts http and https and enforces the URL length limit", () => {
    expect(parseSourceUrl("http://example.org")?.hostname).toBe("example.org");
    expect(parseSourceUrl("https://example.org")?.hostname).toBe("example.org");

    const prefix = "https://example.org/";
    const exact = prefix + "a".repeat(2048 - prefix.length);

    expect(parseSourceUrl(exact)).not.toBeNull();
    expect(parseSourceUrl(`${exact}a`)).toBeNull();
  });

  it("reads a server detail message", () => {
    expect(replyErrorMessage({
      response: {
        status: 400,
        data: { detail: "that quote isn't in the post" },
      },
    })).toBe("that quote isn't in the post");
  });

  it("reads structured validation errors", () => {
    expect(replyErrorMessage({
      response: {
        status: 422,
        data: {
          detail: [
            { msg: "invalid link" },
            { msg: "invalid intent" },
          ],
        },
      },
    })).toBe("invalid link invalid intent");
  });

  it("falls back safely without a server detail", () => {
    expect(replyErrorMessage(new Error("network"), "try again")).toBe(
      "try again",
    );
  });
});
