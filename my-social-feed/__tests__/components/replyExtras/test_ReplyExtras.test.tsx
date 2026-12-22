import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ReplyExtras from "@/components/replyExtras/ReplyExtras";
import type { ReplyExtrasValue } from "@/components/replyExtras/replyExtras";

const parentText = "We need staff every Sunday at the East Branch.";

function Harness({
  text,
  disabled = false,
}: {
  text?: string;
  disabled?: boolean;
}) {
  const [value, setValue] = useState<ReplyExtrasValue>({});

  return (
    <ReplyExtras
      value={value}
      onChange={setValue}
      parentText={text}
      parentUsername="RiverBend"
      disabled={disabled}
    />
  );
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function openExtras() {
  fireEvent.click(button("link, quote or tag"));
}

describe("ReplyExtras", () => {
  it("starts folded and exposes optional controls on demand", () => {
    render(<Harness />);

    expect(button("link, quote or tag")).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    expect(screen.queryByRole("button", { name: "add link" })).toBeNull();
    expect(screen.queryByRole("button", { name: "asking" })).toBeNull();

    openExtras();

    expect(button("link, quote or tag")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    expect(screen.getByRole("group", { name: "source (optional)" }))
      .toBeInTheDocument();

    expect(screen.getByRole("group", { name: "tag (optional)" }))
      .toBeInTheDocument();
  });

  it("selects only one tag and clears it on a second tap", () => {
    render(<Harness />);
    openExtras();

    for (const name of ["asking", "adding", "pushing back", "joking"]) {
      expect(button(name)).toHaveAttribute("aria-pressed", "false");
    }

    fireEvent.click(button("asking"));
    expect(button("asking")).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(button("pushing back"));
    expect(button("asking")).toHaveAttribute("aria-pressed", "false");
    expect(button("pushing back")).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(button("pushing back"));
    expect(button("pushing back")).toHaveAttribute("aria-pressed", "false");
  });

  it("attaches a link, keeps its case, and removes it without clearing the tag", () => {
    render(<Harness />);
    openExtras();

    fireEvent.click(button("adding"));
    fireEvent.click(button("add link"));

    const input = screen.getByRole("textbox", { name: "source link" });

    expect(input).toHaveAttribute("maxlength", "2048");

    fireEvent.change(input, {
      target: { value: "https://library.example.org/EastBranch" },
    });

    fireEvent.click(button("attach"));

    expect(screen.getByText("library.example.org")).toBeInTheDocument();
    expect(screen.getByText("https://library.example.org/EastBranch"))
      .toHaveClass("keep-case");

    expect(screen.queryByRole("button", { name: "quote post" })).toBeNull();

    expect(button("remove")).toHaveFocus();
    fireEvent.click(button("remove"));

    expect(button("add link")).toHaveFocus();
    expect(button("quote post")).toBeInTheDocument();
    expect(button("adding")).toHaveAttribute("aria-pressed", "true");
  });

  it("rejects non-web links inline", () => {
    render(<Harness />);
    openExtras();

    fireEvent.click(button("add link"));

    fireEvent.change(screen.getByRole("textbox", { name: "source link" }), {
      target: { value: "javascript:alert(1)" },
    });

    fireEvent.click(button("attach"));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "enter a valid http or https link",
    );
    expect(screen.queryByRole("button", { name: "remove" })).toBeNull();
  });

  it("attaches a selected passage from the parent", () => {
    render(<Harness text={parentText} />);
    openExtras();
    fireEvent.click(button("quote post"));

    const parent = screen.getByRole("textbox", {
      name: "select a passage from the post",
    }) as HTMLTextAreaElement;

    const start = parentText.indexOf("East Branch");
    parent.setSelectionRange(start, start + "East Branch".length);

    fireEvent.click(button("use selection"));

    expect(screen.getByRole("textbox", {
      name: "or paste the exact passage",
    })).toHaveValue("East Branch");

    fireEvent.click(button("attach"));

    expect(screen.getByText("“East Branch”")).toHaveClass("keep-case");
    expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
    expect(screen.queryByRole("button", { name: "add link" })).toBeNull();
  });

  it("requires a word-for-word quote when parent text is available", () => {
    render(<Harness text={parentText} />);
    openExtras();
    fireEvent.click(button("quote post"));

    fireEvent.change(screen.getByRole("textbox", {
      name: "or paste the exact passage",
    }), {
      target: { value: "east branch" },
    });

    fireEvent.click(button("attach"));

    expect(screen.getByRole("alert"))
      .toHaveTextContent("that quote isn't in the post");
  });

  it("supports paste-only quoting without exposing unavailable parent text", () => {
    render(<Harness />);
    openExtras();
    fireEvent.click(button("quote post"));

    expect(screen.queryByRole("textbox", {
      name: "select a passage from the post",
    })).toBeNull();

    const passage = screen.getByRole("textbox", {
      name: "paste a passage from the post",
    });

    fireEvent.change(passage, {
      target: { value: "a".repeat(281) },
    });

    fireEvent.click(button("attach"));

    expect(screen.getByRole("alert"))
      .toHaveTextContent("280 characters or fewer");

    fireEvent.change(passage, {
      target: { value: "a".repeat(280) },
    });

    fireEvent.click(button("attach"));

    expect(button("remove")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps attached extras when folded and reopened", () => {
    render(<Harness />);
    openExtras();

    fireEvent.click(button("joking"));
    openExtras();

    expect(screen.queryByRole("button", { name: "joking" })).toBeNull();

    openExtras();
    expect(button("joking")).toHaveAttribute("aria-pressed", "true");
  });

  it("disables the disclosure while sending", () => {
    render(<Harness disabled />);
    expect(button("link, quote or tag")).toBeDisabled();
  });

  it("does not submit an enclosing form when attaching with enter", () => {
    const submit = jest.fn();

    render(
      <form onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}>
        <Harness />
      </form>,
    );

    openExtras();
    fireEvent.click(button("add link"));

    const input = screen.getByRole("textbox", { name: "source link" });

    fireEvent.change(input, {
      target: { value: "https://example.org/Case" },
    });

    fireEvent.keyDown(input, { key: "Enter" });

    expect(button("remove")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });
});
