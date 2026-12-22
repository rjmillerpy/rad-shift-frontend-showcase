const DESCRIPTION = "Automated account: posts are made by a program";

export default function AutomatedBadge({ automated }: { automated?: boolean }) {
  if (!automated) return null;

  return (
    <span
      className="rs-ai"
      role="img"
      aria-label={DESCRIPTION}
      title={DESCRIPTION}
    >
      <strong>Automated</strong>
    </span>
  );
}
