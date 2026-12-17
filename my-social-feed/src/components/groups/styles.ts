import type { CSSProperties } from "react";

export const quiet: CSSProperties = { color: "#555", fontSize: 13 };
export const linkButton: CSSProperties = {
  background: "none", border: "none", padding: "2px 4px", color: "#1d4f91", fontSize: 13, cursor: "pointer", textDecoration: "underline",
};
export const card: CSSProperties = { border: "1px solid #ddd", borderRadius: 10, padding: 12, margin: "8px 0", background: "#fff" };
export const row: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" };
export const panel: CSSProperties = { background: "#fff", color: "#111", borderRadius: 12, padding: 20, width: "min(92vw, 440px)", maxHeight: "85vh", overflowY: "auto" };
export const plainList: CSSProperties = { listStyle: "none", padding: 0, margin: 0 };
