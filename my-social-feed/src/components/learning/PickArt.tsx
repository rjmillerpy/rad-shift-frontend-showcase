import type { ReactNode } from "react";
import s from "./picks.module.css";

const ink = "#203f40";
const pine = "#315d53";
const paper = "#f8efd9";
const gold = "#f5d992";
const rust = "#a85f42";

function Night() {
  return (
    <>
      <rect width="320" height="148" fill={ink} />
      <circle cx="240" cy="37" r="23" fill={gold} />
      {[32, 83, 171, 209, 289].map((x, i) => (
        <circle key={x} cx={x} cy={15 + (i % 3) * 9} r="1.3" fill={paper} />
      ))}
      <path d="M0 94 60 49 150 91 218 58 270 87 320 51V148H0Z" fill="#30534e" />
      <path d="M0 105Q70 65 160 93T320 82V148H0Z" fill="#46736a" />
      <path d="M0 116H320V148H0Z" fill="#284c4b" />
      <path d="M0 116H320M50 128H267M102 137H192" stroke="#a3bfad" />
    </>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  return (
    <path
      transform={`translate(${x} ${y})`}
      d="M0 0-17 42H-9L-24 73H24L9 42H17Z"
      fill="#142f33"
    />
  );
}

function scene(art: string): ReactNode {
  switch (art) {
    case "jar":
      return (
        <>
          <ellipse cx="160" cy="132" rx="65" ry="6" fill="#b9cec2" />
          <path
            d="M119 28V37Q105 43 105 56V117Q105 131 119 131H201Q215 131 215 117V56Q215 43 201 37V28Z"
            fill="#edf5ed" fillOpacity=".8" stroke="#729b95" strokeWidth="2"
          />
          {[
            { x: 129, y: 62, angle: -24, color: "#96632e" },
            { x: 189, y: 61, angle: 22, color: rust },
            { x: 154, y: 72, angle: -9, color: "#b78a3e" },
          ].map(({ x, y, angle, color }) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`}
              fill="none" stroke={color} strokeWidth="5" strokeLinejoin="round">
              <circle r="10" />
              <path d="M0 10V46H12M0 36H8" />
            </g>
          ))}
          <path d="M114 57V111Q114 121 124 121" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <rect x="114" y="16" width="92" height="14" rx="4" fill={pine} />
          <path d="M120 21H200" stroke="#729b95" strokeWidth="2" />
          <path d="M119 34H201" stroke="#729b95" strokeWidth="2" />
        </>
      );
    case "keys":
      return (
        <>
          <rect x="65" y="12" width="190" height="120" rx="4" fill="#b9cec2" />
          <rect x="68" y="10" width="184" height="119" rx="3" fill={paper} />
          <path d="M84 34H236" stroke="#bcae8c" />
          {[111, 160, 209].map((x, i) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <circle cy="27" r="3" fill={pine} />
              <path d="M0 27V42" stroke={pine} strokeWidth="2" />
              <g fill="none" stroke="#96632e" strokeWidth="5">
                <circle cy="51" r="10" />
                <path d="M0 61V99H12M0 89H8" />
                {i === 1 && <path d="M0 79H8" />}
              </g>
              <text y="118" textAnchor="middle" fill={ink} fontSize="12">
                {["a", "b", "c"][i]}
              </text>
            </g>
          ))}
        </>
      );
    case "cabin":
      return (
        <>
          <Night />
          <Tree x={42} y={34} />
          <Tree x={76} y={43} />
          <Tree x={282} y={40} />
          <path d="M105 64H181V113H105Z" fill={rust} />
          <path d="M91 65 143 31 195 65" fill="#592e2c" stroke="#dfae70" strokeWidth="3" />
          <path d="M136 89H150V113H136Z" fill="#553b32" />
          <path d="M115 73H131V89H115ZM155 73H171V89H155Z" fill={gold} />
          <path d="M123 73V89M115 81H131M163 73V89M155 81H171" stroke={rust} />
        </>
      );
    case "lighthouse":
      return (
        <>
          <Night />
          <path d="M130 42 0 17V75Z" fill={gold} opacity=".35" />
          <path d="M79 119 111 99 167 105 196 119Z" fill="#142f33" />
          <path d="M120 47H140L149 106H111Z" fill={paper} />
          <path d="M117 65H143L146 82H114Z" fill={rust} />
          <rect x="119" y="31" width="22" height="17" fill={gold} />
          <path d="M112 31 130 17 148 31Z" fill={rust} />
        </>
      );
    case "map":
      return (
        <>
          <path d="M55 29 123 15 190 30 265 16V118L190 132 123 117 55 132Z" fill={paper} />
          <path d="M123 15 190 30V132L123 117Z" fill="#e5d6b3" />
          <path d="M64 49Q114 105 171 70T257 89" fill="none" stroke="#729b95" strokeWidth="9" />
          <path d="M86 108Q131 35 159 58T226 45" fill="none" stroke={ink} strokeWidth="3" strokeDasharray="5 6" />
          <path d="M216 35 236 55M236 35 216 55" stroke={rust} strokeWidth="5" />
        </>
      );
    case "clock":
      return (
        <>
          <circle cx="160" cy="74" r="60" fill={ink} />
          <circle cx="160" cy="74" r="53" fill={paper} />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M160 26V33" transform={`rotate(${i * 30} 160 74)`} stroke={pine} strokeWidth="3" />
          ))}
          <path d="M132 55 160 74 190 48" fill="none" stroke={ink} strokeWidth="5" />
          <circle cx="160" cy="74" r="5" fill={rust} />
        </>
      );
    case "letter":
      return <g stroke="#ad8961" strokeWidth="2"><rect x="74" y="24" width="172" height="100" rx="4" fill={paper} /><path d="M74 124 160 60 246 124M74 24 160 89 246 24" fill="#ecd7ad" /><circle cx="160" cy="84" r="12" fill={rust} /></g>;
    case "garden":
      return [78, 121, 160, 199, 242].map((x, i) => (
        <g key={x} transform={`translate(${x} ${34 + (i % 3) * 13})`}>
          <path d="M0 0V87M0 57Q-30 55-22 34Q0 37 0 57M0 43Q24 42 20 21Q0 25 0 43" fill={pine} stroke={pine} strokeWidth="3" />
          <circle r="17" fill={i % 2 ? rust : paper} />
          <circle r="7" fill="#d2a04b" />
        </g>
      ));
    case "moon":
      return <><Night /><path d="M224 121H256M228 129H247M235 137H252" stroke={gold} strokeWidth="3" /></>;
    case "train":
      return <><path d="M0 117H320" stroke={ink} strokeWidth="5" /><rect x="50" y="41" width="212" height="63" rx="14" fill={rust} />{[66, 104, 142, 180, 218].map(x => <rect key={x} x={x} y="52" width="27" height="25" rx="3" fill={paper} />)}{[85, 130, 186, 231].map(x => <circle key={x} cx={x} cy="104" r="12" fill={ink} />)}</>;
    case "cat":
      return <><Night /><path d="M110 119Q108 77 132 71L126 39 150 54H170L194 39 188 71Q212 77 210 119Z" fill="#12292c" /><path d="M139 70H151M169 70H181" stroke={gold} strokeWidth="4" /></>;
    default:
      return <circle cx="160" cy="74" r="39" fill={pine} />;
  }
}

export default function PickArt({ art }: { art: string }) {
  return (
    <svg className={s.art} viewBox="0 0 320 148" aria-hidden="true" focusable="false">
      <rect width="320" height="148" fill="#dfeae1" />
      <path d="M0 120Q80 99 160 119T320 104V148H0Z" fill="#ccdfd5" />
      {scene(art)}
    </svg>
  );
}
