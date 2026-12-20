"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { editPost, deletePost } from "@/lib/postChanges";
import type { Post } from "@/types/post";
import type { PostChanges } from "./usePostChanges";
import { Surface } from "@/components/softtouch/Surface";
import SocialButton from "./SocialButton";
import OwnerActions from "./OwnerActions";

type Props = {
  post: Post;
  token: string | null;
  changes: PostChanges;
  subject?: "post" | "reply" | "draft";
  onPublish?: (id: number) => void;
  children: ReactNode;
};

const LIMIT = 5000;

export default function EditablePostText({
  post,
  token,
  changes,
  subject = "post",
  onPublish,
  children,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const locked = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const countId = useId();
  const errorId = useId();

  const canManage = Boolean(token) && (subject === "draft" || post.is_me === true);

  useEffect(() => {
    if (editing && canManage) {
      field.current?.focus();
    } else if (restoreFocus.current) {
      actions.current?.querySelector<HTMLButtonElement>("[data-edit]")?.focus();
      restoreFocus.current = false;
    }
  }, [editing, canManage]);

  useEffect(() => {
    if (!canManage) {
      setEditing(false);
      setValue("");
      setError("");
      setSuccess("");
    }
  }, [canManage]);

  function begin() {
    setValue(post.text);
    setError("");
    setSuccess("");
    setEditing(true);
  }

  function finish() {
    restoreFocus.current = true;
    setEditing(false);
    setValue("");
    setError("");
  }

  async function save() {
    if (!canManage || locked.current || value.length > LIMIT) return;

    locked.current = true;
    setBusy(true);
    setError("");

    try {
      const result = await editPost(post.id, value);
      changes.saved(result);
      setSuccess(subject === "draft" ? "Draft saved." : "Changes saved.");
      finish();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t save changes.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (!canManage) return <>{children}</>;

  return (
    <>
      {editing ? (
        <form
          className="rs-compose rs-edit"
          aria-label={`Edit ${subject}`}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.stopPropagation();
              if (!locked.current) finish();
            }
          }}
        >
          <Surface surfaceRole="well" className="rs-inset rs-edit-well">
            <textarea
              ref={field}
              className="st-field rs-edit-field"
              aria-label={`Edit ${subject}`}
              aria-describedby={error ? `${countId} ${errorId}` : countId}
              aria-invalid={Boolean(error)}
              rows={5}
              maxLength={LIMIT}
              value={value}
              readOnly={busy}
              onChange={(event) => {
                setValue(event.target.value);
                setError("");
              }}
            />
          </Surface>
          <div className="rs-row rs-between">
            <span className="rs-small" id={countId}>
              {value.length} / {LIMIT}
            </span>
            <div className="rs-row">
              <SocialButton
                type="submit"
                disabled={busy || value.length > LIMIT}
                aria-busy={busy}
              >
                {busy ? "Saving…" : "Save changes"}
              </SocialButton>
              <SocialButton
                treatment="flat"
                disabled={busy}
                onClick={finish}
              >
                Cancel
              </SocialButton>
            </div>
          </div>
          {error && (
            <p id={errorId} className="rs-error" role="alert">{error}</p>
          )}
        </form>
      ) : (
        <>
          {children}
          <div ref={actions} className="rs-owner-slot">
            <OwnerActions
              subject={subject}
              onDelete={async () => {
                await deletePost(post.id);
                const message = subject === "draft"
                  ? "Draft deleted."
                  : subject === "reply" ? "Reply deleted." : "Post deleted.";
                changes.removed(post, message);
              }}
            >
              {onPublish && (
                <SocialButton onClick={() => onPublish(post.id)}>
                  Publish
                </SocialButton>
              )}
              <SocialButton
                treatment="flat"
                className="rs-quiet"
                data-edit=""
                onClick={begin}
              >
                Edit
              </SocialButton>
            </OwnerActions>
          </div>
        </>
      )}
      <div role="status" aria-atomic="true" className="rs-change-status">
        {success}
      </div>
    </>
  );
}
