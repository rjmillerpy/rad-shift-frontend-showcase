"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import api from "@/lib/api";
import type { CommunityNoteSummary } from "@/types/post";
import { Surface } from "@/components/softtouch/Surface";
import { Well } from "@/components/softtouch/Well";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";

export const MAX_NOTE_LENGTH = 500;

type CommunityNoteProps = {
  postId: number;
  note: CommunityNoteSummary | null | undefined;
  canAddNote: boolean;
};

export default function CommunityNote({ postId, note, canAddNote }: CommunityNoteProps) {
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState(false);

  if (!note && !canAddNote && !sent && !writing) return null;

  return (
    <div className="rs-context">
      {note && <ShownNote note={note} />}

      {canAddNote && !sent && !writing && (
        <button
          type="button"
          className="rs-add-context"
          onClick={() => setWriting(true)}
        >
          Add context
        </button>
      )}

      {writing && (
        <NoteForm
          postId={postId}
          onDone={() => { setWriting(false); setSent(true); }}
          onCancel={() => setWriting(false)}
        />
      )}

      {sent && (
        <p role="status" className="rs-small">
          Thanks. Your note shows once people who usually disagree both rate it helpful.{" "}
          <Link className="rs-link" href="/notes">Rate other notes</Link>
        </p>
      )}
    </div>
  );
}

function ShownNote({ note }: { note: CommunityNoteSummary }) {
  return (
    <Surface
      as="aside"
      surfaceRole="well"
      className="rs-inset"
      aria-label="Readers added context"
    >
      <strong>Readers added context</strong>
      <p className="keep-case">{note.text}</p>
      {note.source_url && (
        <div className="rs-row">
          <a
            className="rs-link"
            href={note.source_url}
            target="_blank"
            rel="nofollow ugc noopener noreferrer"
          >
            Source
          </a>
        </div>
      )}
    </Surface>
  );
}

type NoteFormProps = {
  postId: number;
  onDone: () => void;
  onCancel: () => void;
};

function NoteForm({ postId, onDone, onCancel }: NoteFormProps) {
  const [text, setText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !text.trim()) return;

    setBusy(true);
    setError(null);
    try {
      await api.post(`/notes/posts/${postId}`, {
        text: text.trim(),
        source_url: sourceUrl.trim() || null,
      });
      onDone();
    } catch {
      setError("Couldn't add the note. Check the link starts with http:// or https://.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rs-stack" onSubmit={submit}>
      <Well
        as="textarea"
        label="Context for other readers"
        id={`${id}-text`}
        value={text}
        maxLength={MAX_NOTE_LENGTH}
        rows={3}
        onChange={(event) => setText(event.target.value)}
      />
      <Well
        label="Source link (optional)"
        id={`${id}-source`}
        type="url"
        value={sourceUrl}
        placeholder="https://"
        onChange={(event) => setSourceUrl(event.target.value)}
      />
      {error && <p role="alert" className="rs-error"><Icon name="warning" />{error}</p>}
      <div className="rs-row">
        <SocialButton type="submit" disabled={busy || !text.trim()} aria-busy={busy}>
          Add note
        </SocialButton>
        <SocialButton treatment="flat" onClick={onCancel}>Cancel</SocialButton>
      </div>
    </form>
  );
}
