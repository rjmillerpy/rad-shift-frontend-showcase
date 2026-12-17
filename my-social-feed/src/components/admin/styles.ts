import type { CSSProperties } from "react";

export const btn = (bg: string): CSSProperties => ({
  background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px",
  cursor: "pointer", fontSize: 13, fontWeight: 600, marginRight: 8,
});
export const box: CSSProperties = { background: "#1a1a2e", borderRadius: 10, padding: 16, marginBottom: 12 };
export const faint: CSSProperties = { fontSize: 13, color: "#a9a9b8", marginBottom: 6 };
export const input: CSSProperties = { display: "block", width: "100%", maxWidth: 480, margin: "4px 0 10px", padding: 8, borderRadius: 6, border: "1px solid #44445e", background: "#0f0f1a", color: "#fff" };
