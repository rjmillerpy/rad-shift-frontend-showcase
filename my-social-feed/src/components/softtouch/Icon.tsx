import type { ReactNode } from "react";

const drawings = {
  logo: (
    <>
      <path
        d="M3 18h4l3-10 5 17 4-20 4 15 3-8h3"
        strokeWidth="3.2"
      />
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
      <path
        d="m9 3 1-2h4l1 2 3 2 2-.2 2 3.5-1 2v3.4l1 2-2 3.5-2-.2-3 2-1 2h-4l-1-2-3-2-2 .2-2-3.5 1-2v-3.4l-1-2L4 4.8 6 5Z"
        transform="translate(2.4 2.4) scale(.8)"
      />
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
