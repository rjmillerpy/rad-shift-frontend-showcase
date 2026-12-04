import { renderHook } from "@testing-library/react";
import { useInsideAmble } from "@/hooks/useInsideAmble";
import { frameInsideAmble } from "./_insideAmble";

afterEach(() => jest.restoreAllMocks());

describe("useInsideAmble", () => {
  it("is false on its own", () => {
    expect(renderHook(() => useInsideAmble()).result.current).toBe(false);
  });

  it("is true framed by Amble", () => {
    frameInsideAmble();
    expect(renderHook(() => useInsideAmble()).result.current).toBe(true);
  });
});
