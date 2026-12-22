/** Acronyms that keep their capitals inside the lower-case UI. */
const ACRONYM = /\b(AI|SEO|APIs?|IDs?|OG|URLs?)\b/;

/**
 * Site copy held as a plain string (a constant, a label prop) with its
 * acronyms wrapped in keep-case, so "Show AI-generated posts" reads
 * "show AI-generated posts" rather than "show ai-generated posts".
 */
export default function Acronyms({ text }: Readonly<{ text: string }>) {
  const parts = text.split(new RegExp(ACRONYM.source, "g"));
  if (parts.length === 1) return <>{text}</>;
  return <>{parts.map((part, index) => (index % 2 === 1 ? <span key={index} className="keep-case">{part}</span> : part))}</>;
}
