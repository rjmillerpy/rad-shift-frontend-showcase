"use client";

import { useState } from "react";
import api from "@/lib/api";
import { Icon } from "@/components/softtouch/Icon";
import { IconCap } from "@/components/softtouch/IconCap";
import { Surface } from "@/components/softtouch/Surface";
import styles from "./club.module.css";

const CLUBS = "/learning/clubs";
const LABEL = "read with a few people";
const ERROR = "couldn't start that. try again?";

type Club = { chat_id: number };
type Props = {
  postId: number;
  signedIn?: boolean;
  className?: string;
  requireSignIn?: (action: () => void) => void;
};

export const navigation = {
  go(url: string) {
    window.location.assign(url);
  },
};

async function findOrCreate(postId: number): Promise<number> {
  const { data } = await api.get<{ clubs: Club[] }>(CLUBS, {
    params: { post_id: postId },
  });
  if (data.clubs.length) return data.clubs[0].chat_id;
  const created = await api.post<Club>(CLUBS, { post_id: postId });
  return created.data.chat_id;
}

export default function ReadTogether({
  postId, signedIn = true, className, requireSignIn,
}: Readonly<Props>) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function start() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const chatId = await findOrCreate(postId);
      navigation.go(`/groups/${chatId}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  function open() {
    if (requireSignIn) return requireSignIn(() => void start());
    if (!signedIn) return navigation.go("/login");
    void start();
  }

  const props = { onClick: open, disabled: busy, "aria-busy": busy };
  const label = busy ? "opening…" : LABEL;
  return (
    <>
      {className ? (
        <button type="button" className={`${className} ${styles.entry}`} {...props}>{label}</button>
      ) : (
        <Surface as="button" type="button" surfaceRole="flat" className={`rs-action ${styles.entry}`} {...props}>
          <IconCap><Icon name="people" /></IconCap>
          <span className="rs-action-caption">{label}</span>
        </Surface>
      )}
      {failed && <span className={styles.error} role="alert">{ERROR}</span>}
    </>
  );
}
