/* Headless smoke test for the modular Thanos Run game logic and render paths. */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const GAME_DIR = path.join(ROOT, "docs", "play", "js");
const drawOps = Object.create(null);

function makeContext(canvas) {
  const target = {
    canvas,
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    font: "",
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowBlur: 0,
    shadowColor: "",
    lineCap: "butt",
    lineJoin: "miter",
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} })
  };
  return new Proxy(target, {
    get(object, key) {
      if (key in object) return object[key];
      drawOps[String(key)] = (drawOps[String(key)] || 0) + 1;
      return function () {};
    },
    set(object, key, value) {
      object[key] = value;
      return true;
    }
  });
}

function makeCanvas(width = 900, height = 1400) {
  const canvas = {
    width,
    height,
    style: { width: width + "px", height: height + "px" },
    getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; },
    toDataURL() { return "data:image/jpeg;base64,stub"; }
  };
  canvas.getContext = () => makeContext(canvas);
  return canvas;
}

const stageCanvas = makeCanvas(900, 1400);
const storage = Object.create(null);
const localStorage = {
  getItem(key) { return Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null; },
  setItem(key, value) { storage[key] = String(value); }
};

global.window = global;
global.devicePixelRatio = 1;
global.innerWidth = 1280;
global.innerHeight = 800;
global.location = { search: "", href: "http://127.0.0.1/game" };
global.addEventListener = () => {};
global.document = {
  readyState: "complete",
  hidden: false,
  createElement(tag) { return tag === "canvas" ? makeCanvas(1, 1) : {}; },
  getElementById(id) { return id === "stage" ? stageCanvas : null; },
  addEventListener() {}
};
global.localStorage = localStorage;
global.requestAnimationFrame = () => 0;
global.ui = {
  selectedChar: "thanos",
  sync() {},
  startGame() {},
  flashSkill() {},
  showDead() {}
};

[
  "utils.js", "config.js", "project.js", "audio.js", "characters.js",
  "obstacles.js", "world.js", "entities.js", "game.js"
].forEach((name) => {
  const file = path.join(GAME_DIR, name);
  vm.runInThisContext(fs.readFileSync(file, "utf8"), { filename: file });
});

const api = window.__THANOS_RUN;
const G = api.game;
const CFG = api.CFG;
const DT = 1 / 60;
const results = [];

function ok(name, condition, detail) {
  results.push((condition ? "PASS" : "FAIL") + " | " + name + (detail !== undefined ? " | " + detail : ""));
}

function tick(seconds) {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i++) api.tick(DT);
}

/* Boot and core state */
api.boot(stageCanvas);
ok("boot starts in menu", G.mode === "menu", G.mode);
ok("global test API is exposed", Boolean(window.__THANOS_RUN && api.boot && api.start));
ok("boot rendered a non-empty world", (drawOps.fillRect || 0) > 0, "fillRect=" + drawOps.fillRect);

/* Characters and basic controls */
api.start("thanos");
ok("Thanos starts playing with guard chaser", G.mode === "playing" && G.player.charId === "thanos" && G.chaser.id === "jianguo");
api.start("aomenjin");
ok("Aomenjin starts playing with furry chaser", G.mode === "playing" && G.player.charId === "aomenjin" && G.chaser.id === "furry");

api.start("thanos");
const lane0 = G.player.lane;
G.onAction("right");
ok("right action moves one lane and clamps at edge", G.player.lane === Math.min(2, lane0 + 1));
G.onAction("right");
G.onAction("right");
ok("lane index never leaves [0, 2]", G.player.lane === 2);
G.onAction("left");
ok("left action moves back a lane", G.player.lane === 1);
const jumpOk = G.player.jump();
ok("jump starts airborne with positive velocity", jumpOk && G.player.air && G.player.vy > 0);
G.player.air = false; G.player.y = 0; G.player.vy = 0;
const slideOk = G.player.slide();
ok("slide starts sliding state", slideOk && G.player.sliding);

/* Automatic skill cadence and character effects */
api.start("thanos");
G.entities.length = 0;
const nearObstacle = G.addObstacle("box", 0, G.dist + 35);
const farObstacle = G.addObstacle("box", 2, G.dist + 140);
tick(1.02);
ok("auto skill fires about five times per second", G.skillCasts >= 5 && G.skillCasts <= 6, "casts=" + G.skillCasts);
ok("Thanos snap converts nearby obstacles into gems", nearObstacle.kind === "pickup" && nearObstacle.type === "gem");
ok("Thanos snap leaves distant obstacles alone", farObstacle.kind === "obstacle");

api.start("aomenjin");
G.chaser.danger = 0.7;
api.useSkill();
ok("Aomenjin skill triggers fart boost", G.fartT > 1, "fartT=" + G.fartT.toFixed(2));
ok("Aomenjin skill lowers danger and staggers chaser", G.chaser.danger < 0.7 && G.chaser.stagger > 0);

/* Pickups, shield, collision and danger */
api.start("thanos");
G.entities.length = 0;
const coinsBefore = G.coins;
const scoreBeforePickup = G.score;
G.addPickup("gem", G.player.lane, G.dist + CFG.playerZ);
api.tick(DT);
ok("gem pickup increases coins, score and combo", G.coins === coinsBefore + 1 && G.score > scoreBeforePickup && G.combo >= 1);

api.start("thanos");
G.entities.length = 0;
G.player.shield = 1;
const hitsBeforeShield = G.__hits || 0;
G.addObstacle("box", G.player.lane, G.dist + CFG.playerZ);
api.tick(DT);
ok("shield absorbs one obstacle collision", G.player.shield === 0 && (G.__hits || 0) === hitsBeforeShield, "hits=" + (G.__hits || 0));

api.start("thanos");
G.entities.length = 0;
const dangerBeforeHit = G.chaser.danger;
G.addObstacle("box", G.player.lane, G.dist + CFG.playerZ);
api.tick(DT);
ok("normal collision advances chaser danger", (G.__hits || 0) === 1 && G.chaser.danger > dangerBeforeHit, "danger=" + G.chaser.danger.toFixed(3));

api.start("thanos");
G.entities.length = 0;
api.addDanger(0.2);
ok("addDanger raises danger", G.chaser.danger > 0.19, G.chaser.danger.toFixed(3));
api.toggleGod();
G.chaser.danger = 0;
api.addDanger(0.8);
const godHits = G.__hits || 0;
G.addObstacle("box", G.player.lane, G.dist + CFG.playerZ);
api.tick(DT);
ok("god mode ignores danger and breaks obstacles", G.chaser.danger === 0 && (G.__hits || 0) === godHits && G.score >= 20);
api.toggleGod();

/* Character switching and game over / reset */
api.start("thanos");
G.chaser.danger = 0.82;
G.switchChar();
ok("switching swaps both runner and chaser", G.player.charId === "aomenjin" && G.chaser.id === "furry");
ok("switching relieves danger and keeps a switch flash", G.chaser.danger < 0.53 && G.player.switchT > 0 && G.player.switchFrom === "thanos");

api.start("thanos");
api.addScore(5000);
G.time = 10;
G.chaser.danger = 1;
G.god = false;
tick(0.1);
ok("full danger bar ends the run", G.mode === "dead", G.mode);
ok("best score is saved only from a real run", parseInt(localStorage.getItem("nieba-best") || "0", 10) >= 5000, localStorage.getItem("nieba-best"));
const savedBest = G.best;
api.returnToMenu();
ok("returnToMenu resets run stats but keeps best score", G.mode === "menu" && G.score === 0 && G.dist === 0 && G.best === savedBest);

/* Stress and render coverage */
api.start("thanos");
api.toggleGod();
let stressError = null;
try {
  for (let i = 0; i < 60 * 45; i++) {
    api.tick(DT);
    if (i % 15 === 0) api.render();
  }
} catch (error) {
  stressError = error;
}
ok("45-second stress run stays alive without exceptions", !stressError && G.mode === "playing", stressError ? stressError.message : "dist=" + Math.round(G.dist));
ok("entities and particles remain bounded", G.entities.length < 180 && G.particles.list.length <= G.particles.max, "entities=" + G.entities.length + " particles=" + G.particles.list.length);
ok("distance, score and automatic skills advance", G.dist > 900 && G.score > 500 && G.skillCasts > 150, "dist=" + Math.round(G.dist) + " score=" + Math.round(G.score));
api.toggleGod();
api.returnToMenu();

/* Static file contract */
const html = fs.readFileSync(path.join(ROOT, "docs", "game.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "docs", "play", "styles.css"), "utf8");
const site = fs.readFileSync(path.join(ROOT, "docs", "index.html"), "utf8");
const requiredIds = [
  "stage", "screenMenu", "btnStart", "charSelect", "screenPause", "btnResume",
  "screenDead", "btnAgain", "btnGod", "abilitySwap"
];
requiredIds.forEach((id) => ok("docs/game.html contains #" + id, html.includes('id="' + id + '"')));
ok("game page exposes the test API and has no multi-window bridge",
  fs.readFileSync(path.join(GAME_DIR, "game.js"), "utf8").includes("__THANOS_RUN") &&
  !html.includes("desktop.js") && !html.includes("desktopPausePanel"));
ok("game CSS contains compact rules for short and ultra-wide viewports",
  css.includes("@media (min-aspect-ratio: 2/1)") &&
  css.includes("@media (max-height: 560px)") &&
  css.includes("@media (max-height: 430px)"));
ok("projection adapts focal length by aspect ratio",
  fs.readFileSync(path.join(GAME_DIR, "config.js"), "utf8").includes("ultra") &&
  fs.readFileSync(path.join(GAME_DIR, "project.js"), "utf8").includes("2.05"));
ok("site links to the playable game and proxied EXE download",
  site.includes('href="game"') &&
  site.includes("cdn.gh-proxy.org/https://github.com/GangMenJin/ThanosRun/releases/latest/download/ThanosRun.exe") &&
  !site.includes("多窗口"));
ok("no third-party frontend runtime is loaded", !/<script[^>]+https?:\/\//i.test(html) && !/<script[^>]+https?:\/\//i.test(site));

const drawCalls = Object.keys(drawOps).reduce((sum, key) => sum + drawOps[key], 0);
ok("headless render exercised a rich Canvas path", drawCalls > 20000, drawCalls + " calls / " + Object.keys(drawOps).length + " APIs");

console.log(results.join("\n"));
const failures = results.filter((row) => row.startsWith("FAIL"));
console.log("\n" + (results.length - failures.length) + "/" + results.length + " passed" + (failures.length ? "  <-- " + failures.length + " FAILED" : ""));
if (failures.length) console.log(failures.join("\n"));
process.exit(failures.length ? 1 : 0);
