import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import OverviewBubble from "../../../src/app/bubbles/OverviewBubble";
import type { Bubble } from "../../../src/app/bubbles/types";

describe("OverviewBubble label fitting", () => {
  const stylesheet = document.createElement("style");

  beforeAll(() => {
    stylesheet.textContent = readFileSync(
      join(__dirname, "../../../src/app/bubbles/floating-posts.css"),
      "utf8",
    );
    document.head.appendChild(stylesheet);
  });

  afterAll(() => {
    stylesheet.remove();
  });

  it.each(["photography", "technology", "local news"])(
    "keeps %s at 11px and allows two centred lines when needed",
    (topic) => {
      render(
        <div className="rs-bubbles">
          <OverviewBubble
            bubble={{ label: topic, color: "#22564c" } as Bubble}
            dimIfZoomed={false}
            onClick={() => {}}
          />
        </div>,
      );

      const button = screen.getByRole("button", { name: topic });
      const label = screen.getByText(topic);
      let diameter = 68;

      // jsdom has no layout engine. Model the unwrapped text width.
      Object.defineProperty(button, "clientWidth", {
        configurable: true,
        get: () => diameter,
      });
      Object.defineProperty(label, "scrollWidth", {
        configurable: true,
        get: () => Math.ceil(parseFloat(label.style.fontSize) * 6.5),
      });

      fireEvent.resize(window);

      expect(label.style.fontSize).toBe("11px");
      expect(label.dataset.wrap).toBe("true");

      const wrapped = getComputedStyle(label);
      expect(wrapped.whiteSpace).toBe("normal");
      expect(wrapped.textAlign).toBe("center");
      expect(wrapped.overflowWrap).toBe("anywhere");
      expect(wrapped.wordBreak).toBe("normal");
      expect(wrapped.maxHeight).toBe("2.3em");
      expect(wrapped.lineHeight).toBe("1.15");
      expect(wrapped.overflow).toBe("hidden");

      // A wider bubble should restore the original single-line desktop fit.
      diameter = 148;
      fireEvent.resize(window);

      expect(label.style.fontSize).toBe("16px");
      expect(label.dataset.wrap).toBeUndefined();
      expect(getComputedStyle(label).whiteSpace).toBe("nowrap");
    },
  );
});
