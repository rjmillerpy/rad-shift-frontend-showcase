import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const destination = resolve(project, "src/styles/softtouch");
const publicMaterials = resolve(project, "public/softtouch/materials");
const legacyMaterials = resolve(destination, "materials");

const ids = [
  "rubber", "felt", "leather", "glass", "ceramic", "walnut",
  "marble", "paper", "linen", "carbon", "aluminium", "obsidian",
];

function between(value, start, end) {
  const first = value.indexOf(start);
  const last = value.indexOf(end, first + start.length);

  if (first < 0 || last < 0) {
    throw new Error(`Missing source section ${start} / ${end}`);
  }

  return value.slice(first + start.length, last);
}

function rewrite(value) {
  return value
    .replaceAll("../textures/baked/", "/textures/baked/")
    .replaceAll("../textures/render/out/", "/textures/parts/")
    .replaceAll('"DM Sans",Arial,sans-serif', "var(--font-dm-sans),Arial,sans-serif")
    .replaceAll("Fraunces,Georgia,serif", "var(--font-fraunces),Georgia,serif");
}

/**
 * The material swatches are only shown by the material switcher (the shell's
 * settings menu and /design), so they are served as their own stylesheet that
 * the switcher loads when it first appears (src/lib/softtouch/sampleSheet.ts),
 * not bundled into every page.
 */
function publishSamples() {
  const parts = ["samples.css", "sample-details.css"]
    .map((name) => resolve(destination, name))
    .filter((path) => existsSync(path))
    .map((path) => readFileSync(path, "utf8").trim());
  const target = resolve(project, "public/softtouch/samples.css");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `@layer softtouch {\n${parts.join("\n\n")}\n}\n`, "utf8");
}

function write(name, value) {
  const path = resolve(destination, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${value.trim()}\n`, "utf8");
}

function validateModule(id, css) {
  if (
    !css.includes(`:root[data-material="${id}"]`) ||
    !css.includes("--fx-sh-3:") ||
    !css.includes("--mat-raised:")
  ) {
    throw new Error(`Incomplete module ${id}`);
  }
}

function splitSampleDetails(css) {
  const details = [];

  const material = css.replace(
    /^\.finish\[data-material="[^"]+"\][^{]*\{[^}]*\}/gm,
    (rule) => {
      details.push(rule);
      return "";
    },
  );

  return {
    material: material.trim(),
    details,
  };
}

function emitMaterials(output, migrate = false) {
  const details = [];

  for (const id of ids) {
    const css = output.get(id);
    if (!css) throw new Error(`Missing material ${id}`);

    validateModule(id, css);
  }

  mkdirSync(publicMaterials, { recursive: true });

  for (const id of ids) {
    const css = output.get(id);
    const extracted = splitSampleDetails(css);

    details.push(...extracted.details);

    const target = resolve(publicMaterials, `${id}.css`);

    if (migrate) {
      const old = resolve(legacyMaterials, `${id}.css`);
      if (existsSync(old) && !existsSync(target)) {
        renameSync(old, target);
      }
    }

    writeFileSync(
      target,
      `@layer softtouch {\n${extracted.material}\n}\n`,
      "utf8",
    );
  }

  write("sample-details.css", details.join("\n\n"));

  if (migrate && existsSync(legacyMaterials)) {
    for (const id of ids) {
      const original = resolve(legacyMaterials, `${id}.css`);

      if (existsSync(original)) {
        throw new Error(
          `Both source and destination exist for ${id}. Review ${original} before removing it.`,
        );
      }
    }

    if (readdirSync(legacyMaterials).length === 0) {
      rmdirSync(legacyMaterials);
    }
  }
}

function migrateExisting() {
  const output = new Map();

  if (!existsSync(legacyMaterials)) {
    const complete = ids.every((id) =>
      existsSync(resolve(publicMaterials, `${id}.css`)),
    );

    if (complete && existsSync(resolve(destination, "sample-details.css"))) {
      console.log("Public Soft Touch materials are already installed.");
      return;
    }

    throw new Error("Missing Part 1 material directory.");
  }

  for (const id of ids) {
    const original = resolve(legacyMaterials, `${id}.css`);
    const target = resolve(publicMaterials, `${id}.css`);

    if (existsSync(target)) {
      throw new Error(`Refusing to overwrite existing ${target} during migration.`);
    }

    output.set(id, readFileSync(original, "utf8"));
  }

  emitMaterials(output, true);
  console.log(`Moved ${ids.length} materials into public/softtouch/materials.`);
}

function importMockup(source) {
  const html = readFileSync(source, "utf8");

  const modules = between(
    html,
    "/* ==MATERIAL MODULES START== */",
    "/* ==MATERIAL MODULES END== */",
  );

  const starts = [
    ...modules.matchAll(/^:root\[data-material="([^"]+)"\]\s*\{/gm),
  ];

  if (
    starts.length !== ids.length ||
    new Set(starts.map((match) => match[1])).size !== ids.length ||
    starts.some((match) => !ids.includes(match[1]))
  ) {
    throw new Error("The approved material registry and CSS modules differ.");
  }

  const feltFix = modules.match(
    /:root\[data-material="felt"\]\[data-mood="light"\] \.tab\.posttab\{[^}]+\}/,
  )?.[0];

  const sharedFix = modules.match(
    /:root\[data-mood="light"\] \.mine time\{[^}]+\}/,
  )?.[0];

  const samples = [];
  const output = new Map();

  for (const [index, match] of starts.entries()) {
    const id = match[1];
    let css = modules.slice(match.index, starts[index + 1]?.index ?? modules.length);

    if (feltFix) css = css.replace(feltFix, "");

    css = css
      .replace(/\/\* Claude: felt light-mood Post caption ink[^]*?\*\//g, "")
      .replace(/(?:\s*\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/\s*)+$/g, "")
      .trim();

    if (id === "felt" && feltFix) css += `\n${feltFix}`;

    const roots = new RegExp(
      `^:root\\[data-material="${id}"\\]((?:\\[data-(?:mood|theme)="[^"]+"\\])?)\\s*\\{([^}]*)\\}`,
      "gm",
    );

    for (const root of css.matchAll(roots)) {
      const prefix = root[1] ? `:where(:root${root[1]}) ` : "";

      samples.push(
        `${prefix}.finish[data-sample="${id}"]{${root[2]}}`,
      );
    }

    validateModule(id, css);
    output.set(id, rewrite(css));
  }

  const firstStyle = between(html, "<style>", "</style>");
  const tokens = firstStyle
    .slice(firstStyle.indexOf(':root,[data-theme="plum"]'))
    .replace("--strip-height:96px;", "")
    .trim();

  const shared = between(
    html,
    '<style id="swatch-modules"></style>',
    "</style>",
  ).replace(/^\s*<style>/, "");

  const defaults = shared.slice(
    0,
    shared.indexOf("*{box-sizing:border-box}"),
  );

  const helpers = between(
    shared,
    "svg{display:block;flex-shrink:0}",
    "/* The host owns layout",
  );

  const surfaces = shared.slice(
    shared.indexOf("/* The host owns layout"),
    shared.indexOf(".plate,.mode{--corner-space:27px}"),
  );

  const accessories = shared.slice(
    shared.indexOf(".led{\n"),
    shared.indexOf(".divider{"),
  );

  const switchers = shared.slice(
    shared.indexOf(".preview-group{"),
    shared.indexOf(".preview>.holes{"),
  );

  const accessibility = shared.slice(
    shared.indexOf("/* Material-specific backdrop fallbacks"),
  );

  if (
    !tokens.includes("--ground:#211b29") ||
    !surfaces.includes("--fx-shift:") ||
    !surfaces.includes(".icon-cap") ||
    !switchers.includes(".preview-menu") ||
    !accessibility.includes("forced-colors:active")
  ) {
    throw new Error("The supplied HTML does not match the approved framework.");
  }

  const base = `
.surface {
  box-sizing:border-box;
  font-family:var(--font-dm-sans),Arial,sans-serif;
  color:var(--st-ink,var(--ink));
}
:where(.surface) :where(svg){display:block;flex-shrink:0}
:where(.surface) :where(h1,h2,h3,p,figure){margin:0}
:where(.surface) :where(h1,h2,h3){line-height:1.2}
:is(button,a).surface {
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  min-height:44px;
  min-width:44px;
  text-decoration:none;
  transition:transform .17s ease,color .17s ease,background-color .17s ease;
  -webkit-tap-highlight-color:transparent;
}
button.surface {
  cursor:pointer;
  padding:0;
  font:inherit;
  font-weight:600;
  border:0;
  background:none;
  margin:0;
}
button.surface:disabled{cursor:default}
`;

  const scopedHelpers = helpers
    .replace("h1,h2,h3,p,figure{margin:0}", "")
    .replace("h1,h2,h3{line-height:1.2}", "");

  const scopedSurfaces = surfaces
    .replace(
      ":is(button,a):hover{",
      ":is(button,a).surface:hover{",
    )
    .replace(
      ":where(button,a,input,select,[tabindex]):focus-visible",
      ":where(.surface,.surface button,.surface a,.surface input,.surface select,.surface textarea,.surface [tabindex]):focus-visible",
    )
    .replace(
      "input:focus-visible{",
      ".well :is(input,textarea,select):focus-visible{",
    )
    .replace(
      "input::placeholder{",
      ".well :is(input,textarea)::placeholder{",
    )
    .replace(
      /\.paper button:hover\{[^}]*\}/g,
      "",
    );

  const scopedAccessibility = accessibility
    .replaceAll(
      "*,*::before,*::after",
      ".surface,.surface *,.surface::before,.surface::after,.surface *::before,.surface *::after",
    )
    .replace(
      ":root :is(button,a):hover,:root :is(button,a):active,:root .is-down",
      ":root :is(button,a).surface:hover,:root :is(button,a).surface:active,:root .surface.is-down",
    )
    .replace(
      "button,a,input,select,.well,.preview,.preview-menu,.profile-tabs,.bubble,.warning,.note",
      "button.surface,a.surface,.well,.well input,.well textarea,.well select,.preview-menu,.profile-tabs,.bubble,.warning,.note",
    )
    .replace(
      '[aria-pressed="true"],[aria-selected="true"],[aria-current="page"]',
      '.surface[aria-pressed="true"],.surface[aria-selected="true"],.surface[aria-current="page"]',
    )
    .replace(
      ":focus-visible{",
      ":is(.surface,.surface *):focus-visible{",
    );

  const framework = rewrite([
    tokens,
    defaults,
    base,
    scopedHelpers,
    scopedSurfaces,
    accessories,
    switchers,
    sharedFix ?? "",
    scopedAccessibility,
  ].join("\n\n"));

  const defsSource = between(
    html,
    "<!-- ==MATERIAL SVG DEFS== -->",
    '<symbol id="logo"',
  );

  const filters = new Map();

  for (const match of defsSource.matchAll(/<filter id="([^"]+)"[^]*?<\/filter>/g)) {
    if (!filters.has(match[1])) filters.set(match[1], match[0]);
  }

  const requiredFilters = new Set();

  for (const css of output.values()) {
    for (const match of css.matchAll(/url\(#([^)]+)\)/g)) {
      requiredFilters.add(match[1]);
    }
  }

  for (const id of requiredFilters) {
    if (!filters.has(id)) throw new Error(`Missing SVG filter ${id}`);
  }

  const filterMarkup = [...requiredFilters]
    .map((id) => filters.get(id))
    .join("\n");

  write("framework.css", framework);
  write("samples.css", rewrite(samples.join("\n\n")));
  emitMaterials(output);

  const definitionsPath = resolve(project, "src/lib/softtouch/filterMarkup.ts");
  mkdirSync(dirname(definitionsPath), { recursive: true });

  writeFileSync(
    definitionsPath,
    `// Generated from the approved Soft Touch SVG definitions.\nexport const FILTER_MARKUP = ${JSON.stringify(filterMarkup)};\n`,
    "utf8",
  );

  console.log(
    `Imported ${ids.length} materials and ${requiredFilters.size} SVG filters.`,
  );
}

if (process.argv[2] === "--migrate") {
  migrateExisting();
  publishSamples();
} else {
  importMockup(resolve(process.argv[2] ?? "softtouch.html"));
  publishSamples();
}
