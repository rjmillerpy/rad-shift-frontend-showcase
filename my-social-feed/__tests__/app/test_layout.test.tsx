import React from "react";
import { render } from "@testing-library/react";

jest.mock("next/font/google", () => ({
  DM_Sans: () => ({ variable: "--font-dm-sans" }),
  Orbitron: () => ({ variable: "--font-orbitron" }),
  Audiowide: () => ({ variable: "--font-audiowide" }),
  // next/jest maps next/font/google and next/font/local to one module: this
  // is the local font (Neuropol).
  __esModule: true,
  default: () => ({ variable: "--font-neuropol" }),
}));

// The app shell needs Next's router; it has its own tests (test_AppShell).
jest.mock("@/components/softtouch/AppShell", () => ({ __esModule: true, default: () => null }));

import RootLayout from "@/app/layout";

describe("RootLayout", () => {
  it("renders children", () => {
    // RootLayout renders <html> and <body> which jsdom merges with the
    // existing document. We verify children appear in the document body.
    render(<RootLayout><p>Child content</p></RootLayout>);
    expect(document.body.textContent).toContain("Child content");
  });

  it("has html and body tags", () => {
    render(<RootLayout><p>Test</p></RootLayout>);
    // Verify the document has html and body elements (RootLayout provides them)
    expect(document.querySelector("html")).toBeTruthy();
    expect(document.querySelector("body")).toBeTruthy();
    // Verify the body has the antialiased class from the layout
    expect(document.body.className).toContain("antialiased");
  });
});
