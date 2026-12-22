"use client";

import Acronyms from "@/components/Acronyms";
import { forwardRef, useId, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { SORT_KEYS, TYPE_FILTERS, type SortKey, type TypeFilter } from "./types";
import {
  RIBBON_TABS,
  SORT_LABELS,
  TYPE_FILTER_LABELS,
  type RibbonTab,
} from "./constants";
import { TAB_TOOLBAR_GROUPS } from "./toolbarTabs";
import styles from "./ledger.module.css";

type Props = {
  search: string;
  onSearchChange: (v: string) => void;
  sort: SortKey;
  onSortChange: (v: SortKey) => void;
  typeFilter: TypeFilter;
  onTypeFilterChange: (v: TypeFilter) => void;
  loading: boolean;
  onRefresh: () => void;
  onFunAction: (message: string) => void;
};

const Ribbon = forwardRef<HTMLInputElement, Props>(function Ribbon(
  {
    search, onSearchChange, sort, onSortChange,
    typeFilter, onTypeFilterChange, loading, onRefresh, onFunAction,
  },
  searchRef,
) {
  const [activeTab, setActiveTab] = useState<RibbonTab>("Home");
  const reducedMotion = useReducedMotion();
  const markerId = useId();

  return (
    <div data-testid="ledger-ribbon" className={styles.ribbon}>
      <div className={styles.filters}>
        <label className={styles.search}>
          <span>Search</span>
          <input
            ref={searchRef}
            data-testid="ledger-search"
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Find in workbook"
            aria-label="Find in workbook"
          />
        </label>

        <label className={styles.sort}>
          <span>Sort</span>
          <select
            data-testid="ledger-sort"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortKey)}
          >
            {SORT_KEYS.map((key) => (
              <option key={key} value={key}>{SORT_LABELS[key]}</option>
            ))}
          </select>
        </label>

        <label className={styles.type}>
          <span>Type</span>
          <select
            data-testid="ledger-type"
            value={typeFilter}
            onChange={(event) => onTypeFilterChange(event.target.value as TypeFilter)}
          >
            {TYPE_FILTERS.map((key) => (
              <option key={key} value={key}>{TYPE_FILTER_LABELS[key]}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={styles.refresh}
          data-testid="ledger-refresh"
          onClick={onRefresh}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <details className={styles.tools}>
        <summary>Ribbon tools</summary>
        <div data-testid="ledger-ribbon-tabs" className={styles.ribbonTabs}>
          {RIBBON_TABS.map((tab) => (
            <button
              type="button"
              key={tab}
              data-testid={`ledger-tab-${tab.toLowerCase()}`}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              style={{ position: "relative" }}
            >
              {activeTab === tab && !reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  layoutId={markerId}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  style={{
                    position: "absolute",
                    inset: "auto 0 0",
                    height: 2,
                    background: "currentColor",
                    pointerEvents: "none",
                  }}
                />
              )}
              {tab}
            </button>
          ))}
        </div>

        <div style={{ position: "relative" }}>
          {reducedMotion ? (
            <Toolbar key={activeTab} tab={activeTab} onFunAction={onFunAction} />
          ) : (
            <AnimatePresence initial={false}>
              <Toolbar key={activeTab} tab={activeTab} onFunAction={onFunAction} />
            </AnimatePresence>
          )}
        </div>
      </details>
    </div>
  );
});

function Toolbar({
  tab,
  onFunAction,
}: Pick<Props, "onFunAction"> & { tab: RibbonTab }) {
  const reducedMotion = useReducedMotion();
  const isPresent = useIsPresent();

  return (
    <motion.div
      data-testid={isPresent ? `ledger-toolbar-${tab.toLowerCase()}` : undefined}
      className={styles.toolbar}
      inert={!isPresent}
      aria-hidden={isPresent ? undefined : true}
      style={isPresent ? undefined : { position: "absolute", inset: "0 0 auto" }}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={reducedMotion ? undefined : { opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: 0.12, ease: "easeOut" }}
    >
      {TAB_TOOLBAR_GROUPS[tab].map((group) => (
        <div
          key={group.title}
          className={styles.group}
          data-testid={isPresent ? `ledger-group-${group.title.toLowerCase()}` : undefined}
        >
          <div>
            {group.buttons.map((button) => (
              <button
                key={button.key}
                type="button"
                data-testid={isPresent ? `ledger-fun-${button.key}` : undefined}
                title={button.title}
                style={{ fontWeight: button.bold ? 700 : 400 }}
                onClick={() => onFunAction(
                  button.key === "save" || button.key === "saveas"
                    ? "Changes aren't saved"
                    : button.toast,
                )}
              >
                {/^\p{L}\p{M}*$/u.test(button.label)
                  ? <span className="keep-case">{button.label}</span>
                  : <Acronyms text={button.label} />}
              </button>
            ))}
          </div>
          <span>{group.title}</span>
        </div>
      ))}
    </motion.div>
  );
}

export default Ribbon;
