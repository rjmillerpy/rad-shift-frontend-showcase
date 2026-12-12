/**
 * Starter pages for the profile canvas, so nobody faces two empty boxes.
 * Plain HTML and CSS only: no scripts (they'd be cleaned out) and no images
 * from other sites (the canvas can't load them); everything here is drawn
 * with gradients, borders and animation.
 */
export type CanvasTemplate = Readonly<{ name: string; html: string; css: string }>;

const GLITTER: CanvasTemplate = {
  name: "Glitter 2003",
  html: `<div class="glitter">
  <marquee scrollamount="4">✨ welcome 2 my page ✨ thanks 4 stopping by ✨</marquee>
  <h1>xoxo <span class="shine">your name</span> xoxo</h1>
  <p class="mood">current mood: <b>sparkly</b> ★ listening to: <i>your favourite song</i></p>
  <div class="boxes">
    <div class="box"><h2>about me</h2><p>Write anything here. Likes, dislikes, a quote you love.</p></div>
    <div class="box"><h2>my faves</h2><ul><li>glitter</li><li>long phone calls</li><li>this website</li></ul></div>
  </div>
  <p class="stars">☆ ★ ☆ ★ ☆</p>
</div>`,
  css: `body{background:linear-gradient(135deg,#ff9ad5,#c79bff,#9ad8ff);color:#4a1050;font-family:"Comic Sans MS","Trebuchet MS",cursive}
.glitter{text-align:center}
marquee{background:#fff6;border:2px dashed #fff;border-radius:20px;padding:4px;font-weight:bold}
h1{font-size:2em;text-shadow:2px 2px #fff,4px 4px #ff4fa3}
.shine{background:linear-gradient(90deg,#ff4fa3,#ffd84f,#4fd8ff,#ff4fa3);background-size:300%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 3s linear infinite}
@keyframes shine{to{background-position:300%}}
.boxes{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
.box{background:#fffc;border:3px double #ff4fa3;border-radius:16px;padding:10px 14px;max-width:260px;text-align:left}
.box h2{margin:0 0 6px;font-size:1.1em;color:#d6247f}
.stars{font-size:1.6em;letter-spacing:8px;animation:twinkle 1.2s steps(2) infinite}
@keyframes twinkle{50%{opacity:.3}}`,
};

const ARCADE: CanvasTemplate = {
  name: "Arcade",
  html: `<div class="cab">
  <h1>PLAYER 1</h1>
  <p class="blink">INSERT COIN</p>
  <table>
    <tr><th>RANK</th><th>NAME</th><th>SCORE</th></tr>
    <tr><td>1ST</td><td>YOU</td><td>999999</td></tr>
    <tr><td>2ND</td><td>???</td><td>123450</td></tr>
    <tr><td>3RD</td><td>???</td><td>042000</td></tr>
  </table>
  <p>NOW PLAYING: your favourite game</p>
</div>`,
  css: `body{background:#05010f;color:#39ff14;font-family:"Courier New",monospace;text-transform:uppercase}
.cab{border:4px solid #ff2bd6;box-shadow:0 0 16px #ff2bd6,inset 0 0 16px #2bd9ff;border-radius:12px;padding:16px;text-align:center;position:relative;overflow:hidden}
.cab::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(transparent 0 2px,#0005 2px 4px);pointer-events:none}
h1{color:#ffe14d;text-shadow:0 0 8px #ffe14d;letter-spacing:6px}
.blink{animation:blink 1s steps(1) infinite;color:#2bd9ff}
@keyframes blink{50%{visibility:hidden}}
table{margin:12px auto;border-collapse:collapse}
th,td{padding:4px 14px}
th{color:#ff2bd6}`,
};

const ZINE: CanvasTemplate = {
  name: "Zine",
  html: `<div class="zine">
  <h1 class="cut">THE <span>ME</span> ISSUE</h1>
  <div class="note tilt-l"><h2>who?</h2><p>A few lines about you, typed on a borrowed typewriter.</p></div>
  <div class="note tilt-r"><h2>currently</h2><p>Reading · making · thinking about</p></div>
  <p class="stamp">FREE · TAKE ONE</p>
</div>`,
  css: `body{background:#f3ecd8 repeating-linear-gradient(0deg,#0000 0 23px,#0001 23px 24px);color:#1d1a16;font-family:"Courier New",monospace}
.zine{max-width:560px;margin:0 auto}
.cut{font-family:Impact,"Arial Black",sans-serif;font-size:2.4em;letter-spacing:2px}
.cut span{background:#1d1a16;color:#f3ecd8;padding:0 8px;transform:rotate(-3deg);display:inline-block}
.note{background:#fff;padding:10px 14px;margin:14px 0;box-shadow:3px 3px 0 #1d1a16;border:1px solid #1d1a16}
.note h2{margin:0 0 4px;font-size:1em;text-decoration:underline wavy #d33}
.tilt-l{transform:rotate(-1.5deg)}
.tilt-r{transform:rotate(1.2deg);margin-left:40px}
.stamp{display:inline-block;border:3px solid #d33;color:#d33;padding:2px 10px;transform:rotate(-8deg);font-weight:bold}`,
};

const SPACE: CanvasTemplate = {
  name: "Starfield",
  html: `<div class="sky">
  <div class="planet" aria-hidden="true"></div>
  <h1>signal from <span>your name</span></h1>
  <details open><summary>transmission log</summary><p>Where you're from, where you're headed, what you're tuned to.</p></details>
  <details><summary>coordinates</summary><p>Somewhere between here and the next good idea.</p></details>
</div>`,
  css: `body{margin:0;padding:0;background:#02030a;color:#dfe6ff;font-family:system-ui,sans-serif}
.sky{position:relative;min-height:260px;padding:20px;overflow:hidden;background:radial-gradient(1px 1px at 20% 30%,#fff,#0000),radial-gradient(1px 1px at 70% 80%,#fff,#0000),radial-gradient(2px 2px at 40% 60%,#cfe,#0000),radial-gradient(1px 1px at 85% 20%,#fff,#0000),radial-gradient(1px 1px at 10% 85%,#fff,#0000);animation:drift 60s linear infinite}
@keyframes drift{to{background-position:400px 200px}}
.planet{position:absolute;right:20px;top:20px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#ffd29a,#c4542a 70%);box-shadow:0 0 30px #c4542a88;animation:spin 20s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
h1 span{color:#8fd3ff}
details{background:#ffffff10;border:1px solid #8fd3ff55;border-radius:8px;padding:8px 12px;margin:10px 0;max-width:420px}
summary{cursor:pointer;color:#8fd3ff}`,
};

export const CANVAS_TEMPLATES: readonly CanvasTemplate[] = [GLITTER, ARCADE, ZINE, SPACE];
