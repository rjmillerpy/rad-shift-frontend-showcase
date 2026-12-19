import { API_URL } from "@/lib/config";
import { accountOf, freshToken } from "@/lib/session";
import { MATERIALS, THEMES, type MaterialId, type ThemeId } from "./materials";

/**
 * The material and theme saved on the person's account, so their look
 * follows them to every device (backend: /profile/me/appearance-settings).
 *
 * Plain fetch, not the shared axios client: that client sends people to
 * /login on a 401, and a background preference check must never do that.
 * Every failure is quiet; the browser's own copy keeps working.
 */
export interface AccountLook {
  material: MaterialId | null;
  theme: ThemeId | null;
}

const PATH = "/profile/me/appearance-settings";

function token(): string | null {
  try {
    return window.localStorage.getItem("token");
  } catch {
    return null;
  }
}

async function usableToken(): Promise<string | null> {
  try {
    return await freshToken();
  } catch {
    return null; // storage blocked
  }
}

function known(value: unknown): AccountLook {
  const body = (value ?? {}) as Record<string, unknown>;
  return {
    material: MATERIALS.find(({ id }) => id === body.material)?.id ?? null,
    theme: THEMES.find(({ id }) => id === body.theme)?.id ?? null,
  };
}

/** The signed-in person's saved look, or null when signed out or unreachable. */
export async function loadAccountLook(): Promise<AccountLook | null> {
  const bearer = await usableToken();
  if (!bearer) return null;
  try {
    const res = await fetch(`${API_URL}${PATH}`, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    return res.ok ? known(await res.json()) : null;
  } catch {
    return null;
  }
}

/** Saves the fields given; does nothing when signed out. */
export async function saveAccountLook(change: Partial<AccountLook>): Promise<void> {
  const bearer = await usableToken();
  if (!bearer) return;
  try {
    await fetch(`${API_URL}${PATH}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
  } catch {
    // Offline: the browser's copy stands, and the next save tries again.
  }
}

/** The account that was last synced, so a new sign-in triggers a fresh sync. */
export function currentAccount(): string | null {
  const bearer = token();
  return bearer && accountOf(bearer);
}
