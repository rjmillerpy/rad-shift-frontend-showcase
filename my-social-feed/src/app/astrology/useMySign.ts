"use client";
import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { RANDOM_SIGN_KEY, SIGNS, SIGN_KEY, isSign, randomSignFor, type SignName } from "./signs";

export interface MySign {
  sign: SignName;
  /** True when the reader chose it (or worked it out from a birthday); false when picked at random. */
  chosen: boolean;
}

function readStored(key: string): SignName | null {
  try {
    const value = localStorage.getItem(key);
    return isSign(value) ? value : null;
  } catch {
    return null; // storage blocked
  }
}

function writeStored(key: string, sign: SignName | null): void {
  try {
    if (sign) localStorage.setItem(key, sign);
    else localStorage.removeItem(key);
  } catch { /* not remembered on this device; still shown */ }
}

/** A signed-out reader's random sign: picked once, then kept on this device. */
function deviceRandomSign(): SignName {
  const kept = readStored(RANDOM_SIGN_KEY);
  if (kept) return kept;
  const sign = SIGNS[Math.floor(Math.random() * SIGNS.length)].name;
  writeStored(RANDOM_SIGN_KEY, sign);
  return sign;
}

/**
 * The reader's own sign. Signed in, it is the sign on their profile (the one
 * other readers see on their posts), else the one picked from their username,
 * as everyone else sees it. Signed out, it lives on this device only. Only a
 * sign is ever saved: a birthday used to work it out never leaves the page.
 */
export function useMySign() {
  const { token } = useAuth();
  const [mine, setMine] = useState<MySign | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [username, setUsername] = useState("");

  useEffect(() => {
    const stored = readStored(SIGN_KEY);
    if (!token) {
      setMine(stored ? { sign: stored, chosen: true } : { sign: deviceRandomSign(), chosen: false });
      return;
    }
    let live = true;
    void (async () => {
      try {
        const res = await api.get("/profile/me");
        if (!live) return;
        const chosen = res?.data?.zodiac_sign;
        const name = String(res?.data?.username ?? "");
        setUsername(name);
        setMine(isSign(chosen) ? { sign: chosen, chosen: true } : { sign: randomSignFor(name), chosen: false });
      } catch {
        if (live) setMine(stored ? { sign: stored, chosen: true } : { sign: deviceRandomSign(), chosen: false });
      }
    })();
    return () => { live = false; };
  }, [token]);

  /** Choose a sign, or null to go back to a random one. */
  const choose = useCallback(async (sign: SignName | null) => {
    setSaveError(null);
    writeStored(SIGN_KEY, sign);
    if (token) {
      try {
        await api.put("/profile/me", { zodiac_sign: sign });
      } catch {
        setSaveError("Couldn't save your sign to your profile. It's remembered on this device.");
      }
    }
    if (sign) {
      setMine({ sign, chosen: true });
    } else {
      setMine({ sign: token && username ? randomSignFor(username) : deviceRandomSign(), chosen: false });
    }
  }, [token, username]);

  return { mine, choose, saveError, signedIn: Boolean(token) };
}
