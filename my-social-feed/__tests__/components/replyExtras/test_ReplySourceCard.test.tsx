import { render, screen } from "@testing-library/react";
import ReplySourceCard, {
  ReplyIntentText,
} from "@/components/replyExtras/ReplySourceCard";
import type { ReplyIntent } from "@/types/post";

describe("ReplySourceCard", () => {
  it("shows a domain and the original case-sensitive URL", () => {
    const url = "https://library.example.org/SundayHours?Branch=East";

    render(
      <ReplySourceCard
        source={{
          kind: "link",
          url,
          domain: "library.example.org",
        }}
      />,
    );

    const link = screen.getByRole("link", {
      name: /library\.example\.org/,
    });

    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");

    expect(screen.getByText("library.example.org")).toHaveClass("keep-case");
    expect(screen.getByText(url)).toHaveClass("keep-case");
  });

  it("shortens the visible URL without changing the destination", () => {
    const url = `https://example.org/${"A".repeat(150)}/End`;

    render(
      <ReplySourceCard
        source={{ kind: "link", url, domain: "example.org" }}
      />,
    );

    expect(screen.getByRole("link")).toHaveAttribute("href", url);
    expect(screen.getByTitle(url)).toHaveTextContent("…");
    expect(screen.getByTitle(url)).toHaveTextContent("/End");
  });

  it("does not render a dangerous URL returned by the API", () => {
    const { container } = render(
      <ReplySourceCard
        source={{
          kind: "link",
          url: "javascript:alert(1)",
          domain: "example.org",
        }}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a quote with optional parent attribution", () => {
    render(
      <ReplySourceCard
        source={{ kind: "quote", text: "We Need Staff" }}
        parentUsername="RiverBend"
      />,
    );

    expect(screen.getByText("“We Need Staff”")).toHaveClass("keep-case");
    expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
    expect(screen.getByText(/from the post/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("does not invent an author when the parent is unavailable", () => {
    render(
      <ReplySourceCard
        source={{ kind: "quote", text: "East Branch" }}
      />,
    );

    expect(screen.getByText("from the post")).toBeInTheDocument();
  });

  it("renders nothing for a plain reply", () => {
    const { container } = render(
      <>
        <ReplySourceCard source={null} />
        <ReplyIntentText intent={null} />
      </>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["asking", "asking"],
    ["adding", "adding"],
    ["pushing_back", "pushing back"],
    ["joking", "joking"],
  ] as const)("renders %s as %s", (intent, label) => {
    render(<ReplyIntentText intent={intent} />);
    expect(screen.getByText(label)).toHaveTextContent(`· ${label}`);
  });

  it("ignores an unknown intent", () => {
    const { container } = render(
      <ReplyIntentText intent={"unknown" as ReplyIntent} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
