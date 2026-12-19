import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as account from "@/lib/account";
import AccountPage from "@/app/settings/account/page";

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("@/lib/account", () => ({
  getAccount: jest.fn(),
  listSignIns: jest.fn(),
  requestEmailChange: jest.fn(),
  changePassword: jest.fn(),
  endSignIn: jest.fn(),
  signOutEverywhere: jest.fn(),
}));

const mocked = account as jest.Mocked<typeof account>;

function refusal(detail: string, status = 400) {
  return { isAxiosError: true, response: { status, data: { detail } } };
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("token", "signed-in");

  mocked.getAccount.mockResolvedValue({
    username: "reader",
    email: "old@example.com",
    email_verified: true,
  });

  const now = Math.floor(Date.now() / 1000);
  mocked.listSignIns.mockResolvedValue([
    {
      id: 1,
      device: "Firefox on Linux",
      current: true,
      created_at: now - 3600,
      last_used_at: now,
    },
    {
      id: 2,
      device: "Safari on iPhone",
      current: false,
      created_at: now - 7200,
      last_used_at: now - 120,
    },
  ]);
});

async function openAccount() {
  render(<AccountPage />);
  await screen.findByText("old@example.com");
}

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("Account settings", () => {
  it("redirects signed-out visitors before loading account data", async () => {
    localStorage.clear();
    render(<AccountPage />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
      "/login?redirect=/settings/account",
    ));
    expect(mocked.getAccount).not.toHaveBeenCalled();
    expect(mocked.listSignIns).not.toHaveBeenCalled();
  });

  it("redirects an expired session", async () => {
    mocked.getAccount.mockRejectedValueOnce(refusal("Sign in again.", 401));
    render(<AccountPage />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
      "/login?redirect=/settings/account",
    ));
  });

  it("can retry when account data is unavailable", async () => {
    mocked.getAccount.mockRejectedValueOnce(refusal("Temporarily unavailable.", 503));
    render(<AccountPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Temporarily unavailable.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("old@example.com")).toBeInTheDocument();
  });

  it("displays the current device and plain-language last use", async () => {
    await openAccount();

    expect(screen.getByText("@reader")).toBeInTheDocument();
    expect(screen.getByText("Firefox on Linux")).toBeInTheDocument();
    expect(screen.getByText("This device")).toBeInTheDocument();
    expect(screen.getByText("2 minutes ago")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sign out Firefox/ })).toBeNull();
  });

  it("sends a confirmation link without replacing the current email", async () => {
    mocked.requestEmailChange.mockResolvedValueOnce("Check your new email for a link.");
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    const section = within(screen.getByRole("region", { name: "Email address" }));
    fireEvent.change(section.getByLabelText("New email address"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(section.getByLabelText("Current password"), {
      target: { value: "current" },
    });
    fireEvent.click(section.getByRole("button", { name: "Send confirmation link" }));

    expect(await section.findByRole("status")).toHaveTextContent("Check your new email");
    expect(mocked.requestEmailChange).toHaveBeenCalledWith("new@example.com", "current");
    expect(screen.getByText("old@example.com")).toBeInTheDocument();
  });

  it("keeps a refused email change in its own section", async () => {
    mocked.requestEmailChange.mockRejectedValueOnce(refusal("Email already in use.", 409));
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Change email" }));
    const section = within(screen.getByRole("region", { name: "Email address" }));
    fireEvent.change(section.getByLabelText("New email address"), {
      target: { value: "taken@example.com" },
    });
    fireEvent.change(section.getByLabelText("Current password"), {
      target: { value: "current" },
    });
    fireEvent.click(section.getByRole("button", { name: "Send confirmation link" }));

    expect(await section.findByRole("alert")).toHaveTextContent("Email already in use.");
    expect(screen.getByText("old@example.com")).toBeInTheDocument();
  });

  it("changes the password and removes other devices", async () => {
    mocked.changePassword.mockResolvedValueOnce("Password changed.");
    await openAccount();

    enter("Current password", "current");
    enter("New password", "new-password");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByRole("status")).toHaveTextContent("other devices");
    expect(mocked.changePassword).toHaveBeenCalledWith("current", "new-password");
    expect(screen.queryByText("Safari on iPhone")).not.toBeInTheDocument();
    expect(screen.getByText("Firefox on Linux")).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(screen.getByLabelText("New password")).toHaveValue("");
  });

  it("treats a wrong current password as a 400 and stays signed in", async () => {
    mocked.changePassword.mockRejectedValueOnce(refusal("Incorrect current password."));
    await openAccount();

    enter("Current password", "wrong");
    enter("New password", "new-password");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect current password.");
    expect(mockReplace).not.toHaveBeenCalled();
    expect(localStorage.getItem("token")).toBe("signed-in");
    expect(screen.getByText("Safari on iPhone")).toBeInTheDocument();
  });

  it("removes only the selected device after a successful sign out", async () => {
    mocked.endSignIn.mockResolvedValueOnce(undefined);
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Sign out Safari on iPhone" }));
    await waitFor(() => expect(screen.queryByText("Safari on iPhone")).toBeNull());

    expect(mocked.endSignIn).toHaveBeenCalledWith(2);
    expect(screen.getByText("Firefox on Linux")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Signed out Safari on iPhone.");
  });

  it("keeps a device visible if sign out fails", async () => {
    mocked.endSignIn.mockRejectedValueOnce(refusal("Could not end this sign-in.", 503));
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Sign out Safari on iPhone" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not end this sign-in.");
    expect(screen.getByText("Safari on iPhone")).toBeInTheDocument();
  });

  it("requires two taps to sign out everywhere and supports cancellation", async () => {
    mocked.signOutEverywhere.mockResolvedValueOnce(undefined);
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    expect(mocked.signOutEverywhere).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("including this one");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocked.signOutEverywhere).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm sign out" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
    expect(mocked.signOutEverywhere).toHaveBeenCalledTimes(1);
  });

  it("keeps the confirmation available after a server refusal", async () => {
    mocked.signOutEverywhere.mockRejectedValueOnce(refusal("Please try again.", 503));
    await openAccount();

    fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again.");
    expect(screen.getByRole("button", { name: "Confirm sign out" })).toBeEnabled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
