import Link from "next/link";
import styles from "./BlackpillControls.module.css";

// `linked={false}` inside a card that is itself a link (a quote preview): no link in a link.
export default function BlackpillBadge({
  blackpill,
  linked = true,
}: {
  blackpill?: boolean;
  linked?: boolean;
}) {
  if (!blackpill) return null;

  return (
    <p className="rs-ai">
      <strong>marked blackpill</strong>{" "}
      <span>· a hopeless take on looks, dating or life. you can hide these again in settings → algorithm.</span>{" "}
      {linked && (
        <Link href="/rules/blackpill" className={styles.badgeLink}>
          What this means
        </Link>
      )}
    </p>
  );
}
