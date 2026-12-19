import React from "react";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PostActions from "@/components/PostActions";

jest.mock("html2canvas-pro", () => {
  const canvas = {
    toDataURL: jest.fn().mockReturnValue("data:image/png;base64,mockdata"),
  };
  return jest.fn().mockResolvedValue(canvas);
});

const mockCanvasCtx = {
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  closePath: jest.fn(),
  clip: jest.fn(),
  drawImage: jest.fn(),
};

HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue(mockCanvasCtx);
HTMLCanvasElement.prototype.toDataURL = jest.fn().mockReturnValue("data:image/png;base64,canvasdata");

HTMLImageElement.prototype.getBoundingClientRect = jest.fn().mockReturnValue({
  width: 60, height: 60, top: 0, left: 0, bottom: 60, right: 60,
  x: 0, y: 0, toJSON: () => ({}),
});

const defaultProps = {
  postId: 1,
  index: 0,
  posterUsername: "testuser",
  likedByMe: false,
  repostedByMe: false,
  savedByMe: false,
  counts: {
    likes: 10, reposts: 5, shares: 3, saves: 2,
    laughs: 4, replies: 7, quotes: 1, slop: 0,
  },
  hasMetadata: true,
  metadataExpanded: false,
  onToggleMetadata: jest.fn(),
  onToggleLike: jest.fn(),
  onRepost: jest.fn(),
  onShare: jest.fn(),
  onToggleSave: jest.fn().mockResolvedValue(true),
  onToggleLaugh: jest.fn(),
  captureElementId: "post-1",
  onMarkSlop: jest.fn(),
  onReport: jest.fn(),
  onQuote: jest.fn(),
  onToggleReplies: jest.fn(),
};

type Props = React.ComponentProps<typeof PostActions>;

function show(props: Partial<Props> = {}) {
  return render(<PostActions {...defaultProps} {...props} />);
}

const saveTitle = "Save (and download media/screenshot)";

function click(title: string) {
  fireEvent.click(screen.getByTitle(title));
}

function action(label: string) {
  return screen.getByRole("button", { name: label });
}

function captureTarget() {
  const target = document.createElement("div");
  target.id = "post-1";
  document.body.appendChild(target);
  return target;
}

function interceptDownloads() {
  const original = document.createElement.bind(document);
  const anchors: HTMLAnchorElement[] = [];
  const clickSpy = jest.fn();
  const removeSpy = jest.fn();

  jest.spyOn(document, "createElement").mockImplementation((tag: string) => {
    if (tag === "a") {
      const anchor = original("a");
      anchor.click = clickSpy;
      anchor.remove = removeSpy;
      anchors.push(anchor);
      return anchor;
    }
    return original(tag);
  });

  return { anchors, clickSpy, removeSpy };
}

async function settle(milliseconds = 50) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, milliseconds));
  });
}

describe("PostActions", () => {
  beforeEach(() => { jest.clearAllMocks(); });

  afterEach(() => {
    jest.restoreAllMocks();
    document.getElementById("post-1")?.remove();
  });

  it("renders all actions with original titles", () => {
    show();
    for (const title of [
      "Toggle metadata", "Repost", "Like", "Laugh", "Share", saveTitle,
      "Mark as Slop", "Report", "Quote", "Show replies",
    ]) {
      expect(screen.getByTitle(title)).toBeInTheDocument();
    }
  });

  it("groups every action without another disclosure", () => {
    show();
    const groups = {
      Respond: ["Like", "Laugh", "Replies"],
      Share: ["Repost", "Quote", "Share"],
      Keep: ["Save", "Tag"],
      Moderate: ["Slop", "Report"],
    };

    for (const [label, names] of Object.entries(groups)) {
      const group = within(screen.getByRole("group", { name: label }));
      for (const name of names) {
        expect(group.getByRole("button", { name })).toBeVisible();
      }
    }

    expect(screen.getByRole("link", { name: "Send to a group chat" }))
      .toHaveAttribute("href", "/groups?share=1");
    expect(screen.getByTitle("Share")).toHaveAttribute("id", "share-btn-1");
  });

  it.each([
    ["hideLike", "Like"],
    ["hideRepost", "Repost"],
    ["hideShare", "Share"],
    ["hideSave", saveTitle],
    ["hideSlop", "Mark as Slop"],
    ["hideQuote", "Quote"],
    ["hideLaugh", "Laugh"],
    ["hideReport", "Report"],
  ] as const)("honours %s", (prop, title) => {
    show({ [prop]: true });
    expect(screen.queryByTitle(title)).not.toBeInTheDocument();
  });

  it("hides the group-chat link with Share", () => {
    show({ hideShare: true });
    expect(screen.queryByRole("link", { name: "Send to a group chat" })).not.toBeInTheDocument();
  });

  it("hides the metadata key without metadata", () => {
    show({ hasMetadata: false });
    expect(screen.queryByTitle("Toggle metadata")).not.toBeInTheDocument();
  });

  it("hides Quote without its handler", () => {
    show({ onQuote: undefined });
    expect(screen.queryByTitle("Quote")).not.toBeInTheDocument();
  });

  it("hides Replies without its handler", () => {
    show({ onToggleReplies: undefined });
    expect(screen.queryByTitle("Show replies")).not.toBeInTheDocument();
  });

  it("omits empty action groups", () => {
    show({ hideSlop: true, hideReport: true });
    expect(screen.queryByRole("group", { name: "Moderate" })).not.toBeInTheDocument();
  });

  it("displays every action count", () => {
    show();
    for (const count of ["10", "4", "5", "3", "2", "7", "1"]) {
      expect(screen.getByText(count)).toBeInTheDocument();
    }
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(1);
  });

  it("hides all counts when requested", () => {
    show({ hideCounts: true });
    for (const count of ["10", "5", "3"]) {
      expect(screen.queryByText(count)).not.toBeInTheDocument();
    }
  });

  it("displays zero counts correctly", () => {
    show({
      counts: { likes: 0, reposts: 0, shares: 0, saves: 0, replies: 0, quotes: 0, slop: 0 },
    });
    expect(screen.getAllByText("0").length).toBeGreaterThanOrEqual(7);
  });

  it.each([
    ["Like", "onToggleLike"],
    ["Laugh", "onToggleLaugh"],
    ["Repost", "onRepost"],
    ["Share", "onShare"],
    ["Quote", "onQuote"],
    ["Show replies", "onToggleReplies"],
  ] as const)("calls the handler for %s", (title, handler) => {
    show();
    click(title);
    expect(defaultProps[handler]).toHaveBeenCalledWith(1);
  });

  it("passes the index to the metadata handler", () => {
    show();
    click("Toggle metadata");
    expect(defaultProps.onToggleMetadata).toHaveBeenCalledWith(0);
  });

  it("calls Save", async () => {
    show();
    click(saveTitle);
    await waitFor(() => expect(defaultProps.onToggleSave).toHaveBeenCalledWith(1));
  });

  it("only toggles Save when already saved", async () => {
    const onToggleSave = jest.fn().mockResolvedValue(false);
    show({ savedByMe: true, onToggleSave });
    const { clickSpy } = interceptDownloads();
    await act(async () => { click(saveTitle); });
    expect(onToggleSave).toHaveBeenCalledWith(1);
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it.each([
    ["compact", 28],
    ["full", 40],
  ] as const)("sizes %s action caps", (variant, size) => {
    show(variant === "compact" ? { variant } : { iconSize: size });
    const key = action("Like");
    expect(key.closest<HTMLElement>(".rs-actions")?.style.getPropertyValue("--rs-icon-size"))
      .toBe(`${size}px`);
    expect(key.querySelector(".icon-cap svg")).toBeInTheDocument();
  });

  it.each(["Like", "Repost", "Save", "Tag", "Report"])(
    "keeps %s available for CSS hover feedback without changing selection",
    async (name) => {
      const user = userEvent.setup();
      show();
      const key = action(name);
      const selection = key.getAttribute("aria-pressed");
      expect(key).toHaveClass("rs-action");
      await user.hover(key);
      expect(key.querySelector(".icon-cap svg")).toBeInTheDocument();
      await user.unhover(key);
      expect(key.getAttribute("aria-pressed")).toBe(selection);
    },
  );

  it.each(["Slop", "Report"])("keeps %s momentary when held and released", (name) => {
    show();
    const key = action(name);
    fireEvent.mouseEnter(key);
    fireEvent.mouseDown(key);
    expect(key.querySelector(".icon-cap")).not.toHaveClass("is-down");
    fireEvent.mouseUp(key);
    expect(key).not.toHaveAttribute("aria-pressed");
    fireEvent.mouseLeave(key);
    expect(key).not.toHaveClass("is-down");
  });

  it.each([
    ["Like", "likedByMe"],
    ["Repost", "repostedByMe"],
    ["Save", "savedByMe"],
    ["Tag", "metadataExpanded"],
    ["Laugh", "laughedByMe"],
  ] as const)("depresses the selected %s key while retaining cap relief", (label, property) => {
    show({ [property]: true });
    const key = action(label);
    expect(key).toHaveAttribute("aria-pressed", "true");
    expect(key).toHaveClass("is-down");
    expect(key.querySelector(".icon-cap")).toHaveClass("pluscap");
    expect(key.querySelector(".icon-cap")).not.toHaveClass("is-down");
  });

  describe("Slop modal", () => {
    it("opens the reason form", () => {
      show();
      click("Mark as Slop");
      expect(screen.getByText("Mark as Slop", { selector: "h4" })).toBeInTheDocument();
      expect(screen.getByRole("combobox")).toBeInTheDocument();
      expect(screen.getByText("Submit")).toBeInTheDocument();
    });

    it("submits a selected reason", async () => {
      show();
      click("Mark as Slop");
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "Engagement Bait" } });
      fireEvent.click(screen.getByText("Submit"));
      await waitFor(() => expect(defaultProps.onMarkSlop).toHaveBeenCalledWith(1, "Engagement Bait"));
    });

    it("submits Other with custom text", async () => {
      show();
      click("Mark as Slop");
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "Other" } });
      const input = screen.getByPlaceholderText("Describe...");
      expect(input).toBeInTheDocument();
      await userEvent.type(input, "Custom reason");
      fireEvent.click(screen.getByText("Submit"));
      await waitFor(() => expect(defaultProps.onMarkSlop).toHaveBeenCalledWith(1, "Other: Custom reason"));
    });

    it("closes on the backdrop", () => {
      show();
      click("Mark as Slop");
      const heading = screen.getByText("Mark as Slop", { selector: "h4" });
      expect(heading).toBeInTheDocument();
      fireEvent.pointerDown(heading.closest('div[style*="position: fixed"]')!);
      expect(screen.queryByText("Submit")).not.toBeInTheDocument();
    });

    it("stays open on an inner click", () => {
      show();
      click("Mark as Slop");
      fireEvent.click(screen.getByText("Mark as Slop", { selector: "h4" }));
      expect(screen.getByText("Submit")).toBeInTheDocument();
    });
  });

  describe("Save and capture", () => {
    it.each([
      ["video", "http://example.com/video.mp4", "post_1_testuser.mp4"],
      ["audio", "http://example.com/song.mp3", "post_1_testuser.mp3"],
      ["video", "http://example.com/video", "post_1_testuser.mp4"],
    ])("downloads %s from %s with the correct filename", async (kind, url, filename) => {
      const target = captureTarget();
      const avatar = document.createElement("img");
      avatar.setAttribute("data-avatar", "hex");
      avatar.src = "http://example.com/avatar.png";
      Object.defineProperty(avatar, "complete", { value: true });
      Object.defineProperty(avatar, "naturalWidth", { value: 100 });
      target.appendChild(avatar);

      const onToggleSave = jest.fn().mockResolvedValue(true);
      show({
        onToggleSave,
        savedByMe: false,
        ...(kind === "video" ? { videoUrl: url } : { audioUrl: url }),
      });

      const { anchors, clickSpy } = interceptDownloads();
      await act(async () => { click(saveTitle); });
      await settle();

      expect(onToggleSave).toHaveBeenCalledWith(1);
      expect(clickSpy).toHaveBeenCalled();
      const download = anchors.find((anchor) => anchor.href.includes("/api/download"));
      expect(download).toBeTruthy();
      expect(download?.download).toContain(filename);
    });

    it("does not download when Save returns false", async () => {
      const onToggleSave = jest.fn().mockResolvedValue(false);
      show({ videoUrl: "http://example.com/video.mp4", onToggleSave });
      const { clickSpy } = interceptDownloads();
      await act(async () => { click(saveTitle); });
      expect(onToggleSave).toHaveBeenCalledWith(1);
      expect(clickSpy).not.toHaveBeenCalled();
    });

    it.each([
      ["load", false],
      ["error", false],
      ["load", true],
    ] as const)("handles image %s with avatar=%s during capture", async (eventName, avatar) => {
      const target = captureTarget();
      const image = document.createElement("img");
      if (avatar) image.setAttribute("data-avatar", "hex");
      image.src = avatar ? "http://example.com/avatar.png" : "http://example.com/slow.png";
      Object.defineProperty(image, "complete", { value: false, configurable: true });
      Object.defineProperty(image, "naturalWidth", { value: 0, configurable: true });
      target.appendChild(image);

      const onToggleSave = jest.fn().mockResolvedValue(true);
      show({ onToggleSave, savedByMe: false });

      await act(async () => { click(saveTitle); });
      image.dispatchEvent(new Event(eventName));
      await settle(avatar ? 100 : 50);
      expect(onToggleSave).toHaveBeenCalledWith(1);
    });
  });

  describe("Report modal", () => {
    it("renders Report by default", () => {
      show();
      expect(screen.getByTitle("Report")).toBeInTheDocument();
    });

    it("opens the report form", () => {
      show();
      click("Report");
      expect(screen.getByText("Report Post")).toBeInTheDocument();
      expect(screen.getByText("Submit Report")).toBeInTheDocument();
    });

    it("offers serious report reasons", () => {
      show();
      click("Report");
      expect(screen.getByRole("combobox")).toBeInTheDocument();
      for (const reason of [
        "Harassment or Bullying", "Hate Speech", "Violence or Threats",
        "CSAM / Child Safety", "Illegal Activity",
      ]) {
        expect(screen.getByText(reason)).toBeInTheDocument();
      }
    });

    it("submits the selected reason", async () => {
      show();
      click("Report");
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "Hate Speech" } });
      fireEvent.click(screen.getByText("Submit Report"));
      await waitFor(() => expect(defaultProps.onReport).toHaveBeenCalledWith(1, "Hate Speech"));
    });

    it("submits additional context", async () => {
      show();
      click("Report");
      await userEvent.type(screen.getByPlaceholderText(/Provide context/), "Threatening my family");
      fireEvent.click(screen.getByText("Submit Report"));
      await waitFor(() => expect(defaultProps.onReport)
        .toHaveBeenCalledWith(1, "Harassment or Bullying: Threatening my family"));
    });

    it("requires details for Other", async () => {
      const alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
      show();
      click("Report");
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "Other" } });
      fireEvent.click(screen.getByText("Submit Report"));
      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith("Please provide details for your report.");
        expect(defaultProps.onReport).not.toHaveBeenCalled();
      });
    });

    it("closes on backdrop pointer-down", () => {
      show();
      click("Report");
      const heading = screen.getByText("Report Post");
      expect(heading).toBeInTheDocument();
      fireEvent.pointerDown(heading.closest('div[style*="position: fixed"]')!);
      expect(screen.queryByText("Submit Report")).not.toBeInTheDocument();
    });

    it("stays open on an inner click", () => {
      show();
      click("Report");
      fireEvent.click(screen.getByText("Report Post"));
      expect(screen.getByText("Submit Report")).toBeInTheDocument();
    });

    it("warns about false reports", () => {
      show();
      click("Report");
      expect(screen.getByText(/False reports may result in/)).toBeInTheDocument();
    });

    it("closes after successful submission", async () => {
      show();
      click("Report");
      await userEvent.type(screen.getByPlaceholderText(/Provide context/), "Some details");
      fireEvent.click(screen.getByText("Submit Report"));
      await waitFor(() => {
        expect(defaultProps.onReport).toHaveBeenCalled();
        expect(screen.queryByText("Submit Report")).not.toBeInTheDocument();
      });
    });
  });
});
