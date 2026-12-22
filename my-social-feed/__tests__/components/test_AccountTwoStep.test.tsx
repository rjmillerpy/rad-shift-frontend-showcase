import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import QRCode from "qrcode";
import AccountTwoStep from "@/components/account/AccountTwoStep";
import api from "@/lib/api";

jest.mock("qrcode", () => ({
  __esModule: true,
  default: { toString: jest.fn().mockResolvedValue("<svg></svg>") },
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

const mockedApi = api as jest.Mocked<typeof api>;

const setup = {
  setup_link: "otpauth://totp/RadShift%3Areader?secret=ABCDEFGHIJKLMNOP&issuer=RadShift&digits=6&period=30",
  key: "ABCDEFGHIJKLMNOP",
};

const codes = [
  "abcde-fghjk",
  "bcdef-ghjkm",
  "cdefg-hjkmn",
  "defgh-jkmnp",
  "efghj-kmnpq",
  "fghjk-mnpqr",
  "ghjkm-npqrs",
  "hjkmn-pqrst",
  "jkmnp-qrstu",
  "kmnpq-rstuv",
];

const passwordLabel = "Password to turn on two-step sign-in";
const codeLabel = "Code from the app or a backup code";

function refusal(detail: string, status = 400) {
  return { isAxiosError: true, response: { status, data: { detail } } };
}

function enter(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

async function openSection({
  on = false,
  required = false,
  left = on ? 10 : 0,
  onEnabled = jest.fn(),
}: {
  on?: boolean;
  required?: boolean;
  left?: number;
  onEnabled?: () => void;
} = {}) {
  mockedApi.get.mockResolvedValueOnce({
    data: { on, required, backup_codes_left: left },
  });

  render(<AccountTwoStep onEnabled={onEnabled} />);

  await screen.findByRole("button", {
    name: on ? "Make new backup codes" : "Set up",
  });
  expect(mockedApi.get).toHaveBeenCalledWith("/auth/two-step");
}

async function beginSetup() {
  mockedApi.post.mockResolvedValueOnce({ data: setup });
  enter(passwordLabel, "current");
  click("Set up");
  return screen.findByRole("img", {
    name: "QR code for your authenticator app",
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedApi.get.mockReset();
  mockedApi.post.mockReset();
  (QRCode.toString as jest.Mock).mockResolvedValue("<svg></svg>");
});

describe("AccountTwoStep", () => {
  it("loads the section and lets the person retry after an error", async () => {
    mockedApi.get
      .mockRejectedValueOnce(refusal("Temporarily unavailable.", 503))
      .mockResolvedValueOnce({
        data: { on: false, required: false, backup_codes_left: 0 },
      });

    render(<AccountTwoStep />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading two-step sign-in");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Temporarily unavailable.",
    );

    click("Try again");
    expect(await screen.findByLabelText(passwordLabel)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mockedApi.get).toHaveBeenCalledTimes(2);
  });

  it("sets up the app, handles a wrong code, and shows the backup codes once", async () => {
    const onEnabled = jest.fn();
    await openSection({ onEnabled });

    expect(screen.getByRole("region", {
      name: "Two-step sign-in",
    })).toBeInTheDocument();
    expect(screen.getByText(
      "A code from an authenticator app, as well as your password, every time you sign in.",
    )).toBeInTheDocument();
    expect(screen.queryByText("Admin tools need this.")).toBeNull();

    const qr = await beginSetup();

    expect(mockedApi.post).toHaveBeenCalledWith("/auth/two-step/start", {
      password: "current",
    });
    expect(QRCode.toString).toHaveBeenCalledWith(setup.setup_link, {
      type: "svg",
      margin: 1,
    });
    expect(qr.querySelector("svg")).toBeInTheDocument();
    expect(screen.getByText("Can't scan it? Enter this key:")).toBeInTheDocument();
    expect(screen.getByText("ABCD EFGH IJKL MNOP")).toBeInTheDocument();
    expect(screen.queryByLabelText(passwordLabel)).toBeNull();
    expect(screen.getByLabelText("Code from the app")).toHaveAttribute(
      "autocomplete", "one-time-code",
    );

    const detail = "That code isn't right.";
    mockedApi.post.mockRejectedValueOnce(refusal(detail));
    enter("Code from the app", "111111");
    click("Turn on");

    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(screen.getByRole("img", {
      name: "QR code for your authenticator app",
    })).toBeInTheDocument();
    expect(onEnabled).not.toHaveBeenCalled();

    mockedApi.post.mockResolvedValueOnce({ data: { codes } });
    enter("Code from the app", "012345");
    click("Turn on");

    const list = await screen.findByRole("list", { name: "Backup codes" });
    expect(mockedApi.post).toHaveBeenLastCalledWith("/auth/two-step/confirm", {
      code: "012345",
    });
    expect(onEnabled).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("ABCD EFGH IJKL MNOP")).toBeNull();
    expect(screen.queryByRole("img", {
      name: "QR code for your authenticator app",
    })).toBeNull();
    expect(screen.getByText(
      "Save these somewhere safe. Each works once, if you lose your phone. You won't see them again.",
    )).toBeInTheDocument();
    expect(within(list).getAllByRole("listitem")).toHaveLength(10);
    for (const code of codes) {
      expect(within(list).getByText(code)).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Copy codes" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Download codes" })).toBeEnabled();

    click("Done");

    expect(screen.getByText(
      "Two-step sign-in is on. Backup codes left: 10.",
    )).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Backup codes" })).toBeNull();
    expect(screen.queryByText(codes[0])).toBeNull();
    expect(screen.queryByText("Running low: make new ones.")).toBeNull();
    expect(screen.getByRole("button", { name: "Turn off" })).toBeEnabled();
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
  });

  it("discards the setup key and password on cancel", async () => {
    await openSection();
    await beginSetup();
    click("Cancel");

    expect(screen.getByLabelText(passwordLabel)).toHaveValue("");
    expect(screen.queryByText("ABCD EFGH IJKL MNOP")).toBeNull();
    expect(screen.queryByLabelText("Code from the app")).toBeNull();
    expect(mockedApi.post).toHaveBeenCalledTimes(1);
  });

  it("warns at three remaining codes and replaces them using a backup code", async () => {
    const onEnabled = jest.fn();
    await openSection({ on: true, left: 3, onEnabled });

    expect(screen.getByText(
      "Two-step sign-in is on. Backup codes left: 3.",
    )).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Running low: make new ones.",
    );

    click("Make new backup codes");
    expect(screen.getByText(
      "Your old backup codes will stop working.",
    )).toBeInTheDocument();

    mockedApi.post.mockResolvedValueOnce({ data: { codes } });
    enter("Password", "current");
    enter(codeLabel, "ABCDE-FGHJK");
    click("Make new backup codes");

    expect(await screen.findByRole("list", {
      name: "Backup codes",
    })).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/two-step/backup-codes", {
      password: "current",
      code: "ABCDE-FGHJK",
    });
    expect(onEnabled).not.toHaveBeenCalled();

    click("Done");
    expect(screen.getByText(
      "Two-step sign-in is on. Backup codes left: 10.",
    )).toBeInTheDocument();
    expect(screen.queryByText(codes[0])).toBeNull();
    expect(screen.queryByText("Running low: make new ones.")).toBeNull();
  });

  it("copies the codes with one code per line", async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const writeText = jest.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    try {
      await openSection({ on: true });
      click("Make new backup codes");
      mockedApi.post.mockResolvedValueOnce({ data: { codes } });
      enter("Password", "current");
      enter(codeLabel, "123456");
      click("Make new backup codes");

      await screen.findByRole("list", { name: "Backup codes" });
      click("Copy codes");

      expect(await screen.findByText("Copied.")).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledWith(codes.join("\n"));
    } finally {
      if (original) {
        Object.defineProperty(navigator, "clipboard", original);
      } else {
        Reflect.deleteProperty(navigator, "clipboard");
      }
    }
  });

  it("downloads a text file and removes the temporary link", async () => {
    const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
    const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
    const createObjectURL = jest.fn((_blob: Blob) => "blob:backup-codes");
    const revokeObjectURL = jest.fn();
    const downloads: string[] = [];

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });

    const anchorClick = jest.spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push(this.download);
      });

    try {
      await openSection({ on: true });
      click("Make new backup codes");
      mockedApi.post.mockResolvedValueOnce({ data: { codes } });
      enter("Password", "current");
      enter(codeLabel, "123456");
      click("Make new backup codes");

      await screen.findByRole("list", { name: "Backup codes" });
      click("Download codes");

      expect(await screen.findByText("Your download has started.")).toBeInTheDocument();
      expect(downloads).toEqual(["radshift-backup-codes.txt"]);
      expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
      expect(createObjectURL.mock.calls[0][0].type).toBe("text/plain;charset=utf-8");
      expect(document.querySelector("a[download]")).toBeNull();

      await waitFor(() => {
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:backup-codes");
      }, { timeout: 2500 });
    } finally {
      anchorClick.mockRestore();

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
    }
  });

  it("turns off two-step sign-in after checking the password and code", async () => {
    await openSection({ on: true });
    click("Turn off");

    expect(screen.queryByText(
      "Admin tools will close until you turn it on again.",
    )).toBeNull();

    const message = "Two-step sign-in is off.";
    mockedApi.post.mockResolvedValueOnce({ data: { message } });
    enter("Password", "current");
    enter(codeLabel, "654321");
    click("Turn off");

    expect(await screen.findByLabelText(passwordLabel)).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/two-step/off", {
      password: "current",
      code: "654321",
    });
    expect(screen.getByRole("status")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "Set up" })).toBeEnabled();
    expect(screen.queryByLabelText(codeLabel)).toBeNull();
  });

  it("explains the requirement to admins who have not enabled it", async () => {
    await openSection({ required: true });

    expect(screen.getByText("Admin tools need this.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set up" })).toBeEnabled();
  });

  it("warns admins before turning it off and still allows them to continue", async () => {
    await openSection({ on: true, required: true });
    click("Turn off");

    expect(screen.getByText(
      "Admin tools will close until you turn it on again.",
    )).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn off" })).toBeEnabled();

    mockedApi.post.mockResolvedValueOnce({
      data: { message: "Two-step sign-in is off." },
    });
    enter("Password", "current");
    enter(codeLabel, "abcde-fghjk");
    click("Turn off");

    expect(await screen.findByText("Admin tools need this.")).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledWith("/auth/two-step/off", {
      password: "current",
      code: "abcde-fghjk",
    });
  });

  it("keeps the action open after a rate limit and clears the error on cancel", async () => {
    await openSection({ on: true });
    click("Make new backup codes");

    const detail = "Too many wrong codes. Please try again later.";
    mockedApi.post.mockRejectedValueOnce(refusal(detail, 429));
    enter("Password", "current");
    enter(codeLabel, "123456");
    click("Make new backup codes");

    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(screen.getByLabelText(codeLabel)).toBeEnabled();

    click("Cancel");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByLabelText(codeLabel)).toBeNull();
    expect(screen.getByText(
      "Two-step sign-in is on. Backup codes left: 10.",
    )).toBeInTheDocument();
  });
});
