import { render, screen } from "@testing-library/react";
import Acronyms from "@/components/Acronyms";
import { AiTag, BriefText, QuotedBrief, WarningLabel } from "@/components/feedMode/BriefText";
import { systemLine } from "@/components/groups/SystemLine";
import { fullText } from "../../test-utils/fullText";

describe("Acronyms", () => {
  it("wraps only the acronyms in keep-case", () => {
    const { container } = render(<p><Acronyms text="Show AI-generated posts by ID" /></p>);
    expect(container).toHaveTextContent("Show AI-generated posts by ID");
    expect([...container.querySelectorAll(".keep-case")].map((el) => el.textContent)).toEqual(["AI", "ID"]);
  });

  it("leaves a string with no acronym alone", () => {
    const { container } = render(<p><Acronyms text="Paid (oh no)" /></p>);
    expect(container.querySelector(".keep-case")).toBeNull();
  });
});

describe("BriefText", () => {
  it("keeps the author's warning in its own case after the site's label", () => {
    render(<p><WarningLabel warning="Spiders!" /></p>);
    expect(screen.getByText(fullText("content warning: Spiders!"))).toBeInTheDocument();
    expect(screen.getByText("Spiders!")).toHaveClass("keep-case");
  });

  it("uses lower-case site copy even inside a keep-case parent", () => {
    render(<p className="keep-case"><WarningLabel warning="TV SPOILERS" /></p>);
    expect(screen.getByText(fullText("content warning: TV SPOILERS"))).toBeInTheDocument();
    expect(screen.getByText("TV SPOILERS")).toHaveClass("keep-case");
  });

  it("shows the words when there is no warning, clipped to the limit", () => {
    render(<p><BriefText post={{ content_warning: null, ai_label: null }} text="Hello There" limit={5} /></p>);
    expect(screen.getByText("Hello…")).toHaveClass("keep-case");
  });

  it("clips only the author's warning and keeps the prefix intact", () => {
    render(
      <p>
        <BriefText
          post={{ content_warning: "Big Spiders", ai_label: null }}
          text="Hidden Words"
          limit={3}
        />
      </p>,
    );
    expect(screen.getByText(fullText("content warning: Big…"))).toBeInTheDocument();
    expect(screen.getByText("Big…")).toHaveClass("keep-case");
    expect(screen.queryByText(/Hidden Words/)).not.toBeInTheDocument();
  });

  it("keeps the AI acronym capitalised in a standalone tag", () => {
    render(<p><AiTag /></p>);
    expect(screen.getByText("AI-generated")).toHaveClass("keep-case");
  });

  it("tags an AI-labelled quote", () => {
    render(<p><QuotedBrief quoted={{ content_warning: null, ai_label: "author", text: "Hi" }} /></p>);
    expect(screen.getByText(fullText("[AI-generated] Hi"))).toBeInTheDocument();
    expect(screen.getByText("[AI-generated]")).toHaveClass("keep-case");
    expect(screen.getByText("Hi")).toHaveClass("keep-case");
  });

  it("preserves the AI acronym and the warning's case together", () => {
    render(
      <p>
        <QuotedBrief quoted={{ content_warning: "TV Spoilers", ai_label: "author", text: "Hidden Words" }} />
      </p>,
    );
    expect(screen.getByText(fullText("[AI-generated] content warning: TV Spoilers")))
      .toBeInTheDocument();
    expect(screen.getByText("[AI-generated]")).toHaveClass("keep-case");
    expect(screen.getByText("TV Spoilers")).toHaveClass("keep-case");
    expect(screen.queryByText(/Hidden Words/)).not.toBeInTheDocument();
  });
});

describe("systemLine", () => {
  it("keeps the names it knows in their case", () => {
    const { container } = render(<p>{systemLine("Ann renamed the chat to Book Club", ["Book Club", "Ann", "Bo"])}</p>);
    expect([...container.querySelectorAll(".keep-case")].map((el) => el.textContent)).toEqual(["Ann", "Book Club"]);
  });

  it("returns the line untouched when no name is in it", () => {
    expect(systemLine("The vote failed, 1 to 2.", ["Ann"])).toBe("The vote failed, 1 to 2.");
    expect(systemLine("The vote failed.", [])).toBe("The vote failed.");
  });
});
