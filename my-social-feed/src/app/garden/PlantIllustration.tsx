import React from "react";
import type { Species, Stage } from "./plants";

type Props = {
  species: Species;
  stage: Stage;
  seed: number;
};

const FLOWERS: Record<Species["name"], {
  petal: string;
  shade: string;
  center: string;
  count: number;
}> = {
  Tulip: { petal: "#ff927c", shade: "#c84445", center: "#ffe6a4", count: 3 },
  Sunflower: { petal: "#ffcf47", shade: "#e79423", center: "#663b21", count: 12 },
  Rose: { petal: "#fa8294", shade: "#b93250", center: "#ffbfbc", count: 7 },
  Hibiscus: { petal: "#ff887c", shade: "#c34855", center: "#ffe198", count: 5 },
  Blossom: { petal: "#ffd3e0", shade: "#e88ca8", center: "#ad594c", count: 5 },
  Daisy: { petal: "#fffdf0", shade: "#dedac1", center: "#efaa28", count: 9 },
};

function Flower({ species }: { species: Species }) {
  const colors = FLOWERS[species.name];

  if (species.name === "Tulip") {
    return (
      <g>
        <path d="M-17-12 Q-10-10-5-5 L0-18 7-5 17-12 Q18 13 0 14 Q-18 12-17-12Z"
          fill={colors.shade} />
        <path d="M-15-9 Q-8-6 0 5 Q8-6 15-9 Q13 13 0 14 Q-13 12-15-9Z"
          fill={colors.petal} />
        <path d="M-8-1 Q-5 7 1 10" fill="none" stroke="#ffd0b6" strokeWidth="2" />
      </g>
    );
  }

  return (
    <g>
      {Array.from({ length: colors.count }, (_, index) => (
        <g key={index} transform={`rotate(${index * 360 / colors.count})`}>
          <ellipse
            cy="-11"
            rx={colors.count > 7 ? 4.4 : 8.2}
            ry={species.name === "Rose" ? 10 : 11}
            fill={index % 2 ? colors.shade : colors.petal}
          />
          <path d="M0-5 Q-2-12 0-18" fill="none" stroke="#fff" strokeOpacity=".3" />
        </g>
      ))}
      <circle r={species.name === "Sunflower" ? 9 : 6} fill={colors.center} />
      <circle cx="-2" cy="-2" r="2.5" fill="#fff" opacity=".32" />
      {species.name === "Rose" && (
        <path d="M-7 1 C-5-8 7-7 6 0 S-5 7-3 0 Q0-3 2 0"
          fill="none" stroke={colors.shade} strokeWidth="3" strokeLinecap="round" />
      )}
    </g>
  );
}

export default function PlantIllustration({ species, stage, seed }: Props) {
  const variation = Math.abs(seed) % 5;
  const lean = (variation - 2) * 2.5;
  const leaf = variation % 2 ? "#95c960" : "#a6d56c";
  const deepLeaf = variation % 2 ? "#4f9a52" : "#5da358";
  const flowerColor = FLOWERS[species.name];

  return (
    <svg
      className="garden-plant-art"
      viewBox="0 0 108 108"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="54" cy="94" rx="29" ry="6" fill="#28190f" opacity=".42" />
      <path d="M24 93 Q42 84 56 88 T86 93 Q54 101 24 93Z" fill="#89603e" />
      <path d="M29 92 Q43 87 51 90 M65 91 l9 1"
        fill="none" stroke="#b28b5d" strokeWidth="2" strokeLinecap="round" />

      {stage === "Seed" ? (
        <g transform={`translate(${54 + lean} 77) rotate(${lean * 3})`}>
          <path d="M-13 5 C-20-6-8-17 6-17 C19-16 21-3 12 7 Q0 17-13 5Z"
            fill="#e0ab67" stroke="#59361e" strokeWidth="2.5" />
          <path d="M-11 5 Q-13-8 7-14 Q-1-5 4 8 Q-3 12-11 5Z" fill="#f7cf8d" />
          <path d="M3 7 Q-2-4 8-14" stroke="#85502b" strokeWidth="2" fill="none" />
          <path d="M-8-3 Q-6-9 0-10" stroke="#fff0bb" strokeWidth="3"
            fill="none" strokeLinecap="round" />
          <circle cx="-24" cy="9" r="2" fill="#c9a277" />
          <circle cx="22" cy="12" r="2.5" fill="#c9a277" />
        </g>
      ) : stage === "Tree" ? (
        <g transform={`rotate(${lean / 2} 54 90)`}>
          <path d="M46 93 Q54 72 50 48 L57 40 Q55 73 63 93Z"
            fill="#bd8351" stroke="#693f27" strokeWidth="2" />
          <path d="M54 77 Q53 58 35 47 M55 66 Q62 48 76 43"
            stroke="#b87843" strokeWidth="6" strokeLinecap="round" fill="none" />
          <g fill="#377b49" stroke="#2d5f3b" strokeWidth="1.5">
            <circle cx="31" cy="47" r="20" />
            <circle cx="77" cy="45" r="21" />
            <circle cx="55" cy="29" r="25" />
            <circle cx="54" cy="50" r="22" />
          </g>
          <g fill={deepLeaf}>
            <circle cx="30" cy="40" r="16" />
            <circle cx="75" cy="38" r="17" />
            <circle cx="52" cy="25" r="20" />
            <circle cx="52" cy="45" r="18" />
          </g>
          <g fill={leaf}>
            <ellipse cx="41" cy="20" rx="10" ry="6" transform="rotate(-30 41 20)" />
            <ellipse cx="25" cy="38" rx="8" ry="4" transform="rotate(-30 25 38)" />
            <ellipse cx="68" cy="30" rx="8" ry="4" />
          </g>
          {[[34, 49], [55, 30], [74, 49], [51, 56]].map(([x, y]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(.28)`}>
              <Flower species={species} />
            </g>
          ))}
        </g>
      ) : (
        <g transform={`rotate(${lean} 54 92)`}>
          <path
            d={stage === "Sprout"
              ? "M54 92 Q58 74 51 61"
              : "M54 92 Q47 66 55 32"}
            fill="none"
            stroke="#397344"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d={stage === "Sprout"
              ? "M53 91 Q57 75 50 62"
              : "M53 91 Q46 66 54 33"}
            fill="none"
            stroke="#a4d777"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          <g transform={stage === "Sprout" ? "translate(0 6)" : undefined}>
            <path d="M53 76 Q24 80 20 53 Q43 50 53 76Z"
              fill={deepLeaf} stroke="#386d40" strokeWidth="1.5" />
            <path d="M53 76 Q33 65 24 56"
              fill="none" stroke="#c2e891" strokeWidth="1.7" />
            <path d="M53 68 Q57 42 87 44 Q82 70 53 68Z"
              fill={leaf} stroke="#386d40" strokeWidth="1.5" />
            <path d="M54 68 Q68 52 82 47"
              fill="none" stroke="#e1f6ae" strokeWidth="1.7" />
          </g>

          {stage !== "Sprout" && (
            <path d="M53 51 Q28 48 32 31 Q50 33 53 51Z"
              fill={leaf} stroke="#386d40" strokeWidth="1.5" />
          )}

          {stage === "Bud" && (
            <g>
              <path d="M55 39 Q35 26 55 12 Q74 26 55 39Z"
                fill={flowerColor.petal} stroke={flowerColor.shade} strokeWidth="2" />
              <path d="M55 40 Q42 37 41 26 Q50 30 55 35 Q60 30 68 26 Q67 38 55 40Z"
                fill={deepLeaf} />
            </g>
          )}

          {stage === "Bloom" && (
            <g transform="translate(55 27)">
              <Flower species={species} />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
