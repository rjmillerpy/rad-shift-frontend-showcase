import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { FEED_MODE_LIST } from "@/lib/feedModes";
import FeedChooserPage from "@/app/page";

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock("next/link", () => {
  return function Link(props: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
    return <a {...props} />;
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

describe("FeedChooserPage", () => {
  it("shows the name, explanation and choice heading", () => {
    render(<FeedChooserPage />);
    expect(screen.getByText("RadShift")).toBeInTheDocument();
    expect(screen.getByText("Choose your experience")).toBeInTheDocument();
    expect(screen.getByText(/same posts, many ways to read them/i)).toBeInTheDocument();
  });

  it.each(FEED_MODE_LIST)("offers $name with its original description", (feed) => {
    render(<FeedChooserPage />);
    const button = screen.getByTestId(`feed-${feed.key}`);
    expect(button).toHaveTextContent(feed.name);
    expect(button).toHaveTextContent(feed.description);
    expect(button.querySelector(".icon-cap svg")).toBeInTheDocument();
  });

  it("keeps the original six choices and descriptions", () => {
    render(<FeedChooserPage />);
    for (const name of ["Bubbles", "Chronicle", "Agora", "Mosaic", "Ledger", "Amble"]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    for (const description of [
      /Floating topic bubbles/, /narrated as a story/, /Classic forum-style/,
      /visual moodboard/, /disguised as a spreadsheet/, /Wander a top-down town/,
    ]) {
      expect(screen.getByText(description)).toBeInTheDocument();
    }
  });

  it("offers the remember checkbox", () => {
    render(<FeedChooserPage />);
    expect(screen.getByTestId("remember-choice")).toBeInTheDocument();
    expect(screen.getByText("Remember my choice")).toBeInTheDocument();
  });

  it("shows login and signup links to visitors", () => {
    render(<FeedChooserPage />);
    expect(screen.getByText("Log In")).toHaveAttribute("href", "/login");
    expect(screen.getByText("Sign Up")).toHaveAttribute("href", "/signup");
  });

  it("shows authenticated links", () => {
    localStorage.setItem("token", "test-token");
    render(<FeedChooserPage />);
    expect(screen.getByText("Profile")).toHaveAttribute("href", "/profile");
    expect(screen.getByText("Blog")).toHaveAttribute("href", "/blog");
    expect(screen.getByText("Search")).toHaveAttribute("href", "/search");
    expect(screen.getByText("Classic Feed")).toHaveAttribute("href", "/lame");
  });

  it.each(FEED_MODE_LIST)("opens $name directly when signed in", (feed) => {
    localStorage.setItem("token", "test-token");
    render(<FeedChooserPage />);
    fireEvent.click(screen.getByTestId(`feed-${feed.key}`));
    expect(mockPush).toHaveBeenCalledWith(feed.path);
  });

  it("redirects every signed-out choice through login", () => {
    render(<FeedChooserPage />);
    FEED_MODE_LIST.forEach((feed) => {
      fireEvent.click(screen.getByTestId(`feed-${feed.key}`));
      expect(mockPush).toHaveBeenCalledWith(`/login?redirect=${encodeURIComponent(feed.path)}`);
    });
    expect(mockPush).toHaveBeenCalledTimes(FEED_MODE_LIST.length);
    expect(mockPush).toHaveBeenCalledWith("/login?redirect=%2Fbubbles");
    expect(mockPush).toHaveBeenCalledWith("/login?redirect=%2Fchronicle");
  });

  it("saves a preferred feed when checked", () => {
    localStorage.setItem("token", "test-token");
    render(<FeedChooserPage />);
    fireEvent.click(screen.getByTestId("remember-choice"));
    fireEvent.click(screen.getByTestId("feed-agora"));
    expect(localStorage.getItem("preferred_feed")).toBe("agora");
  });

  it("does not save a preference when unchecked", () => {
    localStorage.setItem("token", "test-token");
    render(<FeedChooserPage />);
    fireEvent.click(screen.getByTestId("feed-agora"));
    expect(localStorage.getItem("preferred_feed")).toBeNull();
  });

  it("redirects a remembered signed-in reader", () => {
    localStorage.setItem("token", "test-token");
    localStorage.setItem("preferred_feed", "chronicle");
    render(<FeedChooserPage />);
    expect(mockReplace).toHaveBeenCalledWith("/chronicle");
  });

  it("does not redirect a signed-out reader with a preference", () => {
    localStorage.setItem("preferred_feed", "chronicle");
    render(<FeedChooserPage />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("ignores an invalid preference", () => {
    localStorage.setItem("token", "test-token");
    localStorage.setItem("preferred_feed", "nonexistent");
    render(<FeedChooserPage />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("uses a hoverable material key and keeps its cap raised after selection", () => {
    render(<FeedChooserPage />);
    const button = screen.getByTestId("feed-bubbles");
    fireEvent.mouseEnter(button);
    expect(button).toHaveClass("surface", "key", "rs-mode");
    fireEvent.mouseLeave(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(button).toHaveClass("is-down");
    expect(button.querySelector(".icon-cap")).not.toHaveClass("is-down");
    expect(button.querySelector(".icon-cap")).toHaveClass("pluscap");
  });
});
