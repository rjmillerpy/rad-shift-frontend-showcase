import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import ReportButton from "@/components/ReportButton";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
const mockedApi = api as jest.Mocked<typeof api>;

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("token", "tok");
});
afterEach(() => localStorage.clear());

function fileReport() {
  render(<ReportButton endpoint="/blog/12/report" subject="blog post" />);
  fireEvent.click(screen.getByRole("button", { name: "Report blog post" }));
  fireEvent.click(screen.getByRole("button", { name: /submit/i }));
}

describe("ReportButton", () => {
  it("offers blackpill as a report reason and submits it without details", async () => {
    mockedApi.post.mockResolvedValue({ data: { status: "created" } });
    const reason = "Blackpill (hopeless take on looks, dating or life)";
    render(<ReportButton endpoint="/blog/12/report" subject="blog post" />);
    fireEvent.click(screen.getByRole("button", { name: "Report blog post" }));
    expect(screen.getByRole("option", { name: reason })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Reason" }), { target: { value: reason } });
    fireEvent.click(screen.getByRole("button", { name: /submit/i }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Reported"));
    expect(mockedApi.post).toHaveBeenCalledWith("/blog/12/report", { reason });
  });

  it("sends the report to its endpoint and thanks the reader", async () => {
    mockedApi.post.mockResolvedValue({ data: { status: "created" } });
    fileReport();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Reported"));
    expect(mockedApi.post).toHaveBeenCalledWith("/blog/12/report", { reason: "Harassment or Bullying" });
  });

  it("shows the server's reason when it refuses (your own content)", async () => {
    const refusal = Object.assign(new Error("400"), {
      isAxiosError: true,
      response: { status: 400, data: { detail: "You can't report your own blog post" } },
    });
    mockedApi.post.mockRejectedValue(refusal);
    fileReport();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("your own blog post"));
  });

  it("isn't offered to signed-out visitors", () => {
    localStorage.clear();
    render(<ReportButton endpoint="/blog/12/report" subject="blog post" />);
    expect(screen.queryByRole("button", { name: /Report/ })).toBeNull();
  });
});
