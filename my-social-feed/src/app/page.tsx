"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FEED_MODE_LIST, type FeedModeInfo } from "@/lib/feedModes";
import { Frame } from "@/components/softtouch/Frame";
import { Key } from "@/components/softtouch/Key";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import SocialCheckbox from "@/components/social/SocialCheckbox";
import { BRAND_NAME } from "@/lib/brand";
import HomePicks from "@/components/learning/HomePicks";

const modeIcons: Record<string, IconName> = {
  bubbles: "bubbles",
  chronicle: "book",
  agora: "forum",
  mosaic: "mosaic",
  ledger: "ledger",
  amble: "town",
  newspaper: "newspaper",
  zine: "scissors",
  deck: "deck",
  tarot: "tarot",
  astrology: "stars",
  radio: "radio",
  "window-shopping": "shop",
  detective: "detective",
  conspiracy: "network",
  garden: "plant",
  dungeon: "dungeon",
};

export default function FeedChooserPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [remember, setRemember] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("token");
    setToken(stored);
    const saved = localStorage.getItem("preferred_feed");
    const feed = FEED_MODE_LIST.find((item) => item.key === saved);

    if (stored && feed) router.replace(feed.path);
  }, [router]);

  function choose(feed: FeedModeInfo) {
    setSelected(feed.key);
    if (remember) localStorage.setItem("preferred_feed", feed.key);

    router.push(
      token ? feed.path : `/login?redirect=${encodeURIComponent(feed.path)}`,
    );
  }

  return (
    <main className="rs-chooser">
      <Frame className="rs-console">
        <header className="rs-console-head">
          <IconCap accent><Icon name="logo" /></IconCap>
          <div className="rs-console-copy">
            <h1 className="keep-case">{BRAND_NAME}</h1>
            <p>One social network. The same posts, many ways to read them.</p>
          </div>
        </header>

        <div className="rs-console-settings">
          <h2>Choose your experience</h2>
          <SocialCheckbox
            data-testid="remember-choice"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          >
            Remember my choice
          </SocialCheckbox>
        </div>

        <div className="rs-mode-bank" role="group" aria-label="Feed modes">
          {FEED_MODE_LIST.map((feed, index) => (
            <Key
              key={feed.key}
              className="rs-mode"
              data-mode={feed.key}
              data-testid={`feed-${feed.key}`}
              pressed={selected === feed.key}
              onClick={() => choose(feed)}
            >
              <IconCap accent={selected === feed.key}>
                <Icon name={modeIcons[feed.key] ?? "grid"} />
              </IconCap>
              <span className="rs-mode-heading">
                <span className="rs-mode-index" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{feed.name}</strong>
              </span>
              <span className="rs-mode-description">{feed.description}</span>
            </Key>
          ))}
        </div>

        {token && <HomePicks key={token} />}

        <nav className="rs-console-footer" aria-label="More pages">
          {token ? (
            <>
              <Link className="rs-link" href="/profile">Profile</Link>
              <Link className="rs-link" href="/blog">Blog</Link>
              <Link className="rs-link" href="/search">Search</Link>
              <Link className="rs-link" href="/lame">Classic Feed</Link>
            </>
          ) : (
            <>
              <Link className="rs-link" href="/login">Log In</Link>
              <Link className="rs-link" href="/signup">Sign Up</Link>
            </>
          )}
        </nav>
      </Frame>
    </main>
  );
}
