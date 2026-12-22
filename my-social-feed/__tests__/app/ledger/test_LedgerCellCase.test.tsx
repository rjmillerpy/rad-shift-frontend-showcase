import React from "react";
import { render, screen } from "@testing-library/react";
import { LedgerCell } from "@/app/ledger/LedgerCells";
import { buildLedgerRow } from "@/app/ledger/useLedgerData";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

function showCell(content: string) {
  render(
    <LedgerCell
      testId="ledger-case-cell"
      width={400}
      height={24}
      content={content}
      isEditing={false}
      editDraft=""
      onStartEdit={jest.fn()}
      onChangeEdit={jest.fn()}
      onCommitEdit={jest.fn()}
      onCancelEdit={jest.fn()}
    />,
  );
}

const post: Post = {
  id: 1,
  username: "BookWorm",
  text: "Hidden Words",
  content_warning: "Gore",
  unix_timestamp: 1700000000,
  likes: 0,
  reposts: 0,
  shares: 0,
  saves: 0,
  laughs: 0,
};

describe("Ledger cell case", () => {
  it("renders a lower-case warning prefix inside the keep-case cell", () => {
    showCell(buildLedgerRow(post).displayText);
    expect(screen.getByText("content warning: Gore")).toHaveClass("keep-case");
    expect(screen.queryByText(/Hidden Words/)).not.toBeInTheDocument();
  });

  it("retains the original case of an open post", () => {
    showCell(buildLedgerRow({
      ...post,
      content_warning: null,
      text: "Hello World",
    }).displayText);

    expect(screen.getByText("Hello World")).toHaveClass("keep-case");
  });
});
