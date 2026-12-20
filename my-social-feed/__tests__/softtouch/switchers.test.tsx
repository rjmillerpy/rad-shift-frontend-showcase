import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MaterialSwitcher, ThemeSwitcher } from "@/components/softtouch/Switchers";
import { SoftTouchProvider } from "@/lib/softtouch/useSoftTouch";

jest.mock("@/lib/softtouch/textures", () => ({
  installTextures: () => () => undefined,
}));

function mount() {
  return render(
    <SoftTouchProvider>
      <MaterialSwitcher />
      <ThemeSwitcher />
    </SoftTouchProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("Soft Touch switchers", () => {
  it("opens with focus on the selection and supports keyboard navigation", async () => {
    const user = userEvent.setup();
    localStorage.setItem("rs.material", "rubber");
    mount();

    const trigger = screen.getByRole("button", { name: /Material, Soft rubber/i });

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Soft rubber" })).toHaveFocus();

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "Wool felt" })).toHaveFocus();

    await user.keyboard("{Enter}");

    expect(localStorage.getItem("rs.material")).toBe("felt");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("renders all twelve independently scoped material samples", async () => {
    const user = userEvent.setup();
    const { container } = mount();

    await user.click(screen.getByRole("button", { name: /Material,/i }));

    const samples = container.querySelectorAll(
      '.preview-menu .finish[data-material][data-sample]',
    );

    expect(samples).toHaveLength(12);

    for (const sample of samples) {
      expect(sample.getAttribute("data-sample")).toBe(
        sample.getAttribute("data-material"),
      );
    }
  });

  it("closes on Escape and restores trigger focus", async () => {
    const user = userEvent.setup();
    mount();

    const trigger = screen.getByRole("button", { name: /Colour theme,/i });

    await user.click(trigger);
    await user.keyboard("{End}");

    expect(screen.getByRole("button", { name: "Tomato" })).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("persists theme selection and applies the corresponding mood", async () => {
    const user = userEvent.setup();
    mount();

    await user.click(screen.getByRole("button", { name: /Colour theme,/i }));
    await user.click(screen.getByRole("button", { name: "Lilac haze" }));

    expect(localStorage.getItem("rs.theme")).toBe("lilac");
    expect(document.documentElement.dataset.mood).toBe("light");
  });
});
