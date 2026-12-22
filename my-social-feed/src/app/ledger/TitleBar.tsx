import Link from "next/link";
import { APP_WORDMARK, FAKE_WORKBOOK_TITLE } from "./constants";
import styles from "./ledger.module.css";

export default function TitleBar() {
  return (
    <header data-testid="ledger-title-bar" className={styles.titleBar}>
      <strong data-testid="ledger-wordmark" className="keep-case">{APP_WORDMARK}</strong>
      <span
        data-testid="ledger-workbook-title"
        className={`${styles.filename} keep-case`}
        title={FAKE_WORKBOOK_TITLE}
      >
        {FAKE_WORKBOOK_TITLE}
      </span>
      <span className={styles.unsaved}>Changes aren&apos;t saved</span>
      <Link href="/" className={styles.back}>Back to RadShift</Link>
    </header>
  );
}
