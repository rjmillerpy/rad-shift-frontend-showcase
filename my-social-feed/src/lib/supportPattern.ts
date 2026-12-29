import api from "@/lib/api";

/**
 * Would this search show the support panel? The backend's own test
 * (app/safety/support.py, ON_THEME_PATTERN), run here on the page so such a
 * search is kept out of the address when it is typed (owner decision
 * 2026-12-29, "mixed"). While the pattern hasn't loaded, or failed to, every
 * search counts as "might": the page then keeps it out, the private choice.
 * The server's answer stays the authority; the page takes words out of the
 * address when it disagrees.
 */
let loading: Promise<RegExp | null> | null = null;
let loaded: RegExp | null = null;
let loadedAt = 0;
// Rules can change with a deploy: an older copy counts as not loaded (private)
// while a fresh one is fetched. The backend sends it no-store, so the 15 minutes
// count from when it came.
const FRESH_FOR_MS = 15 * 60 * 1000;

/** The words as the backend matches them (support.py _clean). */
export function cleanForSupport(query: string): string {
  const text = query.normalize("NFKC").replace(/[\u2018\u2019\u02bc`]/g, "'").toLowerCase();
  return text.replace(/[^\p{L}\p{N}_' -]+/gu, " ").split(/\s+/).filter(Boolean).join(" ");
}

export function loadSupportPattern(): Promise<RegExp | null> {
  if (!loading) {
    loading = api
      .get("/posts/search/support-pattern")
      .then((res) => {
        const { pattern, flags } = res.data ?? {};
        // Anything but a non-empty pattern with flags "i" is no pattern at all.
        if (typeof pattern !== "string" || !pattern || flags !== "i") throw new Error("bad pattern");
        // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp - our own API's fixed pattern (support.py), tested ASCII-only with no Python-only syntax
        loaded = new RegExp(pattern, flags);
        loadedAt = Date.now();
        return loaded;
      })
      .catch(() => {
        loading = null; // try again next time
        return null;
      });
  }
  return loading;
}

function fresh(): RegExp | null {
  if (loaded && Date.now() - loadedAt < FRESH_FOR_MS) return loaded;
  if (loaded) {
    loaded = null;
    loading = null;
  }
  if (!loading) void loadSupportPattern(); // also retries after a failure
  return null;
}

const NON_ASCII = /[^\x00-\x7f]/;

/**
 * True unless the page is sure no support would show. Sure means a fresh
 * pattern and plain ASCII text. The pattern itself is plain ASCII with a small
 * set of escapes (the backend tests that), and on ASCII text the known
 * differences between JavaScript and Python (word edges, case) don't arise; not
 * a proof, so the server's answer stays the authority.
 */
export function mightShowSupport(query: string): boolean {
  const pattern = fresh();
  const words = cleanForSupport(query);
  return pattern === null || NON_ASCII.test(query) || NON_ASCII.test(words) || pattern.test(words);
}

/**
 * For words already in the address (a link, Back): true only when a fresh
 * pattern is sure support might show, so they come out at once; otherwise the
 * server's answer decides. Waits for a fresh pattern if one is on its way.
 */
export async function addressWordsMightShowSupport(query: string): Promise<boolean> {
  if (NON_ASCII.test(query)) return true;
  fresh();
  const pattern = await (loading ?? Promise.resolve(loaded));
  if (!pattern) return false; // the server's answer decides
  return pattern.test(cleanForSupport(query));
}

/** Tests only: forget the loaded pattern. */
export function forgetSupportPattern(): void {
  loading = null;
  loaded = null;
  loadedAt = 0;
}
