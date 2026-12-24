import type { ChatKind } from "@/types/group";
import layout from "./chatLayout.module.css";
import { quiet } from "./styles";

export default function AnnouncementNotice({ kind }: Readonly<{ kind?: ChatKind }>) {
  if (kind === "group") return null;

  if (!kind) return (
    <p style={quiet}>
      in announcement chats, only named posters post. you can react and
      reply in open threads. notifications start off there.
    </p>
  );

  return (
    <div className={layout.note}>
      <strong>announcements · a few people post here.</strong>
      <p>you can react and join a thread when it’s open.</p>
      <small>notifications start off. you can leave quietly anytime.</small>
    </div>
  );
}
