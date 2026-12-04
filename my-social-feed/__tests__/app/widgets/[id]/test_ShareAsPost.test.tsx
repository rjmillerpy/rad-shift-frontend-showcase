import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import api from "@/lib/api";
jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import ShareAsPost from "@/app/widgets/[id]/ShareAsPost";

const mockedApi = api as jest.Mocked<typeof api>;
const renderIt = (signedIn = true) =>
  render(<ShareAsPost widgetId={9} title="Tidepool" signedIn={signedIn} accent="#a00" border="#ccc" />);

beforeEach(() => jest.clearAllMocks());

describe("ShareAsPost", () => {
  it("asks a signed-out reader to log in", () => {
    renderIt(false);
    expect(screen.getByRole("link", { name: "Log in to share as a post" })).toHaveAttribute("href", "/login");
  });

  it("posts the reader's words with the widget attached", async () => {
    mockedApi.post.mockResolvedValue({ data: { message: "Post created" } });
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Share as post" }));
    const box = screen.getByLabelText("Say something about it");
    expect(box).toHaveValue("Playing Tidepool");
    fireEvent.change(box, { target: { value: "  Beat my score  " } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post" })); });
    const [url, form] = mockedApi.post.mock.calls[0] as [string, FormData];
    expect(url).toBe("/posts/add");
    expect([form.get("text"), form.get("widget_id")]).toEqual(["Beat my score", "9"]);
    expect(screen.getByRole("status")).toHaveTextContent("Posted.");
  });

  it("says why when the post is refused, and can be cancelled", async () => {
    mockedApi.post.mockRejectedValue({ response: { data: { detail: "That widget can't be shared: it isn't in the store." } } });
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Share as post" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("isn't in the store");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Share as post" })).toBeInTheDocument();
  });

  it("won't post nothing, and has a fallback message", async () => {
    mockedApi.post.mockRejectedValue(new Error("offline"));
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Share as post" }));
    fireEvent.change(screen.getByLabelText("Say something about it"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "Post" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Say something about it"), { target: { value: "hi" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't share it. Try again.");
  });
});
