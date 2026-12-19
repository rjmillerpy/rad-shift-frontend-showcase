import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as account from "@/lib/account";
import ForgotPage, { metadata as forgotMetadata } from "@/app/forgot-password/page";
import ResetPage, { metadata as resetMetadata } from "@/app/reset-password/page";
import ConfirmPage, { metadata as confirmMetadata } from "@/app/confirm-email/page";
import { metadata as verifyMetadata } from "@/app/verify/page";
import LoginPage from "@/app/login/page";

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace, push: jest.fn() };
let mockParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => mockParams,
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("@/lib/account", () => ({
  requestPasswordReset: jest.fn(),
  resetPassword: jest.fn(),
  confirmEmail: jest.fn(),
}));

const mocked = account as jest.Mocked<typeof account>;

function refusal(detail: unknown, status = 400) {
  return { isAxiosError: true, response: { status, data: { detail } } };
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mockParams = new URLSearchParams("token=single-use");
});

describe("Account recovery", () => {
  it("sets no-referrer on all four server pages", () => {
    for (const metadata of [
      forgotMetadata, resetMetadata, confirmMetadata, verifyMetadata,
    ]) {
      expect(metadata.referrer).toBe("no-referrer");
    }
  });

  it("shows the neutral server answer for a reset request", async () => {
    const answer = "If an account exists, we’ve sent a reset link.";
    mocked.requestPasswordReset.mockResolvedValueOnce(answer);

    render(<ForgotPage />);
    const email = screen.getByLabelText("Email");
    expect(email).toHaveAttribute("autocomplete", "email");
    fireEvent.change(email, { target: { value: "reader@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("status")).toHaveTextContent(answer);
    expect(mocked.requestPasswordReset).toHaveBeenCalledWith("reader@example.com");
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows a rate limit refusal beside the reset request", async () => {
    mocked.requestPasswordReset.mockRejectedValueOnce(
      refusal("Please wait before trying again.", 429),
    );

    render(<ForgotPage />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "reader@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please wait before trying again.",
    );
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("keeps validation lists out of the page", async () => {
    mocked.requestPasswordReset.mockRejectedValueOnce(
      refusal([{ msg: "Internal validation details" }], 422),
    );

    render(<ForgotPage />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "reader@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Check the information you entered",
    );
    expect(screen.queryByText(/Internal validation/)).not.toBeInTheDocument();
  });

  it("accepts the new password once and carries the success notice to login", async () => {
    localStorage.setItem("token", "old-token");
    localStorage.setItem("email_verified", "true");
    mocked.resetPassword.mockResolvedValueOnce("Password reset.");

    const { unmount } = render(<ResetPage />);
    expect(screen.getByText(/one hour/)).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText("Password")).toHaveLength(1);

    const password = screen.getByLabelText("New password");
    expect(password).toHaveAttribute("autocomplete", "new-password");
    fireEvent.click(screen.getByRole("button", { name: "Show new password" }));
    expect(password).toHaveAttribute("type", "text");
    fireEvent.change(password, { target: { value: "a-new-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
    expect(mocked.resetPassword).toHaveBeenCalledWith("single-use", "a-new-password");
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("email_verified")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("every device");

    unmount();
    render(<LoginPage />);
    expect(await screen.findByRole("status")).toHaveTextContent("every device");
  });

  it("offers another link immediately when the token is missing", () => {
    mockParams = new URLSearchParams();
    render(<ResetPage />);

    expect(screen.getByRole("alert")).toHaveTextContent("missing");
    expect(screen.getByRole("link", { name: /Request another/ })).toHaveAttribute(
      "href", "/forgot-password",
    );
    expect(mocked.resetPassword).not.toHaveBeenCalled();
  });

  it("offers another link when the server rejects an expired token", async () => {
    mocked.resetPassword.mockRejectedValueOnce(refusal("Reset link has expired."));

    render(<ResetPage />);
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "new-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Reset link has expired.");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Request another/ })).toHaveAttribute(
      "href", "/forgot-password",
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("keeps the password field available after a password refusal", async () => {
    mocked.resetPassword.mockRejectedValueOnce(refusal("Password is too short."));

    render(<ResetPage />);
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Password is too short.");
    expect(screen.getByLabelText("New password")).toBeEnabled();
  });

  it("confirms the changed address once under Strict Mode", async () => {
    mocked.confirmEmail.mockResolvedValueOnce("Your new email is confirmed.");

    render(<React.StrictMode><ConfirmPage /></React.StrictMode>);

    expect(await screen.findByText("Your new email is confirmed.")).toBeInTheDocument();
    expect(mocked.confirmEmail).toHaveBeenCalledTimes(1);
    expect(mocked.confirmEmail).toHaveBeenCalledWith("single-use");
    expect(localStorage.getItem("email_verified")).toBe("true");
    expect(screen.getByRole("link", { name: "Go to Account" })).toHaveAttribute(
      "href", "/settings/account",
    );
  });

  it("shows a refused confirmation and a route to request another", async () => {
    mocked.confirmEmail.mockRejectedValueOnce(refusal("Confirmation link expired."));

    render(<ConfirmPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Confirmation link expired.");
    expect(screen.getByRole("link", { name: /Request another/ })).toHaveAttribute(
      "href", "/settings/account",
    );
    expect(localStorage.getItem("email_verified")).toBeNull();
  });

  it("does not submit an absent confirmation token", () => {
    mockParams = new URLSearchParams();
    render(<ConfirmPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("No email confirmation token");
    expect(mocked.confirmEmail).not.toHaveBeenCalled();
  });
});
