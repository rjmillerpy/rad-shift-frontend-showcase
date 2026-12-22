import Acronyms from "@/components/Acronyms";
import type { AiLabel } from "@/types/post";

const REASONS: Record<AiLabel, string> = {
  author: "The author says this was made with AI.",
  content_credentials: "This post's image says in its own data that it was made by AI.",
  moderator: "A moderator labelled this as made with AI.",
};

export default function AiLabelBadge({ label }: { label: AiLabel | null | undefined }) {
  if (!label) return null;

  return (
    <p className="rs-ai">
      <strong className="keep-case">AI-generated</strong> <span>· <Acronyms text={REASONS[label]} /></span>
    </p>
  );
}
