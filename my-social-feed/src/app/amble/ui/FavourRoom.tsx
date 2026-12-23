import { useLayoutEffect, useRef, useState } from "react";
import type { InteriorMap } from "../data/schema";
import { isTileBlocked } from "../systems/collision";
import { props, type Layout, type Prop, type Visit } from "../systems/favours";
import { pixels } from "../systems/propArt";
import styles from "./FavourRoom.module.css";

function Room({ room, layout, title, pick }: {
  room: InteriorMap;
  layout: Layout;
  title: string;
  pick?: (prop: Prop) => void;
}) {
  const { width, height } = room;
  const map = useRef<SVGSVGElement>(null);
  const [canPick, setCanPick] = useState(false);

  useLayoutEffect(() => {
    const svg = map.current;
    if (!svg || typeof ResizeObserver === "undefined") return;

    const measure = () => {
      const box = svg.getBoundingClientRect();
      setCanPick(Math.min(box.width / width, box.height / height) >= 44);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [width, height]);

  const description = props.map(p => {
    const { tileX, tileY } = layout[p];
    return p + " in row " + (tileY + 1) + ", column " + (tileX + 1);
  }).join(". ");

  return (
    <figure className={styles.room}>
      <figcaption>{title}</figcaption>
      <div className={styles.floor}>
        <svg
          ref={map}
          viewBox={`0 0 ${width * 10} ${height * 10}`}
          role="img"
          aria-label={title + ". " + description}
          shapeRendering="crispEdges"
        >
          {Array.from({ length: width * height }, (_, i) => {
            const x = i % width;
            const y = Math.floor(i / width);
            const blocked = isTileBlocked(room, x, y);
            return (
              <rect key={i} x={10*x} y={10*y} width="10" height="10"
                fill={blocked ? "#70513c" : y % 2 ? "#dbac7f" : "#e2b88b"}
                stroke={blocked ? "#59402e" : "#c69265"} strokeWidth=".3" />
            );
          })}
          {room.entities.map(e => (
            <g key={e.id} transform={`translate(${e.position.tileX*10} ${e.position.tileY*10})`}>
              {e.type === "npc" ? (
                <>
                  <path fill="#224c40" d="M2 5h6v4H2z" />
                  <path fill="#ffce91" d="M2 1h6v4H2z" />
                  <path fill="#714321" d="M1 1h8v2H1zM3 3h1v1H3zM6 3h1v1H6z" />
                </>
              ) : (
                <path fill="#59786a" stroke="#32493e" d="M1 2h8v6H1z" />
              )}
            </g>
          ))}
          {props.map(p => (
            <g key={p} transform={`translate(${layout[p].tileX*10+1} ${layout[p].tileY*10+2})`}>
              {pick && canPick && (
                <rect x="-1" y="-2" width="10" height="10" fill="transparent"
                  style={{ cursor: "pointer" }} onClick={() => pick(p)} />
              )}
              {pixels(p).map(({ x, y, color }) => (
                <rect pointerEvents="none" key={y*7+x} x={x} y={y} width="1" height="1"
                  fill={"#" + color.toString(16).padStart(6, "0")} />
              ))}
            </g>
          ))}
        </svg>

      </div>
    </figure>
  );
}

export default function FavourRoom({ visit, pick }: {
  visit: Visit;
  pick?: (prop: Prop) => void;
}) {
  return (
    <div className={styles.pair}>
      <Room title="last time" room={visit.room} layout={visit.before} pick={pick} />
      <Room title="now" room={visit.room} layout={visit.now} pick={pick} />
    </div>
  );
}
