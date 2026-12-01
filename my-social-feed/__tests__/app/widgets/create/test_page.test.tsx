import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
    defaults: { baseURL: "", headers: { common: {} } },
  },
}));

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

import WidgetCreatePage from "@/app/widgets/create/page";

const STARTERS = [
  { name: "Clicker", description: "Counts", category: "tool", language: "html", icon_emoji: "C", starter_css: "",
    starter_code: '<style>b{color:red}</style><b id="n">0</b><script>var n = 1;</script>' },
  { name: "React Component", description: "", category: "tool", language: "react", icon_emoji: "R", starter_css: "", starter_code: "module.exports = App;" },
];

beforeEach(() => {
  jest.clearAllMocks();
  (api.get as jest.Mock).mockResolvedValue({ data: { templates: STARTERS } });
});

describe("WidgetCreatePage", () => {
  it("renders multi-panel editor with HTML, CSS, JS, and Compute panels", () => {
    render(<WidgetCreatePage />);
    expect(screen.getByText("HTML")).toBeInTheDocument();
    expect(screen.getByText("CSS")).toBeInTheDocument();
    expect(screen.getByText("JS")).toBeInTheDocument();
    expect(screen.getByText("Compute")).toBeInTheDocument();
  });

  it("renders title input and category selector", () => {
    render(<WidgetCreatePage />);
    expect(screen.getByPlaceholderText("Widget title...")).toBeInTheDocument();
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("Server")).toBeInTheDocument();
  });

  it("renders template picker buttons", () => {
    render(<WidgetCreatePage />);
    expect(screen.getAllByText(/Games/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Tools/i).length).toBeGreaterThanOrEqual(1);
  });

  it("preview renders iframe with combined HTML+CSS+JS", async () => {
    render(<WidgetCreatePage />);
    // Click the Preview button (not the Preview label section)
    const previewBtn = screen.getAllByText("Preview").find(el => el.tagName === "BUTTON");
    if (previewBtn) fireEvent.click(previewBtn);
    await waitFor(() => {
      const iframe = screen.getByTitle("Widget Preview");
      expect(iframe).toBeInTheDocument();
      expect(iframe).toHaveAttribute("srcDoc");
    });
  });

  it("save draft creates the widget and nothing more", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 42 } });
    render(<WidgetCreatePage />);
    const titleInput = screen.getByPlaceholderText("Widget title...");
    fireEvent.change(titleInput, { target: { value: "Test Widget" } });

    await act(async () => { fireEvent.click(screen.getByText("Save Draft")); });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/widgets", expect.objectContaining({ title: "Test Widget" }));
    });
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/widgets/42");
  });

  // The API ignored a submit_for_review flag on create; submitting is its own call.
  it("submit creates the widget, then sends it to review", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 7 } });
    render(<WidgetCreatePage />);
    const titleInput = screen.getByPlaceholderText("Widget title...");
    fireEvent.change(titleInput, { target: { value: "Submit Widget" } });

    await act(async () => { fireEvent.click(screen.getByText("Submit")); });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/widgets/submit", { widget_id: 7 });
    });
    expect(api.post).toHaveBeenCalledWith("/widgets", expect.objectContaining({ title: "Submit Widget" }));
    expect(api.post).not.toHaveBeenCalledWith("/widgets", expect.objectContaining({ submit_for_review: true }));
  });

  it("does not save if title is empty", async () => {
    window.alert = jest.fn();
    render(<WidgetCreatePage />);
    await act(async () => { fireEvent.click(screen.getByText("Save Draft")); });
    expect(api.post).not.toHaveBeenCalled();
  });

  it("compute panel Run button calls execute endpoint", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { stdout: "Hello" } });
    render(<WidgetCreatePage />);

    // Expand compute panel
    const computeToggle = screen.getAllByRole("button").find(b => b.textContent === "▶");
    if (computeToggle) fireEvent.click(computeToggle);

    // Type code in compute textarea
    const computeInput = screen.getByPlaceholderText(/Python or SQL/i);
    fireEvent.change(computeInput, { target: { value: "print('hello')" } });

    await act(async () => { fireEvent.click(screen.getByText("Run")); });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/widgets/execute", expect.objectContaining({
        code: "print('hello')",
        language: "python",
      }));
    });
  });

  it("compute panel shows the server's reason when execution is refused", async () => {
    const { AxiosError } = jest.requireActual("axios");
    const err = new AxiosError("Service Unavailable");
    err.response = { status: 503, data: { detail: "Server-side widget execution is disabled" } };
    (api.post as jest.Mock).mockRejectedValue(err);
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<WidgetCreatePage />);

    const computeToggle = screen.getAllByRole("button").find(b => b.textContent === "▶");
    if (computeToggle) fireEvent.click(computeToggle);
    fireEvent.change(screen.getByPlaceholderText(/Python or SQL/i), { target: { value: "print(1)" } });
    await act(async () => { fireEvent.click(screen.getByText("Run")); });

    expect(await screen.findByText("Server-side widget execution is disabled")).toBeInTheDocument();
  });

  // Regression: the page was saved as "javascript", so a published widget ran "<!DOCTYPE html>" as code.
  it("saves the previewed page as html, with its CSS only once", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 1 } });
    render(<WidgetCreatePage />);
    fireEvent.change(screen.getByPlaceholderText("Widget title..."), { target: { value: "W" } });
    await act(async () => { fireEvent.click(screen.getByText("Save Draft")); });
    const [, body] = (api.post as jest.Mock).mock.calls[0];
    expect(body.language).toBe("html");
    expect(body.code).toMatch(/^<!DOCTYPE html>/);
    expect(body).not.toHaveProperty("css");
  });

  it("saves separate panels when there is a compute panel", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 1 } });
    render(<WidgetCreatePage />);
    fireEvent.change(screen.getByPlaceholderText("Widget title..."), { target: { value: "W" } });
    fireEvent.click(screen.getAllByRole("button").find((b) => b.textContent === "\u25B6")!);
    fireEvent.change(screen.getByPlaceholderText(/Python or SQL/i), { target: { value: "print(1)" } });
    await act(async () => { fireEvent.click(screen.getByText("Save Draft")); });
    const [, body] = (api.post as jest.Mock).mock.calls[0];
    expect(body).toMatchObject({ language: "javascript", compute_panel: "print(1)", compute_language: "python" });
    expect(body.code).not.toContain("<!DOCTYPE");
    expect(body.html_panel).toContain("Hello Widget");
  });

  it("opens a starter in the panels; ones the editor can't run aren't offered", async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 1 } });
    render(<WidgetCreatePage />);
    fireEvent.click(await screen.findByRole("button", { name: /Clicker/ }));
    expect(screen.queryByRole("button", { name: /React Component/ })).toBeNull();
    expect(screen.getByPlaceholderText("Widget title...")).toHaveValue("Clicker");
    await act(async () => { fireEvent.click(screen.getByText("Save Draft")); });
    const [, body] = (api.post as jest.Mock).mock.calls[0];
    expect(body.category).toBe("tool");
    expect(body.code).toContain('<b id="n">0</b>');
    expect(body.code).toContain("<script>var n = 1;</script>");
  });
});
