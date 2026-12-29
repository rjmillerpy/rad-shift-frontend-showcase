"use client";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import api from "@/lib/api";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PostCard from "@/components/PostCard";
import FloatingButtons from "@/components/FloatingButtons";
import SupportPanel, { type SupportPanelData } from "@/components/safety/SupportPanel";
import { clipText } from "@/lib/clipText";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { normalizePost } from "@/lib/postUtils";
import { PAGE_SIZE } from "@/lib/constants";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { useReplies } from "@/hooks/useReplies";
import {
  addressWordsMightShowSupport,
  loadSupportPattern,
  mightShowSupport,
} from "@/lib/supportPattern";
import type { Post } from "@/types/post";

const BIO_PREVIEW_CHARS = 100;

interface UserResult {
  username: string;
  bio?: string | null;
  profile_picture_url?: string | null;
}

// Shape returned by the /posts/search/posts endpoint. `is_me` is added on
// top of the standard Post payload so the caller can hide "report" affordances
// for their own posts.
type PostSearchResult = Post & { is_me?: boolean };

// Mixed (owner decision 2026-12-29): an ordinary search goes into the address,
// so it can be shared and reopened with Back; a typed search that would show
// the support panel is kept out. The page decides when the search is sent, with
// the backend's own pattern (lib/supportPattern.ts), so nothing waits on an
// answer. While the pattern hasn't loaded, a search stays out, the private
// choice. Words in the address stay while the server's answer is on its way
// if a fresh pattern calls them ordinary; then only the server's "no support"
// keeps them, and support, no decision or a failure takes them out. Leaving an
// address keeps it in history for Back only once the server has said "no
// support". A shared link holds its words until the page decides.
// A first page already received, kept when the words leave the address, or
// the failure that came instead (shown with its retry, not sent again by itself).
type FirstPage =
  | { posts: Post[]; hasMore: boolean; support: SupportPanelData | null }
  | { failed: true; support?: SupportPanelData };
const FAILED: FirstPage = { failed: true };
const received = (first?: FirstPage) => (first && "posts" in first ? first : undefined);

// null (no support) or a panel with its headline: anything else is no decision.
function isSupportDecision(value: unknown): value is SupportPanelData | null {
  if (value === null) return true;
  if (typeof value !== "object" || value === undefined) return false;
  const panel = value as { headline?: unknown; results_withheld?: unknown };
  return typeof panel.headline === "string"
    && (panel.results_withheld === undefined || typeof panel.results_withheld === "boolean");
}

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlQuery = searchParams.get("q") || "";
  const [activeTab, setActiveTab] = useState<"posts" | "users">("posts");
  // Words just taken out of the address, shown in place on the bare /search.
  const [carried, setCarried] = useState<{ words: string; first?: FirstPage } | null>(null);
  // Counts Back and Forward: each one starts a fresh session with its own checks,
  // even back to an entry with the same words.
  const [restored, setRestored] = useState(0);
  // Moves on with every search the reader sends and every address change this
  // page makes: an answer to anything older may not touch the address.
  const intent = useRef(0);
  const bump = () => ++intent.current;
  // Which session is on screen: an answer from an older one (before Back, a
  // link, or a move) may not touch the address either.
  const sessions = useRef(0);
  const onScreen = useRef(0);
  // Where that move goes: words carried for it belong to it alone.
  const pendingTo = useRef<string | null>(null);
  // A move this page asked the router for, until an address arrives. While it
  // is on its way a new search is ignored, so moves never overlap. Every move
  // this page makes changes the address, and the router doesn't drop one (a
  // failed soft move becomes a full page load), so arriving always ends it.
  const moving = useRef(false);
  const navigate = (q: string, how: "push" | "replace") => {
    moving.current = true;
    pendingTo.current = q;
    const to = q ? `/search?q=${encodeURIComponent(q)}` : "/search";
    if (how === "replace") router.replace(to);
    else router.push(to);
  };
  // Words the server said show no support: a late pattern match can't take them out.
  const confirmedOrdinary = useRef<string | null>(null);

  // Take support words out of the address: only for the latest intent, from the
  // session on screen, and only if the address still says them.
  const takeOut = (words: string, session: number, since: number, first?: FirstPage) => {
    if (since !== intent.current || session !== onScreen.current) return;
    if (!first && confirmedOrdinary.current === words) return; // the server's word stands
    if ((new URLSearchParams(window.location.search).get("q") || "") !== words) return;
    bump();
    setCarried({ words, first });
    navigate("", "replace");
  };

  useEffect(() => {
    void loadSupportPattern(); // ready before the first search is typed
    // Back or Forward interrupts any move this page asked for (Next.js drops it):
    // the lock ends, and words carried for that move aren't shown anywhere else.
    const onRestore = () => {
      moving.current = false;
      pendingTo.current = null;
      setCarried(null);
      setRestored((n) => n + 1);
    };
    window.addEventListener("popstate", onRestore);
    return () => window.removeEventListener("popstate", onRestore);
  }, []);

  useEffect(() => {
    // Arriving somewhere other than where the move was going: it was interrupted,
    // so what was carried for it is dropped.
    if (pendingTo.current !== null && pendingTo.current !== urlQuery) setCarried(null);
    moving.current = false;
    pendingTo.current = null;
    confirmedOrdinary.current = null;
    if (!urlQuery) return;
    setCarried(null);
    // Words in the address that a fresh pattern says might show support: out at once.
    const since = intent.current;
    let live = true;
    void addressWordsMightShowSupport(urlQuery).then((might) => {
      if (live && might) takeOut(urlQuery, onScreen.current, since);
    });
    return () => {
      live = false;
    };
    // takeOut only reads refs and the address, and calls the router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery, restored]);

  return (
    <div style={{ padding: "30px", maxWidth: "700px", margin: "auto" }}>
      <FloatingButtons hideComposer />

      <Link href="/" style={{ color: "#007bff", textDecoration: "none", fontSize: "14px" }}>
        &larr; Back to feed
      </Link>

      {/* A new address (a link, a search) or any Back and Forward starts a new
          session before it draws, so nothing typed before, not even a draft,
          carries over, and the address's checks start again. */}
      <SearchSession key={`${restored}:${urlQuery}`} urlQuery={urlQuery} carried={urlQuery ? null : carried}
        activeTab={activeTab} setActiveTab={setActiveTab}
        page={{
          takeOut, bump,
          intentNow: () => intent.current,
          newSession: () => ++sessions.current,
          show: (session) => { onScreen.current = session; },
          hide: (session) => { if (onScreen.current === session) onScreen.current = 0; },
          navigating: () => moving.current,
          confirm: (words) => { confirmedOrdinary.current = words; },
          list: (words, how) => navigate(words, how),
          // Shown on a bare /search, so older words don't stand beside it.
          holdOut: (words, how) => {
            setCarried({ words });
            navigate("", how);
          },
        }} />
    </div>
  );
}

type Move = "push" | "replace";

interface SearchPageControls {
  takeOut: (words: string, session: number, since: number, first?: FirstPage) => void;
  bump: () => number;
  intentNow: () => number;
  newSession: () => number;
  show: (session: number) => void;
  hide: (session: number) => void;
  navigating: () => boolean;
  confirm: (words: string | null) => void;
  list: (words: string, how: Move) => void;
  holdOut: (words: string, how: Move) => void;
}

interface SearchSessionProps {
  urlQuery: string;
  carried: { words: string; first?: FirstPage } | null;
  activeTab: "posts" | "users";
  setActiveTab: (tab: "posts" | "users") => void;
  page: SearchPageControls;
}

function SearchSession({ urlQuery, carried, activeTab, setActiveTab, page }: SearchSessionProps) {
  const [session] = useState(() => page.newSession());
  useLayoutEffect(() => {
    page.show(session);
    return () => page.hide(session);
    // page's functions only touch refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // A search shown in place, not in the address: one that might show support.
  const [typed, setTyped] = useState<{ ticket: number; words: string } | null>(
    () => (carried ? { ticket: 0, words: carried.words } : null),
  );
  // Each run of the address's own words, and the intent it belongs to.
  const [addressRun, setAddressRun] = useState(() => ({ n: 0, since: page.intentNow() }));
  // The server said "no support" for the address's words, in the current run.
  const answeredNo = useRef(false);
  const tickets = useRef(0);
  const query = typed?.words ?? urlQuery;
  const [searchInput, setSearchInput] = useState(typed?.words ?? urlQuery);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // A move this page asked for is on its way (usually tens of milliseconds):
    // this submit is ignored; the reader presses Enter again once it arrives.
    if (page.navigating()) return;
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    setSearchInput(trimmed);
    const ordinary = !mightShowSupport(searchInput); // the raw text, before trimming
    if (ordinary && trimmed === urlQuery) {
      // The address's own words again: searched from the address, safety net on.
      const since = page.bump();
      answeredNo.current = false;
      page.confirm(null);
      setTyped(null);
      setAddressRun((run) => ({ n: run.n + 1, since }));
      return;
    }
    // Leaving an address the server hasn't called ordinary yet (its answer
    // usually comes within a fraction of a second) replaces it, so words the
    // server would take out don't stay behind in history; a confirmed one stays
    // for Back.
    const leave: Move = answeredNo.current ? "push" : "replace";
    page.bump();
    if (ordinary) {
      page.list(trimmed, urlQuery ? leave : "push"); // the new address starts a new session
    } else if (urlQuery) {
      page.holdOut(trimmed, leave); // nothing is sent until the bare /search session starts
    } else {
      tickets.current += 1;
      setTyped({ ticket: tickets.current, words: trimmed });
    }
  };

  // Safety net for words that came from the address (a link, or the pattern
  // missing something): only the server's "no support" keeps them. Support,
  // no decision, or a failure takes them out, keeping what came.
  const since = addressRun.since;
  const checkAnswer = (
    words: string, support: SupportPanelData | null | undefined, first?: FirstPage,
  ) => {
    if (support !== null) {
      page.takeOut(words, session, since, first);
    } else if (since === page.intentNow()) {
      answeredNo.current = true;
      page.confirm(words);
    }
  };

  return (
    <>
      <form onSubmit={handleSearch} style={{ marginTop: "16px", marginBottom: "20px" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          <input type="text" autoComplete="off" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search posts and users..."
            style={{ flex: 1, padding: "10px 14px", fontSize: "16px", border: "1px solid #ccc", borderRadius: "8px" }} />
          <button type="submit"
            style={{ padding: "10px 20px", backgroundColor: "#007bff", color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "16px" }}>
            Search
          </button>
        </div>
      </form>

      {query && (
        <SearchResults key={`${typed ? typed.ticket : `address-${addressRun.n}`}:${query}`}
          query={query} activeTab={activeTab} setActiveTab={setActiveTab}
          initial={typed?.ticket === 0 ? carried?.first : undefined}
          onFirstPage={typed ? undefined : checkAnswer} />
      )}
    </>
  );
}

interface SearchResultsProps {
  query: string;
  activeTab: "posts" | "users";
  setActiveTab: (tab: "posts" | "users") => void;
  // Already received (words just taken out of the address): shown, not fetched again.
  initial?: FirstPage;
  onFirstPage?: (
    query: string, support: SupportPanelData | null | undefined, first?: FirstPage,
  ) => void;
}

// Scope results and pending requests to the submitted query, keeping the input mounted.
function SearchResults({
  query, activeTab, setActiveTab, initial, onFirstPage,
}: SearchResultsProps) {
  const [posts, setPosts] = useState<Post[]>(received(initial)?.posts ?? []);
  const [users, setUsers] = useState<UserResult[]>([]);
  const [hasMorePosts, setHasMorePosts] = useState(received(initial)?.hasMore ?? false);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [loading, setLoading] = useState(!initial);
  const [support, setSupport] = useState<SupportPanelData | null>(initial?.support ?? null);
  const [firstPageReady, setFirstPageReady] = useState(Boolean(received(initial)));
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [postsError, setPostsError] = useState(Boolean(initial && !received(initial)));
  const [usersError, setUsersError] = useState(false);

  // Only the newest request of each kind may change what shows (a retry, or
  // React running the first effect twice, can leave an older one in flight).
  const postsRequest = useRef(0);
  const usersRequest = useRef(0);

  const searchPosts = async (q: string, append: boolean, offset = 0) => {
    const mine = ++postsRequest.current;
    // The server's support decision, once known: kept even if what follows fails.
    let decided: SupportPanelData | null | undefined;
    try {
      setLoading(true);
      setPostsError(false);
      // The words go in the body, never the request's address (app/posts/views/search.py).
      const res = await api.post("/posts/search/posts", { q, offset, limit: PAGE_SIZE });
      if (mine !== postsRequest.current) return;
      if (!append) {
        if (!isSupportDecision(res.data?.support)) {
          throw new Error("search answer without a support decision");
        }
        decided = res.data.support;
      }
      if (decided) setSupport(decided); // shown even if the posts can't be
      // Withheld: there are no results to read, so nothing in them can fail.
      const processed: PostSearchResult[] = decided?.results_withheld ? [] : res.data.posts.map(
        (p: PostSearchResult) => ({ ...normalizePost(p), is_me: p.is_me ?? false }),
      );
      if (append) {
        setPosts((prev) => [...prev, ...processed]);
      } else {
        setPosts(processed);
        setSupport(decided ?? null);
        setFirstPageReady(true);
        onFirstPage?.(q, decided, {
          posts: processed, hasMore: res.data.has_more ?? false, support: decided ?? null,
        });
      }
      setHasMorePosts(res.data.has_more ?? false);
    } catch {
      if (mine !== postsRequest.current) return;
      setPostsError(true);
      // A first page that failed: unless the server already said "no support",
      // the words come out of the address, and the error (with its retry) comes along.
      if (!append) {
        onFirstPage?.(q, decided === null ? null : decided ?? undefined,
          decided ? { failed: true, support: decided } : FAILED);
      }
    } finally {
      if (mine === postsRequest.current) setLoading(false);
    }
  };

  const searchUsers = async (q: string, append: boolean, offset = 0) => {
    const mine = ++usersRequest.current;
    try {
      setLoadingUsers(true);
      setUsersError(false);
      const res = await api.post("/posts/search/users", { q, offset, limit: PAGE_SIZE });
      if (mine !== usersRequest.current) return;
      const found: unknown = res.data?.users;
      if (!Array.isArray(found) || !found.every((u) => typeof u?.username === "string")) {
        throw new Error("users answer without users");
      }
      if (append) {
        setUsers((prev) => [...prev, ...res.data.users]);
      } else {
        setUsers(res.data.users);
      }
      setHasMoreUsers(res.data.has_more ?? false);
      setUsersLoaded(true);
    } catch {
      if (mine === usersRequest.current) setUsersError(true);
    } finally {
      if (mine === usersRequest.current) setLoadingUsers(false);
    }
  };

  // The posts endpoint supplies the support decision even on the Users tab.
  // Leaving (a new search, Back, a link): answers still on their way change nothing.
  useEffect(() => () => {
    postsRequest.current += 1;
    usersRequest.current += 1;
  }, []);

  // The support decision depends only on the words, so the first page's stands
  // for the whole search; later pages don't change it.
  useEffect(() => {
    if (initial) return;
    void searchPosts(query, false);
  }, [query]);

  const withheld = support?.results_withheld === true;

  useEffect(() => {
    if (firstPageReady && !withheld && activeTab === "users" &&
        !usersLoaded && !loadingUsers && !usersError) {
      void searchUsers(query, false);
    }
  }, [query, activeTab, firstPageReady, withheld, usersLoaded, loadingUsers, usersError]);

  // Both tabs depend on the first posts response for the support decision.
  const needsPosts = !firstPageReady || activeTab === "posts";
  const searchFailed = needsPosts ? postsError : usersError;
  const searching = needsPosts ? loading : loadingUsers || (!usersLoaded && !usersError);

  // ── Interaction handlers ───────────────────────────────────────────────
  const actions = usePostInteractions(setPosts);
  const { replyProps } = useReplies();

  return (
    <>
      {support && <SupportPanel support={support} />}
      {!withheld && (
        <>
          <h2 style={{ fontSize: "18px", marginBottom: "12px" }}>
            Results for &ldquo;<span className="keep-case">{query}</span>&rdquo;
          </h2>

          <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
            <button onClick={() => setActiveTab("posts")}
              style={{ padding: "8px 16px", backgroundColor: activeTab === "posts" ? "#ccc" : "#fff",
                border: "1px solid #ccc", color: activeTab === "posts" ? "#000" : "#333", cursor: "pointer", borderRadius: "4px" }}>
              Posts ({posts.length}{hasMorePosts ? "+" : ""})
            </button>
            <button onClick={() => setActiveTab("users")}
              style={{ padding: "8px 16px", backgroundColor: activeTab === "users" ? "#ccc" : "#fff",
                border: "1px solid #ccc", color: activeTab === "users" ? "#000" : "#333", cursor: "pointer", borderRadius: "4px" }}>
              Users ({users.length}{hasMoreUsers ? "+" : ""})
            </button>
          </div>

          {searching && <p>Searching...</p>}
          {searchFailed && !searching && (
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <p role="alert" style={{ color: "#666" }}>Search didn&apos;t load.</p>
              <button
                type="button"
                onClick={() => {
                  if (needsPosts) void searchPosts(query, firstPageReady, posts.length);
                  else void searchUsers(query, usersLoaded, users.length);
                }}
                style={{ minHeight: 44, minWidth: 44, padding: "8px 16px", backgroundColor: "#fff",
                  border: "1px solid #ccc", color: "#333", cursor: "pointer", borderRadius: "4px" }}
              >
                Try again
              </button>
            </div>
          )}

          {/* Posts tab */}
          {activeTab === "posts" && firstPageReady && !loading && (
            <div>
              {posts.length === 0 ? (
                <p style={{ color: "#666" }}>No posts found.</p>
              ) : (
                posts.map((post, index) => (
                  <PostCard key={post.id} post={post} index={index} {...actions} {...replyProps} />
                ))
              )}
              {hasMorePosts && !postsError && (
                <div style={{ textAlign: "center", margin: "16px 0" }}>
                  <button onClick={() => searchPosts(query, true, posts.length)}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: "8px" }}>
                    <img src="/paginate.png" alt="Load more" width={56} height={56} style={{ borderRadius: "50%" }} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Users tab */}
          {activeTab === "users" && firstPageReady && usersLoaded && !loadingUsers && (
            <div>
              {users.length === 0 ? (
                <p style={{ color: "#666" }}>No users found.</p>
              ) : (
                users.map((user) => (
                  <Link key={user.username} href={`/profile/${user.username}`}
                    style={{ textDecoration: "none", color: "inherit" }}>
                    <div style={{ padding: "12px", borderBottom: "1px solid #eee", display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }}>
                      <img src={proxyIfNeeded(user.profile_picture_url || DEFAULT_AVATAR)} alt="Avatar"
                        style={{ width: "48px", height: "48px", objectFit: "cover",
                          clipPath: "polygon(50% 0%, 90% 20%, 100% 60%, 75% 100%, 25% 100%, 0% 60%, 10% 20%)" }} />
                      <div>
                        <div className="keep-case" style={{ fontWeight: "bold" }}>@{user.username}</div>
                        {user.bio && (
                          <div className="keep-case" style={{ fontSize: "13px", color: "#666", marginTop: "2px" }}>
                            {clipText(user.bio, BIO_PREVIEW_CHARS)}
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                ))
              )}
              {hasMoreUsers && !usersError && (
                <div style={{ textAlign: "center", margin: "16px 0" }}>
                  <button onClick={() => searchUsers(query, true, users.length)}
                    style={{ border: "none", background: "none", cursor: "pointer", padding: "8px" }}>
                    <img src="/paginate.png" alt="Load more" width={56} height={56} style={{ borderRadius: "50%" }} />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

// useSearchParams must sit inside a Suspense boundary for Next to prerender
// the page shell.
export default function SearchPage() {
  return (
    <Suspense>
      <SearchContent />
    </Suspense>
  );
}
