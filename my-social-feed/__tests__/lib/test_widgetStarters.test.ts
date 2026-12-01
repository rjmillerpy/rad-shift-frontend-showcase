import { opensInEditor, toPanels, type Starter } from "@/lib/widgetStarters";

const starter = (starter_code: string, extra: Partial<Starter> = {}): Starter =>
  ({ name: "S", description: "", category: "tool", language: "html", icon_emoji: "", starter_css: "", starter_code, ...extra });

describe("widgetStarters", () => {
  it("splits a whole page into panels", () => {
    const page = "<!DOCTYPE html><html><head><style>a{}</style></head><body><p>hi</p><script>go();</script></body></html>";
    expect(toPanels(starter(page, { starter_css: "b{}" }))).toEqual({ html: "<p>hi</p>", css: "a{}\nb{}", js: "go();" });
  });

  it("splits a fragment, keeping scripts in order", () => {
    expect(toPanels(starter("<i>x</i><script>one();</script><script>two();</script>"))).toEqual({ html: "<i>x</i>", css: "", js: "one();\ntwo();" });
  });

  it("leaves data scripts in the HTML", () => {
    const { html, js } = toPanels(starter('<div></div><script type="x-shader/x-vertex">void main(){}</script>'));
    expect(html).toContain("x-shader/x-vertex");
    expect(js).toBe("");
  });

  it("opens only html starters", () => {
    expect(opensInEditor(starter(""))).toBe(true);
    expect(opensInEditor(starter("", { language: "react" }))).toBe(false);
  });
});
