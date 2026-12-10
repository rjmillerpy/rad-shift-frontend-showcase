/** Tests for the sandbox page's colour tables (the shapes are types only). */
import { logColors, riskColors } from "@/app/widgets/[id]/sandbox/sandboxTypes";

test("every telemetry event the quarantine wrapper sends has a colour", () => {
  for (const type of ["fetch", "xhr", "websocket", "warning", "kill_switch", "service_worker"]) {
    expect(logColors[type]).toMatch(/^#[0-9a-f]{6}$/);
  }
});

test("a kill switch shows in the same red as a high risk", () => {
  expect(logColors.kill_switch).toBe(riskColors.high);
  expect(Object.keys(riskColors)).toEqual(["low", "medium", "high"]);
});
