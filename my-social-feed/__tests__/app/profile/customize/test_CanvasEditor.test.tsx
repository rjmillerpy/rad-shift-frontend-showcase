/** Writing your own page: load, template, live preview, save and remove. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import CanvasEditor, { PREVIEW_DELAY_MS } from "@/app/profile/customize/CanvasEditor";
import { CANVAS_TEMPLATES } from "@/app/profile/customize/canvasTemplates";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock };

const SAVED = { html: "<h1>hi</h1>", css: "h1{color:red}" };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockApi.get.mockResolvedValue({ data: SAVED });
  mockApi.post.mockImplementation((_url: string, body: { html: string }) =>
    Promise.resolve({ data: { document: `<p>cleaned ${body.html}</p>` } }));
  mockApi.put.mockResolvedValue({ data: {} });
});
afterEach(() => jest.useRealTimers());

async function renderEditor(onSaved = jest.fn()) {
  await act(async () => { render(<CanvasEditor onSaved={onSaved} />); });
  return onSaved;
}
const settle = () => act(async () => { jest.advanceTimersByTime(PREVIEW_DELAY_MS); });
const htmlBox = () => screen.getByLabelText(/^HTML/) as HTMLTextAreaElement;
const previewFrame = () => screen.getByTitle("Your page preview");

test("loads your page and previews the server's cleaned version", async () => {
  await renderEditor();
  expect(htmlBox().value).toBe(SAVED.html);
  expect(screen.getByLabelText(/^CSS/)).toHaveValue(SAVED.css);
  await settle();
  expect(mockApi.post).toHaveBeenLastCalledWith("/profile/me/canvas/preview", SAVED);
  expect(previewFrame()).toHaveAttribute("srcdoc", "<p>cleaned <h1>hi</h1></p>");
  expect(previewFrame().getAttribute("sandbox")).not.toContain("allow-same-origin");
});

test("previews once typing pauses, not on every key", async () => {
  await renderEditor();
  await settle();
  mockApi.post.mockClear();
  fireEvent.change(htmlBox(), { target: { value: "<b>a" } });
  fireEvent.change(htmlBox(), { target: { value: "<b>ab" } });
  await settle();
  expect(mockApi.post).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/\(5 \/ 20,000\)/)).toBeInTheDocument();
});

test("a template fills the boxes, and undo puts yours back", async () => {
  await renderEditor();
  const template = CANVAS_TEMPLATES[1];
  fireEvent.change(screen.getByLabelText(/Start from a template/), { target: { value: template.name } });
  expect(htmlBox().value).toBe(template.html);
  expect(screen.getByRole("status")).toHaveTextContent("Not saved yet.");
  fireEvent.click(screen.getByRole("button", { name: "Undo template" }));
  expect(htmlBox().value).toBe(SAVED.html);
});

test("saves and removes", async () => {
  const onSaved = await renderEditor();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save page" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/canvas", SAVED);
  expect(onSaved).toHaveBeenLastCalledWith(true);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Remove page" })); });
  expect(mockApi.put).toHaveBeenLastCalledWith("/profile/me/canvas", { html: "", css: "" });
  expect(onSaved).toHaveBeenLastCalledWith(false);
  expect(htmlBox().value).toBe("");
  expect(screen.getByRole("status")).toHaveTextContent("Your page is removed.");
});

test("says why a save was refused", async () => {
  mockApi.put.mockRejectedValue({ response: { data: { detail: "Too long" } } });
  const onSaved = await renderEditor();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save page" })); });
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("Too long");
});

test("says when it can't load or preview", async () => {
  mockApi.get.mockRejectedValue(new Error("offline"));
  mockApi.post.mockRejectedValue(new Error("offline"));
  await renderEditor();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't load your page.");
  await settle();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't preview your page.");
});
