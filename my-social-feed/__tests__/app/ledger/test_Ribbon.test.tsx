import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducedMotion } from "motion/react";
import Ribbon from "@/app/ledger/Ribbon";

jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

function defaults() {
  return {
    search: "",
    onSearchChange: jest.fn(),
    sort: "recent" as const,
    onSortChange: jest.fn(),
    typeFilter: "all" as const,
    onTypeFilterChange: jest.fn(),
    loading: false,
    onRefresh: jest.fn(),
    onFunAction: jest.fn(),
  };
}

describe("Ribbon", () => {
  it("fires onSearchChange when typing", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.change(screen.getByTestId("ledger-search"), { target: { value: "cats" } });
    expect(p.onSearchChange).toHaveBeenCalledWith("cats");
  });

  it("fires onSortChange when selecting a sort", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.change(screen.getByTestId("ledger-sort"), { target: { value: "likes" } });
    expect(p.onSortChange).toHaveBeenCalledWith("likes");
  });

  it("fires onTypeFilterChange when selecting a type", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.change(screen.getByTestId("ledger-type"), { target: { value: "image" } });
    expect(p.onTypeFilterChange).toHaveBeenCalledWith("image");
  });

  it("calls onRefresh when the refresh button is clicked", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.click(screen.getByTestId("ledger-refresh"));
    expect(p.onRefresh).toHaveBeenCalled();
  });

  it("disables refresh while loading and shows 'Refreshing…'", () => {
    const p = { ...defaults(), loading: true };
    render(<Ribbon {...p} />);
    const btn = screen.getByTestId("ledger-refresh") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toMatch(/Refreshing/);
  });

  it("renders decorative menu tabs (File, Home, Insert, …)", () => {
    render(<Ribbon {...defaults()} />);
    expect(screen.getByTestId("ledger-tab-file")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-tab-home")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-tab-insert")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-tab-formulas")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-tab-help")).toBeInTheDocument();
  });

  it("clicking a menu tab switches the toolbar to that tab's groups", () => {
    render(<Ribbon {...defaults()} />);
    // Home is active on mount — Font group is one of its groups
    expect(screen.getByTestId("ledger-toolbar-home")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-group-font")).toBeInTheDocument();
    // Switch to Formulas
    fireEvent.click(screen.getByTestId("ledger-tab-formulas"));
    expect(screen.getByTestId("ledger-toolbar-formulas")).toBeInTheDocument();
    // Home's Font group is gone; Formulas' AutoSum button is there
    expect(screen.queryByTestId("ledger-group-font")).not.toBeInTheDocument();
    expect(screen.getByTestId("ledger-fun-autosum")).toBeInTheDocument();
  });

  it("keeps the selected button and keyboard focus in sync", async () => {
    const user = userEvent.setup();
    render(<Ribbon {...defaults()} />);
    await user.click(screen.getByText("Ribbon tools"));
    const home = screen.getByTestId("ledger-tab-home");
    const insert = screen.getByTestId("ledger-tab-insert");
    expect(home).toHaveAttribute("aria-pressed", "true");
    expect(insert).toHaveAttribute("aria-pressed", "false");

    insert.focus();
    await user.keyboard("{Enter}");
    expect(insert).toHaveFocus();
    expect(insert).toHaveAttribute("aria-pressed", "true");
    expect(home).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("ledger-toolbar-insert")).toBeInTheDocument();

    home.focus();
    await user.keyboard(" ");
    expect(home).toHaveFocus();
    expect(home).toHaveAttribute("aria-pressed", "true");
    expect(insert).toHaveAttribute("aria-pressed", "false");
  });

  it("switches immediately without motion styles when motion is reduced", () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    render(<Ribbon {...defaults()} />);
    fireEvent.click(screen.getByText("Ribbon tools"));
    const previous = screen.getByTestId("ledger-toolbar-home");
    const formulas = screen.getByTestId("ledger-tab-formulas");
    fireEvent.click(formulas);
    expect(previous).not.toBeInTheDocument();
    expect(formulas).toHaveAttribute("aria-pressed", "true");
    expect(formulas.querySelector('[aria-hidden="true"]')).toBeNull();
    const toolbar = screen.getByTestId("ledger-toolbar-formulas");
    expect(toolbar.style.transform).toBe("");
    expect(toolbar.style.opacity).toBe("");
  });

  it("clicking a fake tab button (not Home) fires a toast", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.click(screen.getByTestId("ledger-tab-help"));
    fireEvent.click(screen.getByTestId("ledger-fun-about"));
    expect(p.onFunAction).toHaveBeenCalledWith("Sheets v1.0.0 — Now with fewer crashes");
  });

  it("renders fake toolbar buttons in labelled groups", () => {
    render(<Ribbon {...defaults()} />);
    expect(screen.getByTestId("ledger-group-clipboard")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-group-font")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-group-alignment")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-group-number")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-group-insert")).toBeInTheDocument();
    // A representative button per group
    expect(screen.getByTestId("ledger-fun-save")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-fun-bold")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-fun-merge")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-fun-chart")).toBeInTheDocument();
  });

  it("Save and Save As explain that changes are not saved", () => {
    const p = defaults();
    render(<Ribbon {...p} />);
    fireEvent.click(screen.getByText("Ribbon tools"));

    fireEvent.click(screen.getByTestId("ledger-fun-save"));
    expect(p.onFunAction).toHaveBeenNthCalledWith(1, "Changes aren't saved");

    fireEvent.click(screen.getByTestId("ledger-tab-file"));
    fireEvent.click(screen.getByTestId("ledger-fun-save"));
    expect(p.onFunAction).toHaveBeenNthCalledWith(2, "Changes aren't saved");

    fireEvent.click(screen.getByTestId("ledger-fun-saveas"));
    expect(p.onFunAction).toHaveBeenNthCalledWith(3, "Changes aren't saved");

    expect(p.onFunAction).toHaveBeenCalledTimes(3);
  });
});
