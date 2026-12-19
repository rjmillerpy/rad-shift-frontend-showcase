/**
 * @jest-environment jsdom
 */
import React from "react";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { render, screen } from "@testing-library/react";
import { useBrowserValue } from "@/hooks/useBrowserValue";

function Today({ read }: { read: () => string }) {
  const value = useBrowserValue(read);
  return <p>{value ?? "waiting"}</p>;
}

describe("useBrowserValue", () => {
  it("leaves the value out of the server's HTML", () => {
    expect(renderToString(<Today read={() => "Saturday"} />)).toContain("waiting");
  });

  it("hydrates without a mismatch when the browser's value differs from the server's", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Today read={() => "server day"} />);
    document.body.appendChild(container);
    const recoverable = jest.fn();
    await act(async () => {
      hydrateRoot(container, <Today read={() => "browser day"} />, { onRecoverableError: recoverable });
    });
    expect(recoverable).not.toHaveBeenCalled();
    expect(container.textContent).toBe("browser day");
  });

  it("has the value from the first render outside hydration", () => {
    render(<Today read={() => "Saturday"} />);
    expect(screen.getByText("Saturday")).toBeInTheDocument();
  });
});
