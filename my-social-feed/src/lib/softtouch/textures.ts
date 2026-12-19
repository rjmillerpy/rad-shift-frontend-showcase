let fibres: string | undefined;
let frost: string | undefined;

function buildFibres(): string {
  let state = 918273;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const paths = ["", "", "", ""];
  const format = (value: number) => value.toFixed(2);

  for (let i = 0; i < 1550; i++) {
    const x = random() * 144;
    const y = random() * 144;
    const angle = random() * Math.PI * 2;
    const length = 1.2 + random() * 5.3;
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    const bend = (random() - 0.5) * 1.9;
    const index = Math.floor(random() * 4);

    for (const ox of [-144, 0, 144]) {
      for (const oy of [-144, 0, 144]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -7 || py < -7 || px > 151 || py > 151) continue;

        paths[index] +=
          `M${format(px)} ${format(py)}` +
          `q${format(dx * 0.5 - Math.sin(angle) * bend)} ` +
          `${format(dy * 0.5 + Math.cos(angle) * bend)} ` +
          `${format(dx)} ${format(dy)}`;
      }
    }
  }

  const content = paths.map((path, index) =>
    `<path d="${path}" stroke="${index < 2 ? "#fff" : "#111"}" ` +
    `stroke-width="${index % 2 ? ".55" : ".85"}" ` +
    `opacity="${index % 2 ? ".65" : ".41"}"/>`,
  ).join("");

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" ' +
    'viewBox="0 0 144 144"><g fill="none" stroke-linecap="round">' +
    content + "</g></svg>";

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function buildFrost(): string | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return undefined;

  const image = context.createImageData(256, 256);
  let state = 82371;

  function random() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  }

  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.round(128 + (random() + random() - 1) * 104);
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }

  context.putImageData(image, 0, 0);
  return `url("${canvas.toDataURL("image/png")}")`;
}

export function installTextures(): () => void {
  const root = document.documentElement;

  fibres ??= buildFibres();
  root.style.setProperty("--fibres", fibres);

  try {
    frost ??= buildFrost();
    if (frost) root.style.setProperty("--glass-frost-tile", frost);
  } catch {
    // The glass material also supplies a CSS micrograin fallback.
  }

  let resolution: MediaQueryList | undefined;

  function syncResolution() {
    resolution?.removeEventListener?.("change", syncResolution);
    const ratio = window.devicePixelRatio || 1;
    root.style.setProperty("--glass-frost-scale", `${128 / ratio}px`);
    resolution = window.matchMedia?.(`(resolution: ${ratio}dppx)`);
    resolution?.addEventListener?.("change", syncResolution);
  }

  syncResolution();

  return () => {
    resolution?.removeEventListener?.("change", syncResolution);
  };
}
