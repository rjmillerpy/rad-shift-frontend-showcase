import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import LookingBackPage from "@/app/looking-back/page";
import api from "@/lib/api";

let mockToken: string | null = "reader";
jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ token: mockToken }) }));
jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn(), put: jest.fn() },
}));

const get = api.get as jest.Mock;
const put = api.put as jest.Mock;
const remove = api.delete as jest.Mock;
const settings = { recall_on: false, record_activity: true };
const empty = { came_back: [], stuck: [], settled: [], calibration: null };
const emptyMessage = "nothing here yet. come back after you revisit a post or settle a call.";
const historyData = {
  came_back: [{ post_id: 42, excerpt: "The River Under Our Feet", at: 1708286400 }],
  stuck: [
    { post_id: 43, question: "Where was the Stream?", excerpt: "Under the Market.", at: 1708286400 },
    { post_id: 44, question: null, excerpt: "Curb Gardens", at: 1708286400 },
  ],
  settled: [{
    id: 9, text: "The Trail opens.", outcome: "happened", settled_at: 1708286400,
    confidence: null, post_id: null, post_excerpt: null, note: null,
    created_at: 1708100000, due_at: 1708200000,
  }],
  calibration: null,
};

function button(name: string) {
  return screen.getByRole("button", { name });
}

function respond(data: unknown) {
  get.mockImplementation((path: string) => Promise.resolve({
    data: path === "/learning/settings" ? settings : data,
  }));
}

describe("looking back", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockToken = "reader";
    respond(historyData);
    remove.mockResolvedValue({ status: 204 });
  });

  it("does not fetch or display history when signed out", () => {
    mockToken = null;
    const { container } = render(<LookingBackPage />);
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });

  it("shows the summary and three lists without grading memory", async () => {
    render(<LookingBackPage />);
    await screen.findByText("you came back to");
    expect(get).toHaveBeenCalledWith("/learning/looking-back");
    expect(screen.getByText("last 30 days")).toBeVisible();
    expect(screen.getByText("1 post")).toBeVisible();
    expect(screen.getByText("2 saves")).toBeVisible();
    expect(screen.getByText("1 call")).toBeVisible();
    expect(screen.getByRole("link", { name: "The River Under Our Feet" }))
      .toHaveAttribute("href", "/agora/42");
    expect(screen.getByRole("link", { name: "open saved" })).toHaveAttribute("href", "/saved");
    expect(screen.getAllByRole("heading", { name: "from saved" })).toHaveLength(2);
    expect(screen.queryByText(/remembered|what stuck/i)).not.toBeInTheDocument();
    expect(screen.getByText("Where was the Stream?")).toHaveClass("keep-case");
    expect(screen.getByText("Under the Market.")).toHaveClass("keep-case");
    expect(screen.getByText("Curb Gardens")).toHaveClass("keep-case");
    expect(screen.getByText("The Trail opens.")).toHaveClass("keep-case");
    expect(screen.getByText("it happened")).toBeVisible();
    expect(screen.getByRole("link", { name: "see your calls" })).toHaveAttribute("href", "/calls");
    expect(screen.getByText("this stays off your profile.")).toBeVisible();
  });

  it("shows settled calls without an empty saved list", async () => {
    respond({ ...empty, settled: historyData.settled });
    render(<LookingBackPage />);
    expect(await screen.findByText("calls you settled")).toBeVisible();
    expect(screen.queryByText("you came back to")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "open saved" })).not.toBeInTheDocument();
  });

  it("shows saved items without an empty settled list", async () => {
    respond({ ...empty, stuck: historyData.stuck });
    render(<LookingBackPage />);
    expect(await screen.findByText("Curb Gardens")).toBeVisible();
    expect(screen.queryByText("calls you settled")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "see your calls" })).not.toBeInTheDocument();
  });

  it("uses a single empty message and keeps history controls available", async () => {
    respond(empty);
    render(<LookingBackPage />);
    expect(await screen.findByText(emptyMessage)).toBeVisible();
    expect(screen.queryByText("you came back to")).not.toBeInTheDocument();
    expect(button("manage history")).toBeVisible();
  });

  it("preserves recall_on when changing the recording preference", async () => {
    const next = { recall_on: false, record_activity: false };
    put.mockResolvedValueOnce({ data: next });
    render(<LookingBackPage />);
    await screen.findByText("you came back to");
    fireEvent.click(button("manage history"));
    const control = await screen.findByRole("switch", { name: "keep a record here" });
    expect(get).toHaveBeenCalledWith("/learning/settings");
    expect(control).toHaveAttribute("aria-checked", "true");
    fireEvent.click(control);
    await waitFor(() => expect(control).toHaveAttribute("aria-checked", "false"));
    expect(put).toHaveBeenCalledWith("/learning/settings", next);
  });

  it("cancels deletion, then confirms and refetches history", async () => {
    render(<LookingBackPage />);
    await screen.findByText("you came back to");
    fireEvent.click(button("manage history"));
    await screen.findByRole("switch");
    fireEvent.click(button("delete history"));
    expect(screen.getByText(/deletes settled calls/)).toBeVisible();
    fireEvent.click(button("no"));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(button("delete history"));
    respond(empty);
    fireEvent.click(button("yes"));
    expect(await screen.findByText(emptyMessage)).toBeVisible();
    expect(remove).toHaveBeenCalledWith("/learning/history");
    expect(get.mock.calls.filter(([path]) => path === "/learning/looking-back")).toHaveLength(2);
  });

  it("keeps the existing switch value if the update fails", async () => {
    put.mockRejectedValueOnce(new Error("offline"));
    render(<LookingBackPage />);
    fireEvent.click(button("manage history"));
    const control = await screen.findByRole("switch");
    fireEvent.click(control);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t save that. try again?");
    expect(control).toHaveAttribute("aria-checked", "true");
  });
});
