"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Frame } from "@/components/softtouch/Frame";
import { takeWelcomeNotice } from "./helpers";

export default function WelcomeNotice() {
  const [message, setMessage] = useState("");
  const pathname = usePathname();
  const shownOn = useRef<string | null>(null);

  // Mounted once in the root layout: look again after each navigation, so a
  // sign-in that just cancelled a deletion is welcomed on the page it lands on.
  // The message stays until the person moves to another page.
  useEffect(() => {
    const pending = takeWelcomeNotice();
    if (pending) {
      shownOn.current = pathname;
      setMessage(pending);
    } else if (shownOn.current !== pathname) {
      shownOn.current = null;
      setMessage("");
    }
  }, [pathname]);

  return (
    <div
      className="rs-account-welcome"
      role="status"
      aria-atomic="true"
    >
      {message && (
        <Frame className="rs-account-welcome-frame">
          <p>{message}</p>
        </Frame>
      )}
    </div>
  );
}
