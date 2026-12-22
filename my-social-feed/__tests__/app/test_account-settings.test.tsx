import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as account from "@/lib/account";
import api from "@/lib/api";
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

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    defaults: { baseURL: "", headers: { common: {} } },
  },
}));

const mocked = account as jest.Mocked<typeof account>;
const mockedApi = api as jest.Mocked<typeof api>;

function refusal(detail: string, status = 400) {
  return { isAxiosError: true, response: { status, data: { detail } } };
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("token", "signed-in");

  mockedApi.get.mockResolvedValue({
    data: { on: false, backup_codes_left: 0, required: false },
  });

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
  describe("Download your data", () => {
    const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
    const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
    const createObjectURL = jest.fn(() => "blob:radshift-export");
    const revokeObjectURL = jest.fn();

    beforeEach(() => {
      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: createObjectURL,
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: revokeObjectURL,
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
      if (originalCreate) {
        Object.defineProperty(URL, "createObjectURL", originalCreate);
      } else {
        Reflect.deleteProperty(URL, "createObjectURL");
      }

      if (originalRevoke) {
        Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
      } else {
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    });

    it("downloads the returned zip and releases its object URL", async () => {
      const blob = new Blob(["zip contents"], { type: "application/zip" });
      const downloads: Array<{
        href: string;
        filename: string;
        connected: boolean;
      }> = [];

      jest.spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloads.push({
            href: this.href,
            filename: this.download,
            connected: this.isConnected,
          });
        });

      mockedApi.post.mockResolvedValueOnce({
        data: blob,
        headers: {
          "content-disposition": 'attachment; filename="radshift-data-reader.zip"',
        },
      });

      await openAccount();
      const section = within(
        screen.getByRole("region", { name: "Download your data" }),
      );
      const password = section.getByLabelText("Password to download your data");
      fireEvent.change(password, { target: { value: "current" } });
      fireEvent.click(section.getByRole("button", { name: "Download my data" }));

      expect(section.getByRole("button", {
        name: "Preparing your download…",
      })).toBeDisabled();

      await waitFor(() => expect(createObjectURL).toHaveBeenCalledWith(blob));
      expect(mockedApi.post).toHaveBeenCalledWith(
        "/auth/export",
        { password: "current" },
        { responseType: "blob" },
      );
      expect(downloads).toEqual([{
        href: "blob:radshift-export",
        filename: "radshift-data-reader.zip",
        connected: true,
      }]);
      expect(document.querySelector('a[download]')).toBeNull();
      await waitFor(() => {
        expect(section.getByRole("status")).toHaveTextContent(
          "Your download has started.",
        );
      });
      expect(password).toHaveValue("");

      await waitFor(() => {
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:radshift-export");
      }, { timeout: 2500 });
    });

    it("reads the server's wrong-password message from a JSON blob", async () => {
      const detail = "That password isn't right.";
      mockedApi.post.mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 400,
          data: new Blob([JSON.stringify({ detail })], {
            type: "application/json",
          }),
        },
      });

      await openAccount();
      enter("Password to download your data", "wrong");
      fireEvent.click(screen.getByRole("button", { name: "Download my data" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(detail);
      expect(createObjectURL).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
      expect(localStorage.getItem("token")).toBe("signed-in");
      expect(screen.getByRole("button", { name: "Download my data" })).toBeEnabled();
    });
  });

  describe("Delete your account", () => {
    it("focuses the download section from the suggestion", async () => {
      await openAccount();
      fireEvent.click(screen.getByRole("button", {
        name: "Download your data first",
      }));

      expect(screen.getByRole("region", {
        name: "Download your data",
      })).toHaveFocus();
      expect(mockedApi.post).not.toHaveBeenCalled();
    });

    it("requires a password and confirmation, and restores focus on cancel", async () => {
      await openAccount();
      const section = within(
        screen.getByRole("region", { name: "Delete your account" }),
      );

      fireEvent.click(section.getByRole("button", { name: "Delete my account" }));
      expect(section.getByRole("alert")).toHaveTextContent(
        "Enter your current password.",
      );
      expect(mockedApi.post).not.toHaveBeenCalled();

      enter("Password to delete your account", "current");
      fireEvent.click(section.getByRole("button", { name: "Delete my account" }));

      expect(mockedApi.post).not.toHaveBeenCalled();
      expect(section.getByRole("status")).toHaveTextContent("30 days");
      expect(section.getByRole("button", {
        name: "Yes, delete my account",
      })).toBeEnabled();

      const cancel = section.getByRole("button", { name: "Cancel" });
      expect(cancel).toHaveFocus();
      fireEvent.click(cancel);

      expect(mockedApi.post).not.toHaveBeenCalled();
      expect(section.queryByRole("button", {
        name: "Yes, delete my account",
      })).toBeNull();
      expect(section.getByRole("button", {
        name: "Delete my account",
      })).toHaveFocus();
    });

    it("clears sign-in and redirects with the server's deletion timestamp", async () => {
      const eraseAt = 1800360000;
      mockedApi.post.mockResolvedValueOnce({
        data: {
          message: "Your account will be deleted in 30 days. Sign in before then to keep it.",
          erase_at: eraseAt,
        },
      });
      localStorage.setItem("email_verified", "true");

      await openAccount();
      enter("Password to delete your account", "current");
      fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
      expect(mockedApi.post).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", {
        name: "Yes, delete my account",
      }));

      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(
        `/login?deleted=${eraseAt}`,
      ));

      expect(mockedApi.post).toHaveBeenCalledTimes(1);
      expect(mockedApi.post).toHaveBeenCalledWith(
        "/auth/delete-account",
        { password: "current" },
      );
      expect(localStorage.getItem("token")).toBeNull();
      expect(mocked.signOutEverywhere).not.toHaveBeenCalled();
    });

    it("keeps the account signed in when the password is refused", async () => {
      mockedApi.post.mockRejectedValueOnce(refusal("That password isn't right."));
      await openAccount();

      enter("Password to delete your account", "wrong");
      fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
      fireEvent.click(screen.getByRole("button", {
        name: "Yes, delete my account",
      }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "That password isn't right.",
      );
      expect(screen.getByRole("button", {
        name: "Yes, delete my account",
      })).toBeEnabled();
      expect(localStorage.getItem("token")).toBe("signed-in");
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });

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

  it("shows two-step sign-in between password settings and signed-in devices", async () => {
    await openAccount();

    const section = await screen.findByRole("region", {
      name: "Two-step sign-in",
    });
    expect(await within(section).findByRole("button", {
      name: "Set up",
    })).toBeEnabled();
    expect(mockedApi.get).toHaveBeenCalledWith("/auth/two-step");

    const password = screen.getByLabelText("New password");
    const devices = screen.getByRole("region", { name: "Where you’re signed in" });

    expect(password.compareDocumentPosition(section) &
      Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(section.compareDocumentPosition(devices) &
      Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
