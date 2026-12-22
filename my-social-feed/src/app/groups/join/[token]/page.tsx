"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import FloatingButtons from "@/components/FloatingButtons";
import RulesList from "@/components/groups/RulesList";
import { quiet } from "@/components/groups/styles";
import type { ChatPreview } from "@/types/group";

/** An invite link: the chat's name, size and rules, then a choice. */
export default function JoinByLinkPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(true);
  const [preview, setPreview] = useState<ChatPreview | null>(null);
  const [error, setError] = useState("");
  const path = `/groups/join/${encodeURIComponent(token)}`;

  const load = useCallback(async () => {
    if (!localStorage.getItem("token")) {
      setSignedIn(false);
      return;
    }
    try {
      const res = await api.get(path);
      setPreview(res.data);
    } catch (e) {
      setError(errorDetail(e, "This invite link doesn't work any more"));
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load]);

  const join = async () => {
    try {
      const res = await api.post(path, { rules_version: preview?.rules_version });
      router.push(`/groups/${res.data.id}`);
    } catch (e) {
      setError(errorDetail(e, "Couldn't join"));
      void load(); // the rules may have changed while they were being read
    }
  };

  return (
    <main style={{ padding: 20, maxWidth: 560, margin: "auto" }}>
      <FloatingButtons />
      <h1>{preview ? <>Join <span className="keep-case">{preview.name}</span>?</> : "Group chat invite"}</h1>
      {!signedIn && (
        <p>You&apos;ve been invited to a group chat. <Link href="/login">Log in</Link> or <Link href="/signup">sign up</Link>, then open this link again.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {preview && (
        <>
          <p style={quiet}>{preview.member_count} {preview.member_count === 1 ? "person" : "people"} in it now</p>
          {preview.has_someone_i_blocked && <p>Someone you&apos;ve blocked is in this chat.</p>}
          <RulesList rules={preview.rules} />
          {preview.already_in
            ? <Link href={`/groups/${preview.chat_id}`}>You&apos;re already in it: open the chat</Link>
            : <button type="button" onClick={() => void join()}>Accept the rules and join</button>}
        </>
      )}
    </main>
  );
}
