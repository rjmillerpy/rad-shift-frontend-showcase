import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StarterPicker from "@/app/widgets/create/StarterPicker";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockedApi = api as jest.Mocked<typeof api>;

const html = { name: "Clicker", description: "Counts", category: "tool", language: "html", icon_emoji: "C", starter_code: "<b></b>", starter_css: "" };

describe("StarterPicker", () => {
  it("offers the starters the editor can open and reports the pick", async () => {
    mockedApi.get.mockResolvedValue({ data: { templates: [html, { ...html, name: "React", language: "react" }] } });
    const onPick = jest.fn();
    await act(async () => { render(<StarterPicker onPick={onPick} />); });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByTitle("Counts"));
    expect(onPick).toHaveBeenCalledWith(html);
  });

  it("stays out of the way when the list can't be loaded", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockedApi.get.mockRejectedValue(new Error("down"));
    const { container } = await act(async () => render(<StarterPicker onPick={jest.fn()} />));
    expect(container).toBeEmptyDOMElement();
  });
});
