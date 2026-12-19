import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  Frame,
  IconCap,
  Key,
  Panel,
  Surface,
  Well,
} from "@/components/softtouch";

describe("Surface", () => {
  it("creates the approved paint hierarchy and preserves its content", () => {
    const { container } = render(
      <Surface surfaceRole="panel" pressed data-testid="host">
        <Surface surfaceRole="key" data-testid="child">
          Child
        </Surface>
      </Surface>,
    );

    const host = screen.getByTestId("host");
    const child = screen.getByTestId("child");

    expect(host).toHaveClass("surface", "plate", "is-down");
    expect(host).toHaveAttribute("data-role", "panel");
    expect(child).toHaveClass("surface", "key");
    expect(child).not.toHaveClass("is-down");

    const depth = host.firstElementChild;
    expect(depth).toHaveClass("depth");
    expect(depth).toHaveAttribute("aria-hidden", "true");
    expect(depth?.children).toHaveLength(2);
    expect(depth?.children[0]).toHaveClass("skin");
    expect(depth?.children[1]).toHaveClass("decor");
    expect(container.querySelector(".fx")).toBeNull();
  });

  it("forwards native props, role and React 19 refs", () => {
    const ref = createRef<HTMLAnchorElement>();

    render(
      <Surface
        as="a"
        href="/example"
        surfaceRole="row"
        className="custom"
        ref={ref}
        aria-label="Example"
      >
        Example
      </Surface>,
    );

    const link = screen.getByRole("link", { name: "Example" });

    expect(link).toHaveClass("surface", "custom");
    expect(link).toHaveAttribute("href", "/example");
    expect(link).toHaveAttribute("data-role", "row");
    expect(ref.current).toBe(link);
  });

  it("maps wells to the original input paint role", () => {
    render(<Surface surfaceRole="well" data-testid="well" />);
    expect(screen.getByTestId("well")).toHaveClass("well");
    expect(screen.getByTestId("well")).toHaveAttribute("data-role", "input");
  });

  it("renders structural wrappers without changing native semantics", () => {
    render(
      <Frame as="main">
        <Panel as="article">Content</Panel>
      </Frame>,
    );

    expect(screen.getByRole("main")).toHaveClass("housing");
    expect(screen.getByRole("article")).toHaveClass("plate");
  });
});

describe("Key and IconCap", () => {
  it("keeps the visual and ARIA pressed state synchronized", () => {
    const onClick = jest.fn();

    const { rerender } = render(
      <Key pressed={false} onClick={onClick}>
        Save
      </Key>,
    );

    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).not.toHaveClass("is-down");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<Key pressed>Save</Key>);

    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveClass("is-down");
  });

  it("does not give an ordinary action toggle semantics", () => {
    render(<Key>Continue</Key>);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-pressed");
  });

  it("keeps the icon key independent and hidden from assistive technology", () => {
    render(
      <Key pressed>
        <IconCap data-testid="cap">
          <svg aria-hidden="true" />
        </IconCap>
        Like
      </Key>,
    );

    const cap = screen.getByTestId("cap");

    expect(cap).toHaveAttribute("aria-hidden", "true");
    expect(cap).toHaveAttribute("data-role", "key");
    expect(cap).toHaveClass("surface", "icon-cap");
    expect(cap).not.toHaveClass("is-down");
    expect(screen.getByRole("button")).toHaveAccessibleName("Like");
  });
});

describe("Well", () => {
  it("associates its label with the input", () => {
    const ref = createRef<HTMLInputElement>();

    render(<Well label="Find a mode" type="search" ref={ref} />);
    const input = screen.getByLabelText("Find a mode");

    expect(input).toHaveAttribute("type", "search");
    expect(input.parentElement).toHaveClass("well", "surface");
    expect(ref.current).toBe(input);
  });

  it("supports textarea and select controls", () => {
    render(
      <>
        <Well as="textarea" label="Message" rows={3} />
        <Well as="select" label="Language">
          <option value="en">English</option>
        </Well>
      </>,
    );

    expect(screen.getByLabelText("Message")).toHaveAttribute("rows", "3");
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
  });
});
