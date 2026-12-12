"use client";
import { useState } from "react";
import axios from "axios";
import api from "@/lib/api";
import ReportModal from "./ReportModal";

type ReportButtonProps = {
  // The API path that files the report, e.g. "/blog/12/report".
  endpoint: string;
  // What's being reported: "blog post", "profile picture".
  subject: string;
  /** On a dark backdrop (the story viewer): light text that stays readable. */
  onDark?: boolean;
};

/**
 * "Report" for content other than feed posts (those report from their action
 * bar). Shown to signed-in readers; the server refuses your own content and
 * says why, which is shown here.
 */
export default function ReportButton({ endpoint, subject, onDark = false }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const signedIn = typeof window !== "undefined" && Boolean(localStorage.getItem("token"));
  if (!signedIn) return null;

  async function submit(_id: number, reason: string) {
    try {
      await api.post(endpoint, { reason });
      setMessage("Reported. Thanks, a moderator will look at it.");
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : undefined;
      setMessage(typeof detail === "string" ? detail : "Couldn't send the report. Try again.");
    } finally {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ border: "none", background: "none", color: onDark ? "#ffb3a7" : "#c0392b", cursor: "pointer", fontSize: 12, padding: 0, textDecoration: onDark ? "underline" : undefined }}
      >
        Report {subject}
      </button>
      {message && <span role="status" style={{ fontSize: 12, marginLeft: 8, color: onDark ? "#e6e6f0" : "#555" }}>{message}</span>}
      {open && <ReportModal postId={0} subject={subject} onSubmit={submit} onClose={() => setOpen(false)} />}
    </>
  );
}
