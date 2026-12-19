import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import DesignGallery from "@/app/design/DesignGallery";
import {
  SoftTouchProvider,
  resolveDesignPreferences,
} from "@/lib/softtouch/useSoftTouch";
import {
  MATERIALS,
  THEMES,
  STORAGE_KEYS,
} from "@/lib/softtouch/materials";
import { SOFT_TOUCH_SCRIPT } from "@/lib/softtouch/bootstrap";

jest.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

jest.mock("@/lib/softtouch/textures", () => ({
  installTextures: () => () => {},
}));

beforeEach(() => {
  localStorage.clear();

  window.history.replaceState(
    null,
    "",
    "/design?material=walnut&theme=oat",
  );

  localStorage.setItem(STORAGE_KEYS.material, "felt");
  localStorage.setItem(STORAGE_KEYS.theme, "graphite");

  const run = new Function(SOFT_TOUCH_SCRIPT);
  run();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");

  document.querySelectorAll(
    "#softtouch-material,link[data-softtouch-pending]",
  ).forEach((element) => element.remove());

  localStorage.clear();
});

describe("Soft Touch gallery", () => {
  it("accepts every registered material and theme combination", () => {
    for (const material of MATERIALS) {
      for (const theme of THEMES) {
        expect(resolveDesignPreferences(
          `material=${material.id}&theme=${theme.id}`,
          { material: "rubber", theme: "plum" },
        )).toEqual({
          material: material.id,
          theme: theme.id,
        });
      }
    }
  });

  it("falls back independently for missing and invalid parameters", () => {
    expect(resolveDesignPreferences(
      "material=unknown&theme=lilac",
      { material: "felt", theme: "plum" },
    )).toEqual({ material: "felt", theme: "lilac" });

    expect(resolveDesignPreferences(
      "material=carbon&theme=unknown",
      { material: "paper", theme: "oat" },
    )).toEqual({ material: "carbon", theme: "oat" });
  });

  it("hydrates using the preview without overwriting saved preferences", () => {
    render(
      <SoftTouchProvider>
        <DesignGallery />
      </SoftTouchProvider>,
    );

    expect(screen.getByTestId("design-gallery")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-material", "walnut");
    expect(document.documentElement).toHaveAttribute("data-theme", "oat");
    expect(document.documentElement).toHaveAttribute("data-mood", "light");

    expect(screen.getByText("Walnut · Oat")).toBeInTheDocument();

    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe("felt");
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe("graphite");
  });

  it("keeps manual changes local to the gallery", () => {
    render(
      <SoftTouchProvider>
        <DesignGallery />
      </SoftTouchProvider>,
    );

    const header = document.querySelector<HTMLElement>(".st-gallery-header");
    if (!header) throw new Error("Missing gallery header");

    const controls = within(header);

    fireEvent.click(controls.getByRole("button", { name: "Material, Walnut" }));
    fireEvent.click(controls.getByRole("button", { name: "Marble" }));

    const candidate = document.querySelector<HTMLLinkElement>(
      'link[data-softtouch-pending="marble"]',
    );

    if (!candidate) throw new Error("Missing candidate stylesheet");

    act(() => {
      candidate.dispatchEvent(new Event("load"));
    });

    fireEvent.click(controls.getByRole("button", { name: "Colour theme, Oat" }));
    fireEvent.click(controls.getByRole("button", { name: "Tomato" }));

    expect(document.documentElement).toHaveAttribute("data-material", "marble");
    expect(document.documentElement).toHaveAttribute("data-theme", "tomato");

    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe("felt");
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe("graphite");
  });

  it("includes the primitive states and both navigation layouts", () => {
    render(
      <SoftTouchProvider>
        <DesignGallery />
      </SoftTouchProvider>,
    );

    expect(screen.getByRole("button", { name: "Rest" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Hover" }))
      .toHaveClass("st-gallery-hover");
    expect(screen.getByRole("button", { name: "Pressed" }))
      .toHaveClass("is-down");
    expect(screen.getByRole("button", { name: "Selected" })
      .querySelector(".icon-cap")).not.toHaveClass("is-down");
    expect(screen.getByLabelText("Write a post")).toBeInTheDocument();
    expect(screen.getByLabelText("Audience")).toBeInTheDocument();
    expect(screen.getByLabelText("Disabled field")).toBeDisabled();

    expect(screen.getByRole("navigation", { name: "Desktop rail" }))
      .toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Phone tab bar" }))
      .toBeInTheDocument();
  });
});
