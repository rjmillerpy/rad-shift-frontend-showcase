"use client";

import { memo, type CSSProperties, type MouseEvent } from "react";
import { COLUMN_KEYS, type ColumnKey, type LedgerRow } from "./types";
import { EXCEL, MEDIA_TYPE_ICON, PADDING_COLUMNS } from "./constants";
import { LedgerCell, RowNumberCell } from "./LedgerCells";
import RowResizeOverlay from "./RowResizeOverlay";
import styles from "./ledger.module.css";

type Props = {
  row: LedgerRow;
  rowIndex: number;
  rowNumber: number;
  selected: boolean;
  selectedCol: ColumnKey;
  height: number;
  editingCol: string | null;
  editDraft: string;
  getEdit: (rowIndex: number, col: string) => string | undefined;
  getColWidth: (letter: string) => number;
  onRowResizeStart: (rowIndex: number, e: MouseEvent) => void;
  onSelectCell: (rowIndex: number, col: ColumnKey) => void;
  onStartEdit: (rowIndex: number, col: string) => void;
  onChangeEdit: (value: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onContextMenu: (rowIndex: number, clientX: number, clientY: number) => void;
};

function contentForColumn(row: LedgerRow, col: ColumnKey): string {
  switch (col) {
    case "A": return row.displayName;
    case "B": return row.displayText;
    case "C": return row.displayLikes.toLocaleString();
    case "D": return row.displayReposts.toLocaleString();
    case "E": return row.post.content_warning ? "—" : MEDIA_TYPE_ICON[row.mediaKind] ?? "?";
    case "F": return row.displayWhen;
  }
}

const COLUMN_ALIGN: Record<ColumnKey, CSSProperties["textAlign"]> = {
  A: "left",
  B: "left",
  C: "right",
  D: "right",
  E: "center",
  F: "right",
};

function PostRow({
  row, rowIndex, rowNumber, selected, selectedCol, height,
  editingCol, editDraft, getEdit, getColWidth,
  onRowResizeStart, onSelectCell, onStartEdit,
  onChangeEdit, onCommitEdit, onCancelEdit, onContextMenu,
}: Props) {
  return (
    <div
      data-testid={`ledger-row-${rowIndex}`}
      className={styles.postRow}
      onContextMenu={(event) => {
        event.preventDefault();
        onContextMenu(rowIndex, event.clientX, event.clientY);
      }}
      style={{
        display: "flex",
        height,
        background: selected
          ? EXCEL.selectedRow
          : rowIndex % 2 === 0 ? EXCEL.rowWhite : EXCEL.rowBand,
        position: "relative",
      }}
    >
      <RowNumberCell rowNumber={rowNumber} height={height} />

      {COLUMN_KEYS.map((col) => {
        const saved = getEdit(rowIndex, col);
        const value = saved ?? contentForColumn(row, col);

        return (
          <LedgerCell
            key={col}
            testId={`ledger-cell-${rowIndex}-${col}`}
            width={getColWidth(col)}
            height={height}
            align={COLUMN_ALIGN[col]}
            outlined={selected && selectedCol === col}
            content={
              col === "B" ? (
                <span className={styles.cellCopy}>
                  {row.post.automated && (
                    <strong className={styles.automated}>[Automated] </strong>
                  )}
                  {value}
                </span>
              ) : value
            }
            isEditing={editingCol === col}
            editDraft={editDraft}
            onClick={() => onSelectCell(rowIndex, col)}
            onStartEdit={() => {
              onSelectCell(rowIndex, col);
              onStartEdit(rowIndex, col);
            }}
            onChangeEdit={onChangeEdit}
            onCommitEdit={onCommitEdit}
            onCancelEdit={onCancelEdit}
          />
        );
      })}

      {PADDING_COLUMNS.map((col) => (
        <LedgerCell
          key={col}
          testId={`ledger-pad-${rowIndex}-${col}`}
          width={getColWidth(col)}
          height={height}
          content={getEdit(rowIndex, col) ?? ""}
          isEditing={editingCol === col}
          editDraft={editDraft}
          onClick={() => onSelectCell(rowIndex, "A")}
          onStartEdit={() => onStartEdit(rowIndex, col)}
          onChangeEdit={onChangeEdit}
          onCommitEdit={onCommitEdit}
          onCancelEdit={onCancelEdit}
        />
      ))}

      <RowResizeOverlay rowIndex={rowIndex} onResizeStart={onRowResizeStart} />
    </div>
  );
}

export default memo(PostRow);
