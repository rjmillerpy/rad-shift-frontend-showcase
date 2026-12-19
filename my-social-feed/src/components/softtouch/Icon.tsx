import type { ReactNode } from "react";

const drawings = {
  logo: (
    <>
      <path d="M3 18h4l3-10 5 17 4-20 4 15 3-8h3" strokeWidth="3.2" />
      <circle cx="28" cy="25" r="2.3" fill="currentColor" stroke="none" />
    </>
  ),
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" />,
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  chat: (
    <>
      <path d="M8 19H6l-4 3 1-6a8 8 0 0 1-1-4c0-5 4-8 10-8s10 3 10 8-4 8-10 8a12 12 0 0 1-4-1Z" />
      <path d="M7 10h10M7 14h6" />
    </>
  ),
  bell: <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 8h18c0-1-3-1-3-8ZM10 21h4" />,
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-2a8 6 0 0 1 16 0v2" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20v-1a7 5 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5" />
    </>
  ),
  plus: <path d="M12 4v16M4 12h16" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  settings: (
    <>
      <path d="m9 3 1-2h4l1 2 3 2 2-.2 2 3.5-1 2v3.4l1 2-2 3.5-2-.2-3 2-1 2h-4l-1-2-3-2-2 .2-2-3.5 1-2v-3.4l-1-2L4 4.8 6 5Z"
        transform="translate(2.4 2.4) scale(.8)" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  sliders: (
    <>
      <path d="M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11" />
      <circle cx="11" cy="6" r="2" />
      <circle cx="16" cy="12" r="2" />
      <circle cx="8" cy="18" r="2" />
    </>
  ),
  trend: <path d="m3 17 7-7 4 4 7-8m-6 0h6v6" />,
  check: <path d="m4 12 5 5L20 6" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  right: <path d="m9 5 7 7-7 7" />,
  save: <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-5-7 5Z" />,
  bubbles: (
    <>
      <circle cx="9" cy="10" r="6.5" />
      <circle cx="17.5" cy="16.5" r="4" />
      <circle cx="19" cy="6" r="2" />
      <path d="M5.5 10A3.5 3.5 0 0 1 9 6.5M16 16.5l1-1" />
    </>
  ),
  book: <path d="M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1Zm0 0v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1" />,
  forum: <path d="M2 8 12 3l10 5H2Zm3 3v7m5-7v7m4-7v7m5-7v7M3 21h18" />,
  mosaic: <path d="M3 3h7v11H3zM14 3h7v6h-7zM3 18h7v3H3zM14 13h7v8h-7z" />,
  ledger: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M3 14h18M9 9v11m6-11v11" />
    </>
  ),
  town: <path d="M2 11 8 5l6 6M4 10v10h8V10M7 20v-5h2v5m6-9 3-5 4 6h-2l2 4h-8l2-4h-2Zm3 5v4" />,
  newspaper: <path d="M3 4h15v15a2 2 0 0 0 4 0V8h-4M3 4v15q0 2 2 2h15M6 8h9M6 12h4v5H6zm7 0h2m-2 4h2" />,
  scissors: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="m8 8 13 12M8 16 21 4" />
    </>
  ),
  deck: <path d="M7 3h12v17H7zM4 6H2v16h13v-2m-2-13 3 4-3 4-3-4Z" />,
  tarot: <path d="M5 2h14v20H5zM12 6l1.5 4.5L17 12l-3.5 1.5L12 18l-1.5-4.5L7 12l3.5-1.5Z" />,
  stars: (
    <>
      <path d="M17 3a9 9 0 1 0 4 14A9 9 0 0 1 17 3Z" />
      <path d="M7 7v6m-3-3h6m9-6v6m-3-3h6" />
    </>
  ),
  radio: (
    <>
      <rect x="2" y="7" width="20" height="14" rx="3" />
      <circle cx="8" cy="14" r="3" />
      <path d="M4 7 18 2m-4 10h5m-5 4h5" />
    </>
  ),
  shop: <path d="M3 10 5 4h14l2 6q-2 5-6 1-3 4-6 0-4 4-6-1Zm2 3v8h14v-8m-9 8v-6h4v6M9 11l1-7m5 7-1-7" />,
  detective: (
    <>
      <circle cx="9" cy="10" r="6" />
      <path d="m13 15 8 6M7 9a2 2 0 0 1 4 0c0 2-2 1-2 3m0 1.5h.01" />
    </>
  ),
  network: (
    <>
      <circle cx="5" cy="6" r="2.5" />
      <circle cx="19" cy="5" r="2.5" />
      <circle cx="13" cy="19" r="2.5" />
      <path d="m7.5 6 9-.8m-10 3 5 8.5M18 8l-4 8.5" />
    </>
  ),
  plant: <path d="M12 21v-9M12 15C5 15 3 11 3 6c6 0 9 3 9 9Zm0-4c0-6 3-8 9-8 0 5-3 8-9 8ZM6 21h12" />,
  dungeon: <path d="M3 21V10a9 9 0 0 1 18 0v11H3Zm5 0V11a4 4 0 0 1 8 0v10M3 12h5m8 0h5M12 2v5M5 5l3 3m11-3-3 3" />,
  shuffle: <path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3" />,
  branches: (
    <>
      <circle cx="6" cy="5" r="2.5" />
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="19" r="2.5" />
      <path d="M6 7.5v9M18 7.5c0 6-12 3-12 9" />
    </>
  ),
  like: <path d="M12 21 3.8 13C-1 7 6 1 12 7c6-6 13 0 8.2 6Z" />,
  laugh: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m6 10 2-2 2 2m4 0 2-2 2 2M7 13h10a5 5 0 0 1-10 0Z" />
    </>
  ),
  repost: <path d="M3 11V8a3 3 0 0 1 3-3h14m-4-3 4 3-4 4m5 4v3a3 3 0 0 1-3 3H4m4 3-4-3 4-4" />,
  share: (
    <>
      <circle cx="5" cy="12" r="3" />
      <circle cx="19" cy="5" r="3" />
      <circle cx="19" cy="19" r="3" />
      <path d="m8 11 8-5m-8 7 8 5" />
    </>
  ),
  quote: <path d="M3 6h7v7l-4 5H3l3-5H3Zm11 0h7v7l-4 5h-3l3-5h-3Z" />,
  tag: <path d="M3 3h9l9 9-9 9-9-9ZM8 8h.01" />,
  flag: <path d="M5 22V3m0 1c5-4 8 4 15 0v10c-7 4-10-4-15 0" />,
  slop: <path d="m3 4 18 16M6 7H3v10h4l3 4h4l3-4h3v-2M9 4h6l2 3h4v4" />,
  reply: <path d="M10 5 3 12l7 7v-5c5 0 8 1 11 5 0-8-4-11-11-11Z" />,
  down: <path d="M12 3v17m-7-7 7 7 7-7" />,
  refresh: <path d="M21 10a9 9 0 1 0-2 8M21 4v6h-6" />,
  loading: <path d="M21 12a9 9 0 1 1-9-9" />,
  warning: <path d="M10.5 4a1.7 1.7 0 0 1 3 0L22 19q.6 2-2 2H4q-2.6 0-2-2ZM12 9v5m0 3h.01" />,
  tray: <path d="M3 12 6 5h12l3 7v7H3Zm0 0h5l2 3h4l2-3h5" />,
  attach: <path d="m8 12 7-7a4 4 0 0 1 6 6L11 21A6 6 0 0 1 3 13L14 2m3 6-9 9a2 2 0 0 1-3-3l8-8" />,
  file: <path d="M5 2h9l5 5v15H5Zm9 0v6h5M8 12h8m-8 4h6" />,
  play: <path d="M7 4v16l13-8Z" />,
  music: <path d="M9 17V5l11-2v12M9 17a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3" />,
  back: <path d="M20 12H4m7-7-7 7 7 7" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof drawings;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="i"
      aria-hidden="true"
      focusable="false"
      viewBox={name === "logo" ? "0 0 32 32" : "0 0 24 24"}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {drawings[name]}
    </svg>
  );
}
