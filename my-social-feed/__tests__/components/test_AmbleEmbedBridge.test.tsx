import React from "react";
import { fireEvent, render } from "@testing-library/react";
import AmbleEmbedBridge from "@/components/AmbleEmbedBridge";
import { CLOSE_MODE_MESSAGE } from "@/lib/ambleEmbed";
import { frameInsideAmble } from "../hooks/_insideAmble";

afterEach(() => jest.restoreAllMocks());

describe("AmbleEmbedBridge", () => {
  it("asks Amble to close the page on Escape, but not while typing", () => {
    const parent = frameInsideAmble();
    const { container } = render(<><AmbleEmbedBridge /><input aria-label="box" /></>);
    expect(container.querySelector("input")).not.toBeNull();

    fireEvent.keyDown(container.querySelector("input")!, { key: "Escape" });
    expect(parent.postMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(parent.postMessage).toHaveBeenCalledWith({ type: CLOSE_MODE_MESSAGE }, window.location.origin);
  });

  it("does nothing on a page that isn't in Amble", () => {
    const postMessage = jest.spyOn(window, "postMessage");
    render(<AmbleEmbedBridge />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(postMessage).not.toHaveBeenCalled();
  });
});
