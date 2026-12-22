import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "@/lib/api";
import ReadTogether, { navigation } from "@/components/learning/ReadTogether";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = jest.mocked(api.post);
const LABEL = "read with a few people";

function setup(signedIn = true) {
  const go = jest.spyOn(navigation, "go").mockImplementation(() => {});
  render(<ReadTogether postId={42} signedIn={signedIn} />);
  const button = screen.getByRole("button", { name: LABEL });
  fireEvent.click(button);
  return { button, go };
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ReadTogether", () => {
  it("opens an existing club without creating another", async () => {
    get.mockResolvedValueOnce({ data: { clubs: [{ chat_id: 17 }] } });
    const { go } = setup();
    await waitFor(() => expect(go).toHaveBeenCalledWith("/groups/17"));
    expect(get).toHaveBeenCalledWith("/learning/clubs", {
      params: { post_id: 42 },
    });
    expect(post).not.toHaveBeenCalled();
  });

  it("creates a club when the viewer has none for this post", async () => {
    get.mockResolvedValueOnce({ data: { clubs: [] } });
    post.mockResolvedValueOnce({ data: { chat_id: 23 } });
    const { go } = setup();
    await waitFor(() => expect(go).toHaveBeenCalledWith("/groups/23"));
    expect(post).toHaveBeenCalledWith("/learning/clubs", { post_id: 42 });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("sends a signed-out viewer to login before making requests", () => {
    const { go } = setup(false);
    expect(go).toHaveBeenCalledWith("/login");
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("prevents a second click while opening", () => {
    get.mockReturnValueOnce(new Promise(() => {}));
    const { button } = setup();
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it.each(["lookup", "creation"])("allows retry after a failed %s", async (step) => {
    if (step === "lookup") get.mockRejectedValueOnce(new Error("offline"));
    else {
      get.mockResolvedValueOnce({ data: { clubs: [] } });
      post.mockRejectedValueOnce(new Error("offline"));
    }
    const { button, go } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't start that. try again?");
    expect(button).toBeEnabled();
    expect(go).not.toHaveBeenCalled();
    get.mockResolvedValueOnce({ data: { clubs: [{ chat_id: 21 }] } });
    fireEvent.click(button);
    await waitFor(() => expect(go).toHaveBeenCalledWith("/groups/21"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
