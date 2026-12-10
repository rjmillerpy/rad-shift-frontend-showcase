/** Turning a refused request into a sentence (src/lib/apiError.ts). */
import { errorDetail } from "@/lib/apiError";

const refused = (detail: unknown) => ({ response: { data: { detail } } });

test("a plain reason is shown as it is", () => {
  expect(errorDetail(refused("Banner not found"), "fallback")).toBe("Banner not found");
});

test("validation errors are joined without pydantic's prefix", () => {
  const detail = [{ msg: "Value error, The text colour needs more contrast" }, { msg: "Field required" }];
  expect(errorDetail(refused(detail), "fallback")).toBe("The text colour needs more contrast. Field required");
});

test.each([[new Error("network")], [refused("")], [refused([{ loc: ["x"] }])], [refused(42)], [undefined]])(
  "falls back when there's no readable reason (%#)",
  (error) => expect(errorDetail(error, "Try again.")).toBe("Try again."),
);
