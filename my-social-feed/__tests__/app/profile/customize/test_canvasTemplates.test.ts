/** Starter pages: only what survives the server's cleaner, within its limits. */
import { CANVAS_TEMPLATES } from "@/app/profile/customize/canvasTemplates";
import { CANVAS_MAX_CHARS } from "@/app/profile/customize/CanvasEditor";

test.each(CANVAS_TEMPLATES.map((t) => [t.name, t]))("%s is plain HTML and CSS", (_, template) => {
  expect(template.html).not.toMatch(/<script|<style|<form|<iframe|\son\w+=/i);
  expect(template.css).not.toMatch(/url\(|@import|</i);
  expect(template.html.length).toBeLessThanOrEqual(CANVAS_MAX_CHARS);
  expect(template.css.length).toBeLessThanOrEqual(CANVAS_MAX_CHARS);
});

test("every template has its own name", () => {
  expect(new Set(CANVAS_TEMPLATES.map((t) => t.name)).size).toBe(CANVAS_TEMPLATES.length);
});
