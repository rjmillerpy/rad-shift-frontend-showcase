"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Acronyms from "@/components/Acronyms";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import QuickActionMenu from "@/app/bubbles/QuickActionMenu";
import type { Post } from "@/types/post";
import { AI_TAG, isAiLabelled } from "@/components/feedMode/postSafety";
import TitleBar from "./TitleBar";
import Ribbon from "./Ribbon";
import FormulaBar from "./FormulaBar";
import ColumnHeaders from "./ColumnHeaders";
import ColumnResizeOverlays from "./ColumnResizeOverlays";
import PostRow from "./PostRow";
import EmptyRow from "./EmptyRow";
import SheetTabs from "./SheetTabs";
import StatusBar from "./StatusBar";
import {
  COLUMN_KEYS,
  type ColumnKey,
  type SheetKey,
  type SortKey,
  type TypeFilter,
} from "./types";
import { useLedgerData } from "./useLedgerData";
import { useCellSelection } from "./useCellSelection";
import { useGridResize } from "./useGridResize";
import { useLedgerEditing, cellRawValue } from "./useLedgerEditing";
import { useLedgerActions } from "./useLedgerActions";
import {
  EMPTY_ROW_COUNT,
  FONT_FAMILY,
  LEDGER_LOAD_MORE_STEP,
  ZOOM_DEFAULT_PCT,
  ZOOM_MIN_PCT,
  ZOOM_MAX_PCT,
} from "./constants";
import styles from "./ledger.module.css";

const PHONE_COLUMNS: readonly ColumnKey[] = ["A", "B"];
const PHONE_QUERY = "(max-width: 720px)";

export default function LedgerPage() {
  const { token } = useAuth();

  const [sheet, setSheet] = useState<SheetKey>("algo");
  const [sort, setSort] = useState<SortKey>("recent");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [zoomPct, setZoomPct] = useState(ZOOM_DEFAULT_PCT);
  const [compact, setCompact] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    post: Post;
    x: number;
    y: number;
  } | null>(null);
  const [funToast, setFunToast] = useState<string | null>(null);
  const [toastHovered, setToastHovered] = useState(false);
  const [toastFocused, setToastFocused] = useState(false);
  const reducedMotion = useReducedMotion();

  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const {
    rows, loading, totalLikes, totalAvailable, hasMore, loadMore, refresh,
  } = useLedgerData({ sheet, sort, typeFilter, search, token });

  const {
    getColWidth: originalWidth,
    getRowHeight,
    startColResize,
    startRowResize,
  } = useGridResize();

  const getColWidth = useCallback(
    (letter: string) => Math.max(44, originalWidth(letter)),
    [originalWidth],
  );

  const {
    editing, editDraft, setEditDraft,
    getEdit, startEdit, commitEdit, cancelEdit,
  } = useLedgerEditing({
    rows,
    resetKey: JSON.stringify([sheet, sort, typeFilter, search]),
  });

  useEffect(() => {
    const media = window.matchMedia?.(PHONE_QUERY);

    if (!media) {
      const update = () => setCompact(window.innerWidth <= 720);
      update();
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const update = () => setCompact(media.matches);
    update();

    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }

    media.addListener?.(update);
    return () => media.removeListener?.(update);
  }, []);

  useEffect(() => {
    if (!funToast || toastHovered || toastFocused) return;
    const timer = window.setTimeout(() => setFunToast(null), 2000);
    return () => window.clearTimeout(timer);
  }, [funToast, toastHovered, toastFocused]);

  const focusSearch = useCallback(() => searchRef.current?.focus(), []);
  const editSelectedRef = useRef<(index: number) => void>(() => undefined);

  const editSelectedCell = useCallback((index: number) => {
    editSelectedRef.current(index);
  }, []);

  const { selection, selectCell } = useCellSelection({
    rowCount: rows.length,
    onOpenRow: editSelectedCell,
    onFocusSearch: focusSearch,
    visibleColumns: compact ? PHONE_COLUMNS : COLUMN_KEYS,
  });

  const beginEdit = useCallback((rowIndex: number, col: string) => {
    const row = rows[rowIndex];
    if (row && col === "B" && (
      row.post.content_warning || row.post.automated || isAiLabelled(row.post)
    )) {
      setFunToast("Labelled post previews are read-only. Open the post to read it.");
      return;
    }
    if (row?.post.content_warning && col === "E") return;
    startEdit(rowIndex, col);
  }, [rows, startEdit]);

  useEffect(() => {
    editSelectedRef.current = (rowIndex) => beginEdit(rowIndex, selection.col);
  }, [beginEdit, selection.col]);

  useEffect(() => {
    const viewport = scrollRef.current;
    const cell = viewport?.querySelector<HTMLElement>(
      `[data-testid="ledger-cell-${selection.row}-${selection.col}"]`,
    );
    if (!cell || !viewport) return;

    const box = cell.getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    const top = bounds.top + 30;

    if (box.top < top) viewport.scrollTop += box.top - top;
    else if (box.bottom > bounds.bottom) {
      viewport.scrollTop += box.bottom - bounds.bottom;
    }

    if (!compact) {
      if (box.left < bounds.left) viewport.scrollLeft += box.left - bounds.left;
      else if (box.right > bounds.right) {
        viewport.scrollLeft += box.right - bounds.right;
      }
    }
  }, [selection, compact]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      scrollRef.current.scrollLeft = 0;
    }
  }, [sheet, sort, typeFilter, search, compact]);

  const selectedRow = rows[selection.row];
  const selectedRowNumber = selectedRow ? selection.row + 1 : 0;
  const isEditingSelected =
    editing?.row === selection.row && editing.col === selection.col;

  const formulaText =
    selectedRow?.post.content_warning && selection.col === "E"
      ? "—"
      : isEditingSelected
        ? editDraft
        : getEdit(selection.row, selection.col) ??
          cellRawValue(selectedRow, selection.col);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);
  const handleQuickAction = useLedgerActions(closeContextMenu);

  const openContextMenu = useCallback((rowIndex: number, x: number, y: number) => {
    const row = rows[rowIndex];
    if (row) setContextMenu({ post: row.post, x, y });
  }, [rows]);

  const handleZoomChange = useCallback((value: number) => {
    setZoomPct(Math.max(ZOOM_MIN_PCT, Math.min(ZOOM_MAX_PCT, value)));
  }, []);

  const toast = funToast && (
    <motion.div
      key="ledger-fun-toast"
      role="status"
      aria-live="polite"
      data-testid="ledger-fun-toast"
      className={styles.toast}
      tabIndex={0}
      onMouseEnter={() => setToastHovered(true)}
      onMouseLeave={() => setToastHovered(false)}
      onFocus={() => setToastFocused(true)}
      onBlur={() => setToastFocused(false)}
      initial={reducedMotion ? false : { opacity: 0, y: 4 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      exit={reducedMotion ? undefined : {
        opacity: 0,
        transition: { duration: 0.14, ease: "easeOut" },
      }}
    >
      {funToast.split(/(OneDrive)/).map((part, index) => (index % 2 === 1
        ? <span key={index} className="keep-case">{part}</span>
        : <Acronyms key={index} text={part} />))}
    </motion.div>
  );

  return (
    <div
      data-testid="ledger-page"
      className={styles.workbook}
      style={{ fontFamily: FONT_FAMILY }}
    >
      <TitleBar />

      <Ribbon
        ref={searchRef}
        search={search}
        onSearchChange={setSearch}
        sort={sort}
        onSortChange={setSort}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        loading={loading}
        onRefresh={refresh}
        onFunAction={setFunToast}
      />

      <div className={styles.formula}>
        <FormulaBar
          coord={selection}
          rowNumber={selectedRowNumber}
          cellText={formulaText}
        />
        {selectedRow ? (
          <Link
            href={`/post/${selectedRow.post.id}`}
            className={styles.openPost}
            data-testid="ledger-open-post"
          >
            Open post
          </Link>
        ) : (
          <button type="button" className={styles.openPost} disabled>
            Open post
          </button>
        )}
      </div>

      {compact && selectedRow && (
        <div className={styles.selectionInfo}>
          <span>Row {selectedRowNumber}</span>
          <span>♥ {selectedRow.displayLikes}</span>
          <span>↻ {selectedRow.displayReposts}</span>
          <span>{selectedRow.displayWhen}</span>
          {isAiLabelled(selectedRow.post) && <span className="keep-case">{AI_TAG}</span>}
          {selectedRow.post.automated && <span>Automated</span>}
        </div>
      )}

      <div
        ref={scrollRef}
        className={styles.viewport}
        role="region"
        aria-label="Workbook cells"
        tabIndex={0}
        style={{ fontSize: (13 * zoomPct) / ZOOM_DEFAULT_PCT }}
      >
        <div className={styles.grid}>
          <ColumnHeaders getColWidth={getColWidth} />

          {!rows.length && !loading && (
            <div data-testid="ledger-empty" className={styles.empty}>
              No posts to display.
            </div>
          )}

          {rows.map((row, index) => (
            <PostRow
              key={row.post.id}
              row={row}
              rowIndex={index}
              rowNumber={index + 1}
              selected={index === selection.row}
              selectedCol={selection.col}
              height={Math.max(44, getRowHeight(index))}
              editingCol={editing?.row === index ? editing.col : null}
              editDraft={editDraft}
              getEdit={getEdit}
              getColWidth={getColWidth}
              onRowResizeStart={startRowResize}
              onSelectCell={selectCell}
              onStartEdit={beginEdit}
              onChangeEdit={setEditDraft}
              onCommitEdit={commitEdit}
              onCancelEdit={cancelEdit}
              onContextMenu={openContextMenu}
            />
          ))}

          {Array.from({ length: EMPTY_ROW_COUNT }, (_, index) => {
            const emptyIndex = rows.length + index;

            return (
              <EmptyRow
                key={`empty-${emptyIndex}`}
                rowIndex={emptyIndex}
                rowNumber={emptyIndex + 1}
                height={Math.max(44, getRowHeight(emptyIndex))}
                editingCol={editing?.row === emptyIndex ? editing.col : null}
                editDraft={editDraft}
                getEdit={getEdit}
                getColWidth={getColWidth}
                onRowResizeStart={startRowResize}
                onStartEdit={beginEdit}
                onChangeEdit={setEditDraft}
                onCommitEdit={commitEdit}
                onCancelEdit={cancelEdit}
              />
            );
          })}

          <ColumnResizeOverlays
            getColWidth={getColWidth}
            onColResizeStart={startColResize}
          />
        </div>
      </div>

      {hasMore && (
        <div className={styles.pagination}>
          <button
            type="button"
            data-testid="ledger-load-more"
            onClick={loadMore}
          >
            Load {Math.min(LEDGER_LOAD_MORE_STEP, totalAvailable - rows.length)} more rows
            {" "}({rows.length} of {totalAvailable})
          </button>
        </div>
      )}

      <SheetTabs active={sheet} onChange={setSheet} />

      <StatusBar
        loading={loading}
        rowCount={rows.length}
        selectedRowNumber={selectedRowNumber}
        totalLikes={totalLikes}
        zoomPct={zoomPct}
        onZoomChange={handleZoomChange}
      />

      {contextMenu && (
        <QuickActionMenu
          post={contextMenu.post}
          x={contextMenu.x}
          y={contextMenu.y}
          onAction={handleQuickAction}
          onClose={closeContextMenu}
        />
      )}

      {reducedMotion ? toast : (
        <AnimatePresence
          onExitComplete={() => {
            setToastHovered(false);
            setToastFocused(false);
          }}
        >
          {toast}
        </AnimatePresence>
      )}
    </div>
  );
}
