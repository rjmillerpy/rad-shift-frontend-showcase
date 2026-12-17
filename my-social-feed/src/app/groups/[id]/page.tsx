"use client";
import { useParams } from "next/navigation";
import ChatRoom from "./ChatRoom";

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  return <ChatRoom key={id} chatId={Number(id)} />;
}
