"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import AmbleShell from "./ui/AmbleShell";
import { LOGIN_REDIRECT_URL } from "./data/constants";
import {
  readerAccount,
  resetReaderFeed,
  subscribeToReader,
} from "./systems/feedSlots";
import "./amble.css";
import "./reader.css";

const serverSnapshot = (): undefined => undefined;

export default function AmblePage() {
  const router = useRouter();

  const account = useSyncExternalStore<string | null | undefined>(
    subscribeToReader,
    readerAccount,
    serverSnapshot,
  );

  useEffect(() => {
    if (account === null) {
      resetReaderFeed();
      router.replace(LOGIN_REDIRECT_URL);
    }
  }, [account, router]);

  if (!account) return null;

  return (
    <div data-testid="amble-page" className="amble-page">
      <AmbleShell key={account} />
    </div>
  );
}
