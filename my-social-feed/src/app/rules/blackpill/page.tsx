import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import styles from "./page.module.css";

export default function BlackpillRulesPage() {
  return (
    <main className={styles.page}>
      <FloatingButtons />
      <h1>What &quot;blackpill&quot; means here</h1>
      <p className={styles.intro}>
        A blackpill post pushes the view that a person&apos;s life, looks or dating
        prospects are hopeless and that nothing can change it.
      </p>

      <section>
        <h2>What isn&apos;t blackpill</h2>
        <p>These are never marked, so they&apos;re never buried:</p>
        <ul>
          <li>Saying you feel low</li>
          <li>Asking for help</li>
          <li>Sharing your recovery</li>
          <li>Criticising the blackpill ideology</li>
        </ul>
      </section>

      <section>
        <h2>What happens to a marked post</h2>
        <ul>
          <li>It&apos;s hidden by default everywhere posts are picked for you: every feed, Amble, search and &quot;from the other side&quot;.</li>
          <li>Adults can choose to see these posts in Settings → Algorithm. People under 18 can&apos;t.</li>
          <li>If you&apos;ve chosen to see them, the post carries a &quot;marked blackpill&quot; label, and so does a quote of it.</li>
        </ul>
      </section>

      <section>
        <h2>Who marks a post</h2>
        <ul>
          <li>The person who wrote it can mark their own post.</li>
          <li>Anyone can report a post with the reason &quot;Blackpill&quot;. A moderator decides.</li>
          <li>A moderator&apos;s label can be appealed, like any other decision, from <Link href="/standing">Decisions about you</Link>.</li>
        </ul>
      </section>

      <section>
        <h2>Not the same as the safety rule</h2>
        <p>
          Posts that encourage suicide or self-harm, or give methods, are against
          the <Link href="/rules">site rules</Link> and are removed, never just labelled.
        </p>
      </section>

      <p className={styles.support}>
        If you&apos;re struggling, you don&apos;t have to go through it alone:{" "}
        <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
          Find A Helpline
        </a>{" "}
        lists free, confidential support in your country.
      </p>
    </main>
  );
}
