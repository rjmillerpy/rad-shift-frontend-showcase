import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import WidgetEmbed from "@/components/WidgetEmbed";

const WIDGET = { id: 9, title: "Tidepool", icon_emoji: "🐚", width: 480, height: 360 };

describe("WidgetEmbed", () => {
  it("waits for Play before loading the widget", () => {
    render(<WidgetEmbed widget={WIDGET} />);
    expect(screen.getByText("🐚 Tidepool")).toBeInTheDocument();
    expect(screen.queryByTitle("Tidepool")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "In the store" })).toHaveAttribute("href", "/widgets/9");
  });

  it("plays it in the store's sandbox, at its size, and stops", () => {
    render(<WidgetEmbed widget={WIDGET} />);
    fireEvent.click(screen.getByRole("button", { name: "Play Tidepool" }));
    const frame = screen.getByTitle("Tidepool");
    expect(frame).toHaveAttribute("src", expect.stringMatching(/\/widgets\/9\/render$/));
    expect(frame).toHaveAttribute("sandbox", "allow-scripts allow-forms");
    expect(frame).toHaveStyle({ height: "360px" });
    expect(frame.parentElement?.parentElement).toHaveStyle({ maxWidth: "480px" });
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.queryByTitle("Tidepool")).not.toBeInTheDocument();
  });

  it("uses a puzzle piece when the widget has no emoji, and keeps clicks to itself", () => {
    const parent = jest.fn();
    render(<div onClick={parent}><WidgetEmbed widget={{ ...WIDGET, icon_emoji: null }} /></div>);
    fireEvent.click(screen.getByRole("button", { name: "Play Tidepool" }));
    expect(screen.getByText("🧩 Tidepool")).toBeInTheDocument();
    expect(parent).not.toHaveBeenCalled();
  });
});
