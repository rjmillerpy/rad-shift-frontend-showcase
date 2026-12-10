/** The theme form: colour pickers, a font list and the server's contrast rules. */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ThemeEditor from "@/app/profile/customize/ThemeEditor";
import { DEFAULT_THEME } from "@/lib/profileTheme";

test("a picked colour updates the theme, lowercased", () => {
  const onChange = jest.fn();
  render(<ThemeEditor theme={DEFAULT_THEME} onChange={onChange} />);
  fireEvent.change(screen.getByLabelText("Accent colour"), { target: { value: "#AA0000" } });
  expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_THEME, accent: "#aa0000" });
});

test("a font from the list", () => {
  const onChange = jest.fn();
  render(<ThemeEditor theme={DEFAULT_THEME} onChange={onChange} />);
  fireEvent.change(screen.getByLabelText("Font"), { target: { value: "typewriter" } });
  expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_THEME, font: "typewriter" });
});

test("shows the contrast and no warning for a readable theme", () => {
  render(<ThemeEditor theme={DEFAULT_THEME} onChange={jest.fn()} />);
  expect(screen.getByText(/Text on card: \d+\.\d:1/)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("explains what would make the theme unreadable", () => {
  render(<ThemeEditor theme={{ ...DEFAULT_THEME, text: "#eeeeee" }} onChange={jest.fn()} />);
  expect(screen.getByRole("alert")).toHaveTextContent("The text colour needs more contrast");
});
