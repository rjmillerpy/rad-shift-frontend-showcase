// The backend's starter widgets (GET /widgets/templates), split into the editor's panels.

export type Starter = {
  name: string;
  description: string;
  category: string;
  language: string;
  icon_emoji: string;
  starter_code: string;
  starter_css: string;
};

export type Panels = { html: string; css: string; js: string };

/** The editor's panels are HTML, CSS and JS, so it can only open HTML starters. */
export const opensInEditor = (starter: Starter) => starter.language === "html";

// A <script> the browser runs as JavaScript; others (WebGL shaders, JSON) are data and stay in the HTML.
const isJavaScript = (script: HTMLScriptElement) =>
  !script.hasAttribute("src") && ["", "text/javascript", "application/javascript"].includes(script.type);

/** Move a starter's inline styles and scripts out of its HTML. */
export function toPanels(starter: Starter): Panels {
  const doc = new DOMParser().parseFromString(starter.starter_code, "text/html");
  const styles = [...doc.querySelectorAll("style")];
  const scripts = [...doc.querySelectorAll("script")].filter(isJavaScript);
  const css = [...styles.map((el) => el.textContent ?? ""), starter.starter_css];
  const js = scripts.map((el) => el.textContent ?? "");
  for (const el of [...styles, ...scripts]) el.remove();
  const join = (parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join("\n");
  return { html: doc.body.innerHTML.trim(), css: join(css), js: join(js) };
}
