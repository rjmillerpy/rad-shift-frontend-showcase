import { Fragment } from "react";
import Link from "next/link";
import s from "./learning.module.css";

const destinations = [
  { href: "/saved", label: "saved" },
  { href: "/calls", label: "your calls" },
  { href: "/looking-back", label: "looking back" },
] as const;

type Destination = (typeof destinations)[number]["href"];

export default function LearningNav({ current }: { current: Destination }) {
  return (
    <nav className={s.learningNav} aria-label="saved and activity">
      {destinations.map(({ href, label }, index) => (
        <Fragment key={href}>
          {index > 0 && <span aria-hidden="true">·</span>}
          <Link href={href} aria-current={current === href ? "page" : undefined}>
            {label}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}
