import { useEffect, useState, type FormEvent } from "react";
import api from "@/lib/api";
import {
  CALL_LIMIT, CALLS, LOCAL_NOON, MS_PER_SECOND, YEARS_AHEAD,
  confidenceLabels, type Confidence,
} from "@/components/feedMode/learning";
import s from "@/components/feedMode/learning.module.css";

type SourcePost = {
  text?: unknown;
  username?: unknown;
  user?: { username?: unknown } | null;
};

type Preview = { id: number; text: string; username: string };
type Props = { postId: number | null; refresh: () => void };
const levels = Object.keys(confidenceLabels) as Confidence[];

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function bounds() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const last = new Date(today);
  last.setFullYear(today.getFullYear() + YEARS_AHEAD);
  if (last.getMonth() !== today.getMonth()) last.setDate(0);
  return { min: localDate(tomorrow), max: localDate(last) };
}

function noon(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, LOCAL_NOON).getTime() / MS_PER_SECOND;
}

function usePost(postId: number | null) {
  const [post, setPost] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(postId !== null);

  useEffect(() => {
    if (postId === null) return;
    let current = true;
    api.get<{ post?: SourcePost }>(`/posts/${postId}`).then((res) => {
      const data = res.data?.post;
      if (!current || typeof data?.text !== "string") return;
      const author = typeof data.user?.username === "string"
        ? data.user.username : data.username;
      setPost({
        id: postId,
        text: data.text,
        username: typeof author === "string" ? author : "",
      });
    }).catch(() => {
      if (current) setPost(null);
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [postId]);

  return { post, loading };
}

function PostPreview({ post }: { post: Preview }) {
  return (
    <div>
      {post.username && (
        <div className={s.row}>
          <span aria-hidden="true" className={s.avatar}>{post.username.slice(0, 2)}</span>
          <strong className="keep-case">{post.username}</strong>
        </div>
      )}
      <p className={`${s.words} keep-case`}>{post.text}</p>
      <div className={s.divider} />
    </div>
  );
}

function ConfidencePicker({ value, change }: {
  value: Confidence | null;
  change: (value: Confidence | null) => void;
}) {
  return (
    <fieldset className={s.choices}>
      <legend><strong>how sure are you?</strong> optional</legend>
      <div className={s.row}>
        {levels.map(level => (
          <button key={level} type="button" className={s.key}
            aria-pressed={value === level}
            onClick={() => change(value === level ? null : level)}>
            {confidenceLabels[level]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function useDraft({ postId, refresh }: Props) {
  const { post, loading } = usePost(postId);
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  function clear() {
    setText("");
    setDate("");
    setConfidence(null);
    setFailed(false);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loading || !text.trim() || !date) return;
    const { min, max } = bounds();
    if (date < min || date > max) return setFailed(true);
    setBusy(true);
    setFailed(false);
    try {
      await api.post(CALLS, {
        text, due_at: noon(date),
        ...(confidence && { confidence }),
        ...(post && { post_id: post.id }),
      });
      clear();
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return { post, loading, text, setText, date, setDate, confidence, setConfidence,
    busy, failed, clear, submit };
}

export default function CallForm(props: Props) {
  const draft = useDraft(props);
  return (
    <form className={s.tile} onSubmit={draft.submit}>
      {draft.post && <PostPreview post={draft.post} />}
      <fieldset className={s.choices} disabled={draft.busy}>
        <label className={s.field}>
          <strong>what’s your call?</strong>
          <textarea className="keep-case" required minLength={1} maxLength={CALL_LIMIT}
            rows={3} value={draft.text} onChange={e => draft.setText(e.target.value)} />
        </label>
        <label className={s.field}>
          bring it back
          <input type="date" required {...bounds()} value={draft.date}
            onChange={e => draft.setDate(e.target.value)} />
        </label>
        <ConfidencePicker value={draft.confidence} change={draft.setConfidence} />
        <div className={s.row}>
          <button className={`${s.key} ${s.primary}`} type="submit"
            disabled={draft.loading || !draft.text.trim() || !draft.date}>save my call</button>
          <button type="button" onClick={draft.clear}>cancel</button>
        </div>
      </fieldset>
      {draft.failed && <p role="alert">couldn’t save that. try again?</p>}
    </form>
  );
}
