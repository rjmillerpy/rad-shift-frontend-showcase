/** The public pages: the rules, and how moderation is used. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import RulesPage from "@/app/rules/page";
import TransparencyPage from "@/app/transparency/page";
import { SITE_RULES } from "../../components/groups/_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

jest.mock("@/components/FloatingButtons", () => () => null);
beforeEach(() => jest.resetAllMocks());

test("the rules, with opinions protected", async () => {
  mockApi.get.mockResolvedValue({ data: SITE_RULES });
  await act(async () => { render(<RulesPage />); });
  expect(screen.getByText("Spam")).toBeInTheDocument();
  expect(screen.getByText(/Opinions are never a reason/)).toBeInTheDocument();
});

const transparencyReport = {
  days: 90,
  actions: 4,
  by_rule: [{ label: "Spam", count: 4 }],
  by_action: [{ label: "Your post was removed", count: 4 }],
  appeals: 5,
  appeals_waiting: 1,
  appeals_overturned: 1,
  appeals_by_same_moderator: 2,
  log_entries: 42,
  log_head: "0123456789abcdef".repeat(4),
};

test("the numbers add up", async () => {
  mockApi.get.mockResolvedValue({ data: transparencyReport });
  await act(async () => { render(<TransparencyPage />); });
  expect(screen.getByRole("row", { name: "Decision kept 3" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: "Spam 4" })).toBeInTheDocument();
});

test("the tamper-evident record shows the total and copies the latest code", async () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });

  try {
    mockApi.get.mockResolvedValue({ data: transparencyReport });
    render(<TransparencyPage />);

    const section = within(await screen.findByRole("region", { name: "Tamper-evident record" }));
    expect(section.getByText("Records: 42")).toBeInTheDocument();
    expect(section.getByText("Latest code:")).toBeInTheDocument();
    expect(section.getByText(transparencyReport.log_head)).toBeInTheDocument();

    fireEvent.click(section.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(transparencyReport.log_head);
    const copyStatus = await section.findByText("Copied.");
    expect(copyStatus).toHaveAttribute("role", "status");
  } finally {
    if (originalClipboard) {
      Object.defineProperty(navigator, "clipboard", originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  }
});

async function submitSavedCode(number: number, code: string) {
  render(<TransparencyPage />);

  const form = within(await screen.findByRole("form", { name: "Check a code you saved" }));
  fireEvent.change(form.getByLabelText("Number of records when you saved it"), {
    target: { value: String(number) },
  });
  fireEvent.change(form.getByLabelText("Code you saved"), {
    target: { value: code },
  });
  fireEvent.click(form.getByRole("button", { name: "Check" }));

  expect(mockApi.get).toHaveBeenNthCalledWith(1, "/moderation/transparency");
  expect(mockApi.get).toHaveBeenNthCalledWith(2, `/moderation/transparency/record/${number}`);
  return form;
}

test("a saved code still matches after more records arrive, ignoring spaces and case", async () => {
  const earlierCode = "abcdef0123456789".repeat(4);
  mockApi.get
    .mockResolvedValueOnce({ data: transparencyReport })
    .mockResolvedValueOnce({ data: { number: 17, code: earlierCode } });

  const form = await submitSavedCode(17, `  ${earlierCode.toUpperCase()}  `);
  const status = form.getByRole("status");
  expect(status).toHaveAttribute("aria-live", "polite");
  await waitFor(() => {
    expect(status).toHaveTextContent("It matches: nothing before that point has changed.");
  });
  expect(form.queryByRole("alert")).not.toBeInTheDocument();
});

test("a saved code that differs from the requested record shows a mismatch", async () => {
  mockApi.get
    .mockResolvedValueOnce({ data: transparencyReport })
    .mockResolvedValueOnce({ data: { number: 17, code: "a".repeat(64) } });

  const form = await submitSavedCode(17, transparencyReport.log_head);
  await waitFor(() => {
    expect(form.getByRole("status")).toHaveTextContent(
      "It doesn't match: the record has changed since you saved that code."
    );
  });
  expect(form.queryByRole("alert")).not.toBeInTheDocument();
});

test("a record number beyond the latest count shows the API's 404 detail", async () => {
  const detail = "There's no record with that number yet.";
  mockApi.get
    .mockResolvedValueOnce({ data: transparencyReport })
    .mockRejectedValueOnce({ response: { status: 404, data: { detail } } });

  const form = await submitSavedCode(43, transparencyReport.log_head);
  await waitFor(() => {
    expect(form.getByRole("status")).toHaveTextContent(detail);
  });
  expect(form.queryByRole("alert")).not.toBeInTheDocument();
});

test("a failed record lookup shows an alert instead of a mismatch", async () => {
  mockApi.get
    .mockResolvedValueOnce({ data: transparencyReport })
    .mockRejectedValueOnce(new Error("down"));

  const form = await submitSavedCode(17, transparencyReport.log_head);
  expect(await form.findByRole("alert")).toHaveTextContent("Couldn't check that code. Please try again.");
  expect(form.getByRole("status")).toBeEmptyDOMElement();
});

test("an empty moderation record shows no code or copy button", async () => {
  mockApi.get.mockResolvedValue({
    data: {
      ...transparencyReport,
      actions: 0,
      by_rule: [],
      by_action: [],
      appeals: 0,
      appeals_waiting: 0,
      appeals_overturned: 0,
      appeals_by_same_moderator: 0,
      log_entries: 0,
      log_head: "0".repeat(64),
    },
  });
  render(<TransparencyPage />);

  const section = within(await screen.findByRole("region", { name: "Tamper-evident record" }));
  expect(section.getByText("Records: 0")).toBeInTheDocument();
  expect(section.getByText("No moderation actions yet.")).toBeInTheDocument();
  expect(section.queryByText("Latest code:")).not.toBeInTheDocument();
  expect(section.queryByText("0".repeat(64))).not.toBeInTheDocument();
  expect(section.queryByRole("button", { name: "Copy" })).not.toBeInTheDocument();
});

test("when the API is down, both say so", async () => {
  mockApi.get.mockRejectedValue(new Error("down"));
  await act(async () => { render(<><RulesPage /><TransparencyPage /></>); });
  expect(screen.getAllByRole("alert")).toHaveLength(2);
});
