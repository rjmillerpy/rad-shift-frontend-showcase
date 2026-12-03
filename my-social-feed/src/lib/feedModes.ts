/**
 * Every feed mode, in the order the home page offers them.
 *
 * Adding a mode: an entry here, its page under src/app/<key>/ (built on
 * ModeShell and useFeed), and the key in the API's analytics list
 * (app/web_analytics/constants.py FEED_MODES), which refuses unknown modes.
 */
export interface FeedModeInfo {
  key: string;
  name: string;
  path: string;
  description: string;
  /** The home page card's background and accent. */
  color: string;
  accent: string;
  emoji: string;
}

export const FEED_MODE_LIST: readonly FeedModeInfo[] = [
  {
    key: "bubbles",
    name: "Bubbles",
    path: "/bubbles",
    description: "Floating topic bubbles you can explore by clicking into constellations. Calming, visual, non-linear.",
    color: "#1a1a2e",
    accent: "#007bff",
    emoji: "🫧",
  },
  {
    key: "chronicle",
    name: "Chronicle",
    path: "/chronicle",
    description: "Your feed narrated as a story. Posts woven into prose you read like a book, page by page.",
    color: "#2c1810",
    accent: "#d4a017",
    emoji: "📖",
  },
  {
    key: "agora",
    name: "Agora",
    path: "/agora",
    description: "Classic forum-style feed. Numbered posts, threaded replies, old-school internet vibes.",
    color: "#1a4035",
    accent: "#8faa70",
    emoji: "🏛️",
  },
  {
    key: "mosaic",
    name: "Mosaic",
    path: "/mosaic",
    description: "A visual moodboard of posts as tiles. Hover to peek, click to read. See everything at once.",
    color: "#111111",
    accent: "#e74c3c",
    emoji: "🧩",
  },
  {
    key: "ledger",
    name: "Ledger",
    path: "/ledger",
    description: "Your feed disguised as a spreadsheet. Rows, columns, formula bar — perfect when the boss walks by.",
    color: "#0d3d24",
    accent: "#217346",
    emoji: "📊",
  },
  {
    key: "amble",
    name: "Amble",
    path: "/amble",
    description: "Wander a top-down town and bump into content by exploring — signs, buildings, and residents surface posts you didn't expect.",
    color: "#2d3d24",
    accent: "#8fbc8f",
    emoji: "🌳",
  },
  {
    key: "newspaper",
    name: "Newspaper",
    path: "/newspaper",
    description: "Today's posts as a broadsheet front page: a lead story, headlines and columns, laid out fresh each day.",
    color: "#2b2924",
    accent: "#c9b98f",
    emoji: "📰",
  },
  {
    key: "zine",
    name: "Zine",
    path: "/zine",
    description: "A photocopied, cut-and-paste zine: posts as taped-in clippings, a new issue every day.",
    color: "#2a2a2a",
    accent: "#e8e4d8",
    emoji: "✂️",
  },
  {
    key: "deck",
    name: "Deck of Cards",
    path: "/deck",
    description: "One post per playing card. Draw the next card, or go back, with the arrow keys.",
    color: "#0f5132",
    accent: "#f4f1e8",
    emoji: "🃏",
  },
  {
    key: "tarot",
    name: "Tarot",
    path: "/tarot",
    description: "A daily three-card spread drawn from your feed: past, present and future. Turn each card over.",
    color: "#1b1030",
    accent: "#d8b45a",
    emoji: "🔮",
  },
  {
    key: "astrology",
    name: "Astrology",
    path: "/astrology",
    description: "Today's horoscope from your feed: every poster has a sign, every sign gets a reading.",
    color: "#0b1026",
    accent: "#9aa3cf",
    emoji: "♈",
  },
  {
    key: "radio",
    name: "Radio",
    path: "/radio",
    description: "Your feed read aloud, one post after another, like a radio station. Press play and listen.",
    color: "#1a1410",
    accent: "#ffb347",
    emoji: "📻",
  },
];
