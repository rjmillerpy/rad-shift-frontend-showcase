import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "@/lib/api";
import BoardList from "@/components/learning/BoardList";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = jest.mocked(api.post);
const root = "/learning/groups/17/boards";
const board = {
  id: 5, question: "Later Library Hours?", created_by: "Jo",
  created_at: 1700000000, updated_at: 1700000000, pins: [], strings: [],
};
const boards = [{ id: 5, question: board.question, pins: 0, updated_at: 1700000000 }];

beforeEach(() => jest.resetAllMocks());

describe("BoardList", () => {
  it("opens a board and refreshes the list on return", async () => {
    get.mockResolvedValueOnce({ data: { boards } })
      .mockResolvedValueOnce({ data: board })
      .mockResolvedValueOnce({ data: { boards } });
    render(<BoardList chatId={17} />);
    fireEvent.click(await screen.findByRole("button", { name: /Later Library Hours/ }));
    expect(await screen.findByRole("heading", { name: board.question })).toHaveClass("keep-case");
    expect(get).toHaveBeenNthCalledWith(1, root);
    expect(get).toHaveBeenNthCalledWith(2, `${root}/5`);
    fireEvent.click(screen.getByRole("button", { name: /all boards/ }));
    expect(await screen.findByRole("button", { name: /Later Library Hours/ })).toBeInTheDocument();
    expect(get).toHaveBeenNthCalledWith(3, root);
  });

  it("creates a board directly from the empty state", async () => {
    get.mockResolvedValueOnce({ data: { boards: [] } });
    post.mockResolvedValueOnce({ data: board });
    render(<BoardList chatId={17} />);
    expect(await screen.findByText(/no boards yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "new board" }));
    const question = screen.getByRole("textbox", { name: "what’s the question?" });
    expect(question).toHaveAttribute("maxlength", "120");
    fireEvent.change(question, { target: { value: board.question } });
    fireEvent.click(screen.getByRole("button", { name: "make board" }));
    expect(await screen.findByRole("heading", { name: board.question })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(root, { question: board.question });
    expect(screen.getByText("nothing pinned yet.")).toBeInTheDocument();
  });

  it("recovers from a failed list request", async () => {
    get.mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: { boards } });
    render(<BoardList chatId={17} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load");
    fireEvent.click(screen.getByRole("button", { name: "reload" }));
    expect(await screen.findByRole("button", { name: /Later Library Hours/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
