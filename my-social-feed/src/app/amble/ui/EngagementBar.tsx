"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import PostActions from "@/components/PostActions";
import { postActionState } from "@/components/postActionState";
import type { AmblePost } from "../data/schema";
import {
  reportPost,
  toggleLike,
  toggleRepost,
  toggleSave,
  type EngagementKind,
} from "../services/engagement";
import { readerAccount, toFeedPost } from "../systems/feedSlots";
import Panel from "./Panel";

type State = Pick<
  AmblePost,
  | "likes"
  | "reposts"
  | "saves"
  | "liked_by_me"
  | "reposted_by_me"
  | "saved_by_me"
>;

type Entry = {
  state: State;
  pending: EngagementKind | null;
  error: string | null;
};

type EngagementStore = {
  entries: ReadonlyMap<number, Entry>;
  removed: ReadonlySet<number>;
  run: (post: AmblePost, action: EngagementKind) => Promise<boolean>;
  remove: (id: number) => void;
};

const Store = createContext<EngagementStore | null>(null);

function initial(post: AmblePost): State {
  return {
    likes: post.likes,
    reposts: post.reposts,
    saves: post.saves,
    liked_by_me: post.liked_by_me,
    reposted_by_me: post.reposted_by_me,
    saved_by_me: post.saved_by_me,
  };
}

function optimistic(state: State, action: EngagementKind): State {
  if (action === "like") {
    return {
      ...state,
      liked_by_me: !state.liked_by_me,
      likes: Math.max(0, state.likes + (state.liked_by_me ? -1 : 1)),
    };
  }

  if (action === "repost") {
    return {
      ...state,
      reposted_by_me: !state.reposted_by_me,
      reposts: Math.max(0, state.reposts + (state.reposted_by_me ? -1 : 1)),
    };
  }

  return {
    ...state,
    saved_by_me: !state.saved_by_me,
    saves: Math.max(0, state.saves + (state.saved_by_me ? -1 : 1)),
  };
}

/**
 * Lives above the dialogue so an in-flight action can settle after Next
 * or Close. Reopening a cached post reads its most recent confirmed state.
 */
export function EngagementProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ReadonlyMap<number, Entry>>(
    () => new Map(),
  );

  const [removed, setRemoved] = useState<ReadonlySet<number>>(
    () => new Set(),
  );

  const latest = useRef(new Map<number, Entry>());
  const owner = useRef<string | null>(readerAccount());

  const write = useCallback((id: number, entry: Entry) => {
    latest.current.set(id, entry);
    setEntries(new Map(latest.current));
  }, []);

  const remove = useCallback((id: number) => {
    setRemoved((previous) => new Set([...previous, id]));
  }, []);

  const run = useCallback(async (
    post: AmblePost,
    action: EngagementKind,
  ): Promise<boolean> => {
    const account = owner.current;
    if (!account || account !== readerAccount()) return false;

    const existing = latest.current.get(post.id);
    if (existing?.pending) return false;

    const before = existing?.state ?? initial(post);

    if (action === "save" && before.saved_by_me === undefined) {
      return false;
    }

    write(post.id, {
      state: optimistic(before, action),
      pending: action,
      error: null,
    });

    try {
      const confirmed =
        action === "like"
          ? await toggleLike(post.id)
          : action === "repost"
            ? await toggleRepost(post.id)
            : await toggleSave(post.id);

      if (account !== readerAccount()) return false;

      const next = { ...before, ...confirmed };

      write(post.id, {
        state: next,
        pending: null,
        error: null,
      });

      return action === "save" && Boolean(next.saved_by_me);
    } catch {
      if (account !== readerAccount()) return false;

      write(post.id, {
        state: before,
        pending: null,
        error: `Couldn't update your ${action}. Please try again.`,
      });

      return false;
    }
  }, [write]);

  return (
    <Store.Provider value={{ entries, removed, run, remove }}>
      {children}
    </Store.Provider>
  );
}

export function useRemovedPosts(): ReadonlySet<number> {
  return useContext(Store)?.removed ?? EMPTY_REMOVED;
}

const EMPTY_REMOVED: ReadonlySet<number> = new Set();

type Props = {
  post: AmblePost;
  expanded?: boolean;
  evidence?: boolean;
};

export default function EngagementBar(props: Props) {
  const store = useContext(Store);

  if (!store) {
    return (
      <EngagementProvider>
        <EngagementBar {...props} />
      </EngagementProvider>
    );
  }

  return <Actions key={props.post.id} {...props} store={store} />;
}

function Actions({
  post,
  expanded = false,
  evidence = false,
  store,
}: Props & { store: EngagementStore }) {
  const [reporting, setReporting] = useState(false);
  const entry = store.entries.get(post.id);
  const state = entry?.state ?? initial(post);
  const current = toFeedPost({ ...post, ...state });
  const unavailableSave = state.saved_by_me === undefined;
  const pending = Boolean(entry?.pending);

  if (store.removed.has(post.id)) {
    return <p role="status">Report submitted. This post has been hidden.</p>;
  }

  return (
    <div
      className="amble-engagement"
      data-testid="amble-engagement-bar"
      aria-busy={pending}
    >
      <PostActions
        {...postActionState(current)}
        index={0}
        variant={expanded ? "expanded" : "standard"}
        hasMetadata={false}
        metadataExpanded={false}
        onToggleMetadata={() => undefined}
        actionTestIdPrefix="amble-engagement"
        busy={pending}
        showZeroCounts
        downloadOnSave={false}
        linkTarget="_blank"
        hideLike={evidence}
        hideRepost={evidence}
        hideSave={evidence || unavailableSave}
        hideLaugh
        hideSlop
        hideShare
        hideQuote={evidence}
        onToggleLike={async () => {
          await store.run(post, "like");
        }}
        onRepost={async () => {
          await store.run(post, "repost");
        }}
        onToggleSave={() => store.run(post, "save")}
        onToggleLaugh={() => undefined}
        onShare={() => undefined}
        onMarkSlop={() => undefined}
        onReport={reportPost}
        onOpenReport={() => setReporting(true)}
        onQuote={evidence ? undefined : () => {
          window.open(
            `/post/${post.id}?quote=1`,
            "_blank",
            "noopener,noreferrer",
          );
        }}
        onToggleReplies={expanded && !evidence ? () => {
          window.open(`/post/${post.id}`, "_blank", "noopener,noreferrer");
        } : undefined}
      />

      {unavailableSave && !evidence && (
        <p className="amble-reader-meta">
          Save status unavailable.{" "}
          <a
            href={`/post/${post.id}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Save on the original post
          </a>
        </p>
      )}

      {entry?.error && (
        <p role="alert" className="amble-reader-error">
          {entry.error}
        </p>
      )}

      {reporting && (
        <ReportPanel
          postId={post.id}
          onClose={() => setReporting(false)}
          onReported={() => {
            setReporting(false);
            store.remove(post.id);
          }}
        />
      )}
    </div>
  );
}

function ReportPanel({
  postId,
  onClose,
  onReported,
}: {
  postId: number;
  onClose: () => void;
  onReported: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current || !reason.trim()) return;

    submitting.current = true;
    setBusy(true);
    setError(null);

    try {
      await reportPost(postId, reason.trim());
      onReported();
    } catch {
      setError("Couldn't submit your report. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Report post"
      className="amble-report"
      locked={busy}
      onClose={onClose}
    >
      <h2>Report post</h2>

      <form onSubmit={submit}>
        <label htmlFor={id}>Why are you reporting this post?</label>

        <textarea
          id={id}
          data-initial-focus
          rows={5}
          required
          value={reason}
          disabled={busy}
          onChange={(event) => setReason(event.target.value)}
        />

        {error && (
          <p role="alert" className="amble-reader-error">{error}</p>
        )}

        <div className="amble-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>

          <button
            type="submit"
            className="amble-primary"
            disabled={busy || !reason.trim()}
          >
            {busy ? "Submitting…" : error ? "Retry" : "Submit report"}
          </button>
        </div>
      </form>
    </Panel>
  );
}
