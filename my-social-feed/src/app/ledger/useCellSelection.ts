"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { COLUMN_KEYS, type CellCoord, type ColumnKey } from "./types";
import { SEARCH_FOCUS_KEY } from "./constants";

type Options = {
  rowCount: number;
  onOpenRow: (rowIndex: number) => void;
  onFocusSearch: () => void;
  visibleColumns?: readonly ColumnKey[];
};

function clampRow(next: number, total: number): number {
  return Math.max(0, Math.min(next, total - 1));
}

export function useCellSelection({
  rowCount,
  onOpenRow,
  onFocusSearch,
  visibleColumns = COLUMN_KEYS,
}: Options) {
  const [selection, setSelection] = useState<CellCoord>({ row: 0, col: "A" });
  const selectionRef = useRef<CellCoord>({ row: 0, col: "A" });

  const selectCell = useCallback((row: number, col: ColumnKey) => {
    const next = {
      row: clampRow(row, rowCount),
      col: visibleColumns.includes(col) ? col : visibleColumns[0] ?? "A",
    };
    selectionRef.current = next;
    setSelection(next);
  }, [rowCount, visibleColumns]);

  useEffect(() => {
    const current = selectionRef.current;
    selectCell(current.row, current.col);
  }, [selectCell]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

      if (
        event.target instanceof Element &&
        event.target.closest(
          "input,textarea,select,button,a,summary,[contenteditable=true],[role=dialog]",
        )
      ) return;

      if (event.key === SEARCH_FOCUS_KEY) {
        event.preventDefault();
        onFocusSearch();
        return;
      }

      if (!rowCount) return;

      const { row, col } = selectionRef.current;
      const index = visibleColumns.indexOf(col);

      switch (event.key) {
        case "ArrowDown":
          selectCell(row + 1, col);
          break;
        case "ArrowUp":
          selectCell(row - 1, col);
          break;
        case "ArrowRight":
          selectCell(row, visibleColumns[index + 1] ?? col);
          break;
        case "ArrowLeft":
          selectCell(row, visibleColumns[index - 1] ?? col);
          break;
        case "Enter":
          onOpenRow(row);
          break;
        default:
          return;
      }

      event.preventDefault();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [rowCount, onOpenRow, onFocusSearch, selectCell, visibleColumns]);

  return { selection, selectCell };
}
