import { render } from "@testing-library/react";
import { SAMPLE_SHEET_HREF, SAMPLE_SHEET_ID, ensureSampleSheet, useSampleSheet } from "@/lib/softtouch/sampleSheet";

function Swatches() {
  useSampleSheet();
  return null;
}

afterEach(() => document.getElementById(SAMPLE_SHEET_ID)?.remove());

describe("the material swatch stylesheet", () => {
  it("is not on the page until something shows swatches", () => {
    expect(document.getElementById(SAMPLE_SHEET_ID)).toBeNull();
  });

  it("is added once, however many switchers appear", () => {
    render(<><Swatches /><Swatches /></>);
    ensureSampleSheet();
    const links = document.querySelectorAll(`link[href="${SAMPLE_SHEET_HREF}"]`);
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("rel", "stylesheet");
  });
});
