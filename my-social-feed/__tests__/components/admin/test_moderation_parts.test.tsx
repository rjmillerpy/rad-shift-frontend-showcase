/** Enforcement requires a rule. Marking a post blackpill only requires a reason. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import ReportCard, { type Report } from "@/components/admin/ReportCard";
import Appeals from "@/components/admin/Appeals";
import BanProposals from "@/components/admin/BanProposals";
import Moderators from "@/components/admin/Moderators";
import { refusal, serve } from "../groups/_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

const report = (extra: Partial<Report> = {}): Report => ({ id: 1, target_type: "post", target_id: 2, preview: "thing", image_url: null, reporter_username: "eve", reason: "bad", unix_timestamp: 1, status: "pending", ...extra });
const onDone = jest.fn();
const show = async (extra: Partial<Report> = {}) => { await act(async () => { render(<ReportCard report={report(extra)} onDone={onDone} />); }); };
const click = async (name: string | RegExp) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };
const fill = () => {
  fireEvent.change(screen.getByLabelText("Rule broken"), { target: { value: "spam" } });
  fireEvent.change(screen.getByLabelText(/^Why/), { target: { value: "ads" } });
};
beforeEach(() => { jest.resetAllMocks(); serve(mockApi.get, {}); mockApi.post.mockResolvedValue({ data: {} }); });

test("a post report offers Mark blackpill with guidance", async () => {
  await show({ target_type: "post", target_id: 2 });
  const button = screen.getByRole("button", { name: "Mark blackpill" });
  expect(button).toHaveAttribute(
    "title",
    "Hide from feeds: a hopeless take on looks, dating or life. Not for people asking for help."
  );
});

test("a user report does not offer Mark blackpill", async () => {
  await show({ target_type: "user", target_id: 5 });
  expect(screen.queryByRole("button", { name: "Mark blackpill" })).toBeNull();
});

test("a report without a post ID does not offer Mark blackpill", async () => {
  await show({ target_type: "post", target_id: null });
  expect(screen.queryByRole("button", { name: "Mark blackpill" })).toBeNull();
});

test("Mark blackpill submits a trimmed reason without a rule and calls onDone", async () => {
  await show({ id: 17, target_type: "post", target_id: 2 });
  await click("Mark blackpill");
  expect(screen.queryByLabelText("Rule broken")).toBeNull();
  expect(screen.getByRole("button", { name: "Mark blackpill" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Why/), {
    target: { value: "  Promotes hopelessness about dating.  " },
  });
  expect(onDone).not.toHaveBeenCalled();
  await click("Mark blackpill");
  expect(mockApi.post).toHaveBeenCalledTimes(1);
  expect(mockApi.post).toHaveBeenCalledWith("/admin/review-report", { report_id: 17,
    action: "mark_blackpill",
    reason: "Promotes hopelessness about dating.",
  });
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("no rule or no reason, no action", async () => {
  await show();
  await click("Remove Post");
  expect(screen.getByRole("button", { name: "Remove Post" })).toBeDisabled();
  fill();
  mockApi.post.mockRejectedValueOnce(refusal("Report already reviewed", 400));
  await click("Remove Post");
  expect(screen.getByRole("alert")).toHaveTextContent("already reviewed");
  await click("Remove Post");
  expect(mockApi.post).toHaveBeenLastCalledWith("/admin/review-report", { report_id: 1, action: "delete_post", rule: "spam", reason: "ads" });
  expect(onDone).toHaveBeenCalledTimes(1);
});

test("suspending asks how long; banning says it needs two", async () => {
  await show();
  await click("Suspend User");
  fill();
  fireEvent.change(screen.getByLabelText(/^Days/), { target: { value: "3" } });
  await click("Suspend User");
  expect(mockApi.post).toHaveBeenCalledWith("/admin/review-report", { report_id: 1, action: "suspend_user", rule: "spam", reason: "ads", days: 3 });
  await click("Cancel");
  await click("Ask to Ban User");
  expect(screen.getByText(/only if a second moderator agrees/)).toBeInTheDocument();
});

// Every kind the server can send (backend app/admin/models.py, ReportTarget). A
// reported DM used to crash the whole page: its kind was missing here.
test.each([
  ["message", "Suspend User"], ["chat_message", "Remove Message"], ["chat_member", "Remove From Chat"], ["chat", "Close Chat"],
  ["chat_bans", "Take Admin Role Away"], ["post", "Remove Post"], ["blog", "Unpublish Blog"], ["profile_picture", "Remove Picture"],
  ["profile_banner", "Remove Banner"], ["profile_canvas", "Remove Layout"], ["story", "Remove Story"],
])("a %s report offers %s", async (target_type, label) => {
  await show({ target_type, reporter_username: null });
  expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
  expect(screen.getByText("RadShift")).toBeInTheDocument();
});

test("a kind this page has never heard of can still be dismissed", async () => {
  await show({ target_type: "hologram" });
  await click("Dismiss");
  expect(mockApi.post).toHaveBeenCalledWith("/admin/review-report", { report_id: 1, action: "dismiss" });
});

test("chat messages open only when asked for", async () => {
  serve(mockApi.get, { "/admin/reports/1/messages": { messages: ">>> ben: garbage" } });
  await show({ target_type: "chat_message", has_messages: true });
  expect(screen.queryByText(/garbage/)).not.toBeInTheDocument();
  await click(/this is logged/);
  expect(screen.getByText(/garbage/)).toBeInTheDocument();
});

test("the one who asked for a ban can\x27t be the one who agrees", async () => {
  const p = { id: 1, username: "dee", rule: "Threats", reason: "x", proposed_by: "boss", mine: true, created_at: 1 };
  serve(mockApi.get, { "/admin/ban-proposals": { proposals: [p, { ...p, id: 2, username: "eve", mine: false }] } });
  await act(async () => { render(<BanProposals />); });
  expect(screen.getAllByText("Agree to the ban")).toHaveLength(1);
  await click("Agree to the ban");
  expect(mockApi.post).toHaveBeenCalledWith("/admin/ban-proposals/2/confirm");
  await click("Withdraw");
  expect(mockApi.post).toHaveBeenLastCalledWith("/admin/ban-proposals/1/reject");
});

test("appeals need an answer, from someone who wasn\x27t involved", async () => {
  const a = { id: 1, username: "dee", what: "Your post was removed", about: "satire", rule: "Spam", reason: "ads", text: "a joke", created_at: 1, can_decide: true };
  serve(mockApi.get, { "/admin/appeals": { appeals: [a, { ...a, id: 2, can_decide: false }] } });
  await act(async () => { render(<Appeals />); });
  expect(screen.getByText(/another moderator has to look/)).toBeInTheDocument();
  expect(screen.getByText("Overturn and undo it")).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "fair" } });
  await click("Overturn and undo it");
  expect(mockApi.post).toHaveBeenCalledWith("/admin/appeals/1", { overturn: true, note: "fair" });
  await click("Keep the decision");
  expect(mockApi.post).toHaveBeenLastCalledWith("/admin/appeals/1", { overturn: false, note: "fair" });
});

test("moderators who keep being overturned stand out", async () => {
  const m = { username: "boss", actions: 9, appeals_decided: 5, overturned: 2, overturned_share: 0.4, needs_review: true };
  serve(mockApi.get, { "/admin/moderators": { moderators: [m, { ...m, username: "kind", appeals_decided: 0, overturned: 0, overturned_share: null, needs_review: false }] } });
  await act(async () => { render(<Moderators />); });
  expect(screen.getAllByText(/needs a review/)).toHaveLength(1);
  expect(screen.getByText(/\(40%\)/)).toBeInTheDocument();
});
