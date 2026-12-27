/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import type { Widget } from "@/types/group";
import WidgetsPanel from "@/components/groups/widgets/WidgetsPanel";
import WidgetCatalog from "@/components/groups/widgets/WidgetCatalog";
import WidgetView from "@/components/groups/widgets/WidgetView";
import ArchivedWidgets from "@/components/groups/widgets/ArchivedWidgets";
import { chatOf, refusal, serve } from "./_fixtures";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const base = "/groups/7/widgets";
const list: Widget = {
  id: 3, kind: "list", name: "supplies", version: 5, updated_by: "ben",
  updated_at: 1797000000, archived_at: null,
  list: { items: [{ id: "a", text: "lanterns", done: false, rev: 2 }] },
};
const note: Widget = {
  ...list, id: 4, name: "plans", kind: "note", list: undefined, note: { text: "west gate" },
};
const tally: Widget = {
  ...list, id: 5, name: "headcount", kind: "tally", list: undefined,
  tally: { counters: [{ id: "x", label: "adults", count: 0 }] },
};

function panel(widgets: Widget[], canManage = true, muted = false) {
  serve(get, { [`${base}?archived=false`]: { widgets, can_manage: canManage } });
  const back = jest.fn();
  render(<WidgetsPanel chat={chatOf({ muted_until: muted ? 9999999999 : null })}
    revision={1} onBack={back} />);
  return back;
}

beforeEach(() => {
  jest.resetAllMocks();
  post.mockResolvedValue({ data: list });
});

test.each([
  ["shared list", "list"], ["tally", "tally"], ["shared note", "note"],
])("the catalog requires a name for %s", async (label, kind) => {
  const added = jest.fn();
  render(<WidgetCatalog chatId={7} onAdded={added} onCancel={jest.fn()} />);
  expect(screen.getByText("add to chat")).toBeDisabled();
  fireEvent.click(screen.getByRole("radio", { name: label }));
  fireEvent.change(screen.getByLabelText("name"), { target: { value: "  saturday  " } });
  fireEvent.click(screen.getByText("add to chat"));
  await waitFor(() => expect(added).toHaveBeenCalledWith(list));
  expect(post).toHaveBeenCalledWith(base, { kind, name: "saturday" });
});

test("a member can edit contents without management controls", async () => {
  const back = panel([list], false);
  const box = await screen.findByRole("checkbox", { name: "lanterns" });
  expect(screen.queryByText("manage widget")).toBeNull();
  expect(screen.queryByText("add a widget")).toBeNull();
  expect(screen.getByText(/last changed by ben/)).toBeTruthy();
  fireEvent.click(box);
  await screen.findByText("saved.");
  expect(post).toHaveBeenCalledWith(`${base}/3/edit`, {
    op: "set_item", item_id: "a", rev: 2, done: true,
  });
  fireEvent.keyDown(box, { key: "Escape" });
  expect(back).toHaveBeenCalled();
});

test("list add, edit and remove use item ids and revisions", async () => {
  panel([list]);
  fireEvent.change(await screen.findByLabelText("add something"), { target: { value: " string " } });
  fireEvent.click(screen.getByText("add item"));
  await waitFor(() => expect(screen.getByLabelText("add something")).toHaveValue(""));
  expect(post).toHaveBeenLastCalledWith(`${base}/3/edit`, { op: "add_item", text: "string" });
  fireEvent.click(screen.getByLabelText("edit lanterns"));
  fireEvent.change(screen.getByLabelText("edit item"), { target: { value: "paper lanterns" } });
  fireEvent.click(screen.getByText("save item"));
  await screen.findByLabelText("edit lanterns");
  expect(post).toHaveBeenLastCalledWith(`${base}/3/edit`, {
    op: "set_item", item_id: "a", rev: 2, text: "paper lanterns",
  });
  fireEvent.click(screen.getByLabelText("remove lanterns"));
  await waitFor(() => expect(post).toHaveBeenLastCalledWith(`${base}/3/edit`, {
    op: "remove_item", item_id: "a",
  }));
});

test("a note conflict shows the server value before explicitly reapplying", async () => {
  const newer = { ...note, version: 6, note: { text: "east gate" } };
  post.mockRejectedValueOnce({ response: { status: 409, data: {
    detail: { message: "Someone changed this first", widget: newer },
  } } }).mockResolvedValueOnce({ data: { ...newer, version: 7, note: { text: "north gate" } } });
  panel([note]);
  fireEvent.change(await screen.findByLabelText("note"), { target: { value: "north gate" } });
  fireEvent.click(screen.getByText("save note"));
  await screen.findByText(/someone changed this first/);
  expect(screen.getByLabelText("note")).toHaveValue("east gate");
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("reapply my change"));
  await screen.findByText("saved.");
  expect(post).toHaveBeenLastCalledWith(`${base}/4/edit`, {
    op: "set_text", text: "north gate", version: 6,
  });
});

test("a list conflict retries against the newer item revision", async () => {
  const newer = { ...list, list: { items: [{ id: "a", text: "lamps", done: false, rev: 8 }] } };
  post.mockRejectedValueOnce({ response: { status: 409, data: { detail: { widget: newer } } } });
  panel([list]);
  fireEvent.click(await screen.findByLabelText("lanterns"));
  await screen.findByLabelText("lamps");
  fireEvent.click(screen.getByText("reapply my change"));
  await screen.findByText("saved.");
  expect(post).toHaveBeenLastCalledWith(`${base}/3/edit`, {
    op: "set_item", item_id: "a", rev: 8, done: true,
  });
});

test("tally respects the lower limit and sends a signed bump", async () => {
  post.mockResolvedValue({ data: tally });
  panel([tally]);
  expect(await screen.findByLabelText("decrease adults")).toBeDisabled();
  fireEvent.click(screen.getByLabelText("increase adults"));
  await screen.findByText("saved.");
  expect(post).toHaveBeenCalledWith(`${base}/5/edit`, { op: "bump", counter_id: "x", by: 1 });
});

test("read-only members can still read a note", () => {
  render(<WidgetView widget={note} chatId={7} canManage={false} canEdit={false}
    onUpdate={jest.fn()} onRemove={jest.fn()} />);
  expect(screen.getByLabelText("note")).toHaveAttribute("readonly");
  expect(screen.queryByText("save note")).toBeNull();
});

test("rename and archive require manager controls and explicit removal confirmation", async () => {
  (api.patch as jest.Mock).mockResolvedValue({ data: { ...list, name: "saturday" } });
  (api.delete as jest.Mock).mockResolvedValue({ data: { ok: true } });
  panel([list]);
  fireEvent.click(await screen.findByText("manage widget"));
  fireEvent.change(screen.getByLabelText("widget name"), { target: { value: "saturday" } });
  fireEvent.click(screen.getByText("rename"));
  await screen.findByText("renamed.");
  expect(api.patch).toHaveBeenCalledWith(`${base}/3`, { name: "saturday" });
  fireEvent.click(screen.getByText("remove widget"));
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("confirm removal"));
  await screen.findByText("no widgets here yet.");
  expect(api.delete).toHaveBeenCalledWith(`${base}/3`);
});

test("archived widgets restore and remain visible after a refused restore", async () => {
  serve(get, { [`${base}?archived=true`]: { widgets: [list], can_manage: true } });
  post.mockRejectedValueOnce(refusal("Too many widgets"));
  render(<ArchivedWidgets chatId={7} />);
  fireEvent.click(await screen.findByLabelText("restore supplies"));
  await screen.findByText("too many widgets");
  fireEvent.click(screen.getByLabelText("restore supplies"));
  await screen.findByText("supplies restored.");
  expect(post).toHaveBeenLastCalledWith(`${base}/3/restore`);
  expect(screen.queryByLabelText("restore supplies")).toBeNull();
});
