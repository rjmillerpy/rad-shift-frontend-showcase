/** @jest-environment jsdom */

import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, within } from "@testing-library/react";
import PostActions from "../PostActions";
import { moreMenu, openMore } from "../../../test-utils/postToolbar";

jest.mock("@/lib/postCapture", () => ({
  sanitizeFilename: jest.fn(),
  extensionFromUrl: jest.fn(),
  downloadMedia: jest.fn(),
  capturePostScreenshot: jest.fn(),
}));

jest.mock("../SlopModal", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../ReportModal", () => ({
  __esModule: true,
  default: () => null,
}));

const css = readFileSync(
  join(process.cwd(), "src/styles/softtouch/surfaces.css"),
  "utf8",
);

const samples = readFileSync(
  join(process.cwd(), "src/styles/softtouch/samples.css"),
  "utf8",
);

const props: React.ComponentProps<typeof PostActions> = {
  postId: 1,
  index: 0,
  posterUsername: "reader",
  counts: {
    likes: 1,
    replies: 1,
    reposts: 1,
    shares: 1,
    saves: 1,
  },
  hasMetadata: false,
  metadataExpanded: false,
  onToggleMetadata: jest.fn(),
  onToggleLike: jest.fn(),
  onRepost: jest.fn(),
  onShare: jest.fn(),
  onToggleSave: jest.fn(() => false),
  onToggleLaugh: jest.fn(),
  onToggleReplies: jest.fn(),
  onMarkSlop: jest.fn(),
  onReport: jest.fn(),
  captureElementId: "post-1",
};

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;

    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });

  return (
    0.2126 * channels[0] +
    0.7152 * channels[1] +
    0.0722 * channels[2]
  );
}

function contrast(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("PostActions reaction counts", () => {
  it.each(["compact", "standard", "expanded", "full"] as const)(
    "keeps the %s count immediately after the cap inside its touch target",
    (variant) => {
      render(
        <div className="finish" data-sample="felt">
          <article data-post-surface="paper">
            <PostActions {...props} variant={variant} />
          </article>
        </div>,
      );

      openMore();
      const like = moreMenu().getByRole("button", { name: "Like" });
      const count = within(like).getByText("1");

      expect(like.classList.contains("rs-action")).toBe(true);
      expect(count.classList.contains("rs-action-count")).toBe(true);
      // In the "more" menu each key reads cap, caption, count.
      expect(count.previousElementSibling?.classList.contains("rs-action-caption"))
        .toBe(true);
      expect(count.previousElementSibling?.previousElementSibling?.classList.contains("icon-cap"))
        .toBe(true);

      // Like now lives in the toolbar's "more" menu, whatever the variant.
      expect(like.closest(".rs-actions")?.getAttribute("data-variant"))
        .toBe("menu");

      expect(css).toContain(`[data-variant="${variant}"]`);
    },
  );

  it("reserves the felt underside and clearance without enlarging shallow keys", () => {
    const felt = samples.match(
      /\.finish\[data-sample="felt"\]\s*\{([^}]*)\}/,
    )?.[1];

    const lift = felt?.match(
      /--lift:\s*0\s+([\d.]+)px\s+([\d.]+)px/,
    );

    expect(lift).toBeTruthy();

    const underside = Number(lift?.[1]) + Number(lift?.[2]);

    const depth = css.match(
      // The app marks the material on <html data-material>; the samples page uses .finish.
      /:is\(\.finish\[data-sample="felt"\],:root\[data-material="felt"\]\)\s*\{\s*--rs-cap-depth:([\d.]+)px/,
    );

    expect(Number(depth?.[1])).toBeGreaterThanOrEqual(underside);

    expect(css).toMatch(
      /:is\(\.finish\[data-sample="paper"\],:root\[data-material="paper"\]\)\s*\{\s*--rs-cap-depth:1px/,
    );

    expect(css).toContain(
      "row-gap:max(3px,calc(var(--rs-cap-depth,1px) + 2px))",
    );

    const rule = css.match(
      /:has\(>\.icon-cap \+ \.rs-action-count\)\s*\{([^}]*)\}/,
    )?.[1];

    expect(rule).toContain("min-width:44px");
    expect(rule).toContain("min-height:44px");
  });

  it("defines count clearance for every material with a lift", () => {
    const materials = Array.from(
      samples.matchAll(
        /^\.finish\[data-sample="([^"]+)"\]\s*\{([^}]*)\}/gm,
      ),
    )
      .filter((match) => match[2].includes("--lift:"))
      .map((match) => match[1]);

    const depthRules = css
      .split("}")
      .filter((rule) => rule.includes("--rs-cap-depth:"))
      .join("\n");

    expect(materials.length).toBeGreaterThan(0);

    for (const material of materials) {
      expect(depthRules).toContain(`[data-sample="${material}"]`);
    }
  });

  it.each([
    ["paper", "#fffdf8"],
    ["paper", "#f3eee2"],
    ["dark", "#202725"],
  ])(
    "keeps %s count ink above 4.5:1 on the representative %s background",
    (surface, background) => {
      const block = css.match(
        // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp - only the constants above
        new RegExp(`\\[data-post-surface="${surface}"\\]\\s*\\{([^}]*)\\}`),
      )?.[1];

      const ink = block?.match(/--surface-ink:\s*(#[\da-f]{6})/i)?.[1];

      expect(ink).toBeDefined();
      expect(contrast(ink!, background)).toBeGreaterThanOrEqual(4.5);
      expect(css).toContain("-webkit-text-fill-color:var(--surface-ink)!important");
      expect(css).toContain("background:transparent!important");
    },
  );

  it("does not add count spacing when counts are hidden", () => {
    render(<PostActions {...props} variant="standard" hideCounts />);

    openMore();
      const like = moreMenu().getByRole("button", { name: "Like" });

    expect(like.querySelector(".rs-action-count")).toBeNull();
    expect(like.querySelector(".icon-cap")).toBeTruthy();
  });
});
