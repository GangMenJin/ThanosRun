/* Concatenate ordered browser modules into the single script loaded by docs/game.html. */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const GAME_DIR = path.join(ROOT, "docs", "play", "js");
const OUTPUT = path.join(GAME_DIR, "game.bundle.js");
const FILES = [
  "utils.js",
  "config.js",
  "project.js",
  "audio.js",
  "characters.js",
  "obstacles.js",
  "world.js",
  "entities.js",
  "input.js",
  "ui.js",
  "game.js",
  "main.js"
];

const chunks = FILES.map((name) => {
  const source = fs.readFileSync(path.join(GAME_DIR, name), "utf8");
  return `/* ===== ${name} ===== */\n${source.trim()}`;
});

const header = [
  "/* 灭霸快跑 · 浏览器单文件脚本包（由 tools/build-bundle.js 生成） */",
  "/* 请修改 docs/play/js/ 下的源码后运行 node tools/build-bundle.js */",
  ""
].join("\n");

fs.writeFileSync(OUTPUT, header + chunks.join("\n\n") + "\n", "utf8");
console.log(`Built ${path.relative(ROOT, OUTPUT)} from ${FILES.length} modules.`);
