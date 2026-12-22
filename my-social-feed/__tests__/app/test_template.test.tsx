import React from "react";
import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import Template from "@/app/template";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

jest.mock("motion/react", () => ({
  useReducedMotion: jest.fn(),
  motion: {
    div: jest.fn(({ children }: { children: React.ReactNode }) => (
      <div data-testid="page-motion">{children}</div>
    )),
  },
}));

const mockPathname = usePathname as jest.Mock;
const mockReducedMotion = useReducedMotion as jest.Mock;
const mockMotionDiv = motion.div as unknown as jest.Mock;

function lastMotionProps() {
  const calls = mockMotionDiv.mock.calls;
  return calls[calls.length - 1][0];
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPathname.mockReturnValue("/");
  mockReducedMotion.mockReturnValue(false);
});

describe("page template", () => {
  it("renders immediately on first load and fades on navigation", () => {
    const first = render(
      <Template>
        <main>Home</main>
      </Template>,
    );

    expect(screen.getByText("Home")).toBeTruthy();
    expect(lastMotionProps().initial).toBe(false);
    expect(lastMotionProps().animate).toBeUndefined();

    // Simulate the App Router replacing the template instance.
    first.unmount();
    mockPathname.mockReturnValue("/following");

    const next = render(
      <Template>
        <main>Following</main>
      </Template>,
    );

    expect(screen.getByText("Following")).toBeTruthy();
    expect(lastMotionProps()).toMatchObject({
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      transition: { duration: 0.14, ease: "easeOut" },
    });
    expect(lastMotionProps().exit).toBeUndefined();

    mockPathname.mockReturnValue("/following/latest");
    next.rerender(
      <Template>
        <main>Latest</main>
      </Template>,
    );

    expect(screen.getByText("Latest")).toBeTruthy();
    expect(lastMotionProps().initial).toEqual({ opacity: 0 });
    expect(lastMotionProps().animate).toEqual({ opacity: 1 });
  });

  it("renders children without motion or inline styles when reduced", () => {
    mockReducedMotion.mockReturnValue(true);
    mockPathname.mockReturnValue("/settings");

    const { container } = render(
      <Template>
        <main>Settings</main>
      </Template>,
    );

    expect(container.firstElementChild).toBe(screen.getByText("Settings"));
    expect(container.querySelector("[style]")).toBeNull();
    expect(mockMotionDiv).not.toHaveBeenCalled();
  });

  it.each(["/amble", "/amble/embed", "/widgets", "/widgets/12"])(
    "leaves canvas route %s unwrapped",
    (pathname) => {
      mockPathname.mockReturnValue(pathname);
      const { container } = render(
        <Template>
          <canvas data-testid="canvas" />
        </Template>,
      );

      expect(container.firstElementChild).toBe(screen.getByTestId("canvas"));
      expect(mockMotionDiv).not.toHaveBeenCalled();
    },
  );
});
