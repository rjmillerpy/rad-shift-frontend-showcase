"use client";

import { useRef, useState } from "react";
import { accountError } from "./helpers";

export default function useSubmission() {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function run(
    action: () => Promise<void>,
    fallback: string,
  ): Promise<void> {
    if (locked.current) return;

    locked.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await action();
    } catch (reason: unknown) {
      setError(accountError(reason, fallback));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return { busy, error, success, setError, setSuccess, run };
}
