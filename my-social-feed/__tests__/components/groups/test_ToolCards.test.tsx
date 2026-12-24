/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import type { ChatMessage, ChatEvent, ChatPoll } from "@/types/group";
import { EventCard, PollCard } from "@/components/groups/ToolCards";
import { calendar, unix } from "@/components/groups/eventTime";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { put: jest.fn() } }));

jest.mock("@/components/groups/eventTime", () => ({
  ...jest.requireActual("@/components/groups/eventTime"),
  localZone: () => "UTC",
}));

const props = {
  chatId: 7, message: { id: 8, mine: false, text: "which route?" } as ChatMessage,
  onChanged: jest.fn(),
};
const poll: ChatPoll = {
  options: ["canal", "park"], my_choice: 0, closed: false,
  cancelled: false, closes_at: 1893456000, totals: [17, 17],
};
const event: ChatEvent = {
  title: "walk, talk", location: "gate; west\npark", time_zone: "America/Chicago",
  starts_at: 1798304400, ends_at: 1798309800, my_answer: "maybe",
  reconfirm: false, cancelled: false, over: false, changed_at: null,
  change_note: null, host_totals: { going: 6, maybe: 3 },
};

beforeEach(() => {
  jest.clearAllMocks();
  (api.put as jest.Mock).mockResolvedValue({});
});

test("no totals until closed, even with unexpected data", () => {
  const view = render(<PollCard {...props} poll={poll} />);
  expect(screen.queryByText("17")).toBeNull();
  expect(screen.queryByText(/34 votes/)).toBeNull();
  view.rerender(<PollCard {...props} poll={{ ...poll, closed: true }} />);
  expect(screen.getAllByText("17")).toHaveLength(2);
  expect(screen.getByText("tie")).toBeTruthy();
  view.rerender(<PollCard {...props} poll={{ ...poll, closed: true, cancelled: true }} />);
  expect(screen.queryByText("17")).toBeNull();
});

test("change a saved ballot and take it back", async () => {
  render(<PollCard {...props} poll={poll} />);
  fireEvent.click(screen.getByText("change vote"));
  fireEvent.click(screen.getByRole("radio", { name: "park" }));
  expect(api.put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("vote"));
  await screen.findByText("your vote · park");
  expect(api.put).toHaveBeenCalledWith("/groups/7/polls/8/ballot", { choice: 1 });
  fireEvent.click(screen.getByText("take it back"));
  await screen.findByRole("radio", { name: "canal" });
  expect(api.put).toHaveBeenLastCalledWith("/groups/7/polls/8/ballot", { choice: null });
});

test("clear an rsvp", async () => {
  render(<EventCard {...props} event={event} />);
  fireEvent.click(screen.getByText("clear answer"));
  await waitFor(() => expect(screen.queryByText("clear answer")).toBeNull());
  expect(api.put).toHaveBeenCalledWith("/groups/7/events/8/rsvp", { answer: null });
});

test("omit host time when different zones have the same local start", () => {
  render(<EventCard {...props} event={{ ...event, time_zone: "Europe/London" }} />);
  expect(screen.getByText("your time · UTC")).toBeTruthy();
  expect(screen.queryByText(/host’s time:/)).toBeNull();
});

test("show a compact host range when daylight saving changes the local start", () => {
  const summer = {
    ...event,
    time_zone: "Europe/London",
    starts_at: Date.parse("2026-06-25T15:01:00Z") / 1000,
    ends_at: Date.parse("2026-06-25T16:01:00Z") / 1000,
  };
  render(<EventCard {...props} event={summer} />);
  expect(screen.getByText("host’s time: thu, 4:01 – 5:01 pm · Europe/London")).toBeTruthy();
});

test("include both host dates when the event crosses midnight", () => {
  const overnight = {
    ...event,
    time_zone: "Europe/London",
    starts_at: Date.parse("2026-06-25T22:00:00Z") / 1000,
    ends_at: Date.parse("2026-06-26T00:00:00Z") / 1000,
  };
  render(<EventCard {...props} event={overnight} />);
  expect(screen.getByText(
    "host’s time: thu, jun 25, 11:00 pm – fri, jun 26, 1:00 am · Europe/London"
  )).toBeTruthy();
});

test("keep both meridiems when the host range crosses noon", () => {
  render(<EventCard {...props} event={event} />);
  expect(screen.getByText(
    "host’s time: sat, 11:00 am – 12:30 pm · America/Chicago"
  )).toBeTruthy();
});

test("reconfirm the same answer after a change", async () => {
  render(<EventCard {...props} event={{ ...event, reconfirm: true }} />);
  expect(screen.getByText("this changed: check your answer")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "maybe" }));
  await waitFor(() => expect(screen.queryByText(/check your answer/)).toBeNull());
  expect(api.put).toHaveBeenCalledWith("/groups/7/events/8/rsvp", { answer: "maybe" });
});

test("only the host sees supplied totals", () => {
  const host = { ...props.message, mine: true };
  const view = render(<EventCard {...props} event={event} />);
  expect(screen.queryByText("6")).toBeNull();
  view.rerender(<EventCard {...props} message={host} event={{ ...event, host_totals: null }} />);
  expect(screen.queryByText("rough headcount")).toBeNull();
  view.rerender(<EventCard {...props} message={host} event={event} />);
  expect(screen.getByText("6")).toBeTruthy();
  expect(screen.getByText("3")).toBeTruthy();
});

test("calendar uses UTC, escaped text and CRLF", () => {
  const file = calendar(8, event);
  expect(file).toContain("DTSTART:20261226T170000Z\r\nDTEND:20261226T183000Z\r\n");
  expect(file).toContain("SUMMARY:walk\\, talk\r\nLOCATION:gate\\; west\\npark\r\n");
  expect(file.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
  expect(file).not.toMatch(/ATTENDEE|VALARM|maybe/);
});

test("resolve host wall time and reject the spring gap", () => {
  expect(unix("2026-12-26T11:00", event.time_zone)).toBe(event.starts_at);
  expect(unix("2026-03-08T02:30", event.time_zone)).toBeNaN();
});
