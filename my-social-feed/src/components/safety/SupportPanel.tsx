"use client";

import { useId } from "react";
import { Frame } from "@/components/softtouch/Frame";
import styles from "./SupportPanel.module.css";

interface SupportLine {
  name: string;
  how: "call" | "text" | "chat" | "web";
  contact: string;
  url: string;
}

export interface SupportPanelData {
  headline: string;
  body: string;
  lines: SupportLine[];
  country: string | null;
  results_withheld: boolean;
  withheld_note: string | null;
}

function SupportAction({ line }: { line: SupportLine }) {
  const { how, contact, url } = line;

  if (how === "call" || how === "text") {
    const scheme = how === "call" ? "tel" : "sms";
    return (
      <a className={styles.action} href={`${scheme}:${contact.replace(/\s/g, "")}`}>
        {how} {contact}
      </a>
    );
  }

  return (
    <a className={styles.action} href={url} target="_blank" rel="noopener noreferrer">
      visit {contact}
    </a>
  );
}

export default function SupportPanel({ support }: { support: SupportPanelData }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={styles.panel}>
      <Frame className={styles.frame}>
        <div className={styles.content}>
          <h2 id={headingId} className={styles.heading}>{support.headline}</h2>
          <p className={styles.body}>{support.body}</p>
          <ul className={styles.lines}>
            {support.lines.map((line) => (
              <li key={`${line.name}-${line.how}-${line.contact}`} className={styles.line}>
                <span className="keep-case">{line.name}</span>
                <SupportAction line={line} />
              </li>
            ))}
          </ul>
          {support.results_withheld && support.withheld_note && (
            <p className={styles.note}>{support.withheld_note}</p>
          )}
        </div>
      </Frame>
    </section>
  );
}
