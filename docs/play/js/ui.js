/* 灭霸快跑 · UI：HUD 同步 / 菜单角色选择 / 结算面板
   所有元素访问都走空对象兜底，页面缺元素也不会报错 */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME;
  var ICON_FIST = "👊", ICON_DASH = "💨";

  var DUMMY = (function () {
    var noop = function () {};
    var cl = { add: noop, remove: noop, toggle: noop, contains: function () { return false; } };
    var dummy = {
      classList: cl, hidden: false, textContent: "", innerHTML: "",
      appendChild: noop, addEventListener: noop, querySelector: function () { return dummy; },
      querySelectorAll: function () { return []; }, getContext: function () { return null; },
      closest: function () { return null; }, setAttribute: noop, getAttribute: function () { return null; },
      parentNode: null, getBoundingClientRect: function () { return { width: 0, height: 0 }; }
    };
    dummy.style = { setProperty: noop, getPropertyValue: function () { return ""; } };
    return dummy;
  })();

  function $(id) {
    var el = typeof document !== "undefined" && document.getElementById ? document.getElementById(id) : null;
    return el || DUMMY;
  }

  var UI = {
    el: {},
    lastText: {},
    selectedChar: "thanos",
    ringLen: 0,

    init: function () {
      var ids = ["score", "dist", "best", "coins", "combo", "comboChip", "dangerFill", "dangerTip",
        "chaserName", "chaserRole", "chaserFace", "skillRing", "skillName", "skillIco", "avCur", "avNext",
        "hint", "hintText", "hintSub", "toasts", "taunt", "flashNum", "screenMenu", "screenPause", "screenDead",
        "charSelect", "pauseStat", "caughtBy", "deadTitle", "deadShot", "dScore", "dDist", "dCoins", "dCombo",
        "recordFlag", "deadQuote", "btnSwitchName", "btnSound", "hud", "gestureHelp", "abilitySkill", "abilitySwap", "btnGod",
        "energyFill", "energyText", "chargeWrap", "cheatChip"];
      this.el = {};
      this.lastText = {};
      for (var i = 0; i < ids.length; i++) this.el[ids[i]] = $(ids[i]);

      try {
        var savedChar = localStorage.getItem("nieba-char");
        if (savedChar && GAME.CHARS[savedChar]) this.selectedChar = savedChar;
      } catch (err) {}

      this.buildCharSelect();
      this.bindButtons();

      this.ringLen = 2 * Math.PI * 19;
      var ring = this.el.skillRing;
      if (ring && ring.style) {
        ring.style.strokeDasharray = this.ringLen.toFixed(1);
        ring.style.strokeDashoffset = this.ringLen.toFixed(1);
      }
    },

    bindButtons: function () {
      var self = this;
      function on(id, fn) {
        var b = typeof document !== "undefined" && document.getElementById ? document.getElementById(id) : null;
        if (!b) return;
        b.addEventListener("click", function (e) {
          if (e.preventDefault) e.preventDefault();
          if (e.stopPropagation) e.stopPropagation();
          if (global.sfx && global.sfx.ui) global.sfx.ui();
          fn();
        });
      }

      on("btnStart", function () { self.startGame(); });
      on("btnResume", function () { global.Game.togglePause(); });
      on("btnPause", function () { global.Game.togglePause(); });
      on("btnRestart2", function () { self.startGame(); });
      on("btnAgain", function () { self.startGame(); });
      on("btnSwitchTry", function () {
        var cur = global.Game.player ? global.Game.player.charId : self.selectedChar;
        self.selectedChar = cur === "thanos" ? "aomenjin" : "thanos";
        self.startGame();
      });
      on("btnMenu", function () { self.showMenu(); });
      on("btnMenu2", function () { self.showMenu(); });
      on("btnGod", function () { global.Game.toggleGod(); });
      on("btnSound", function () { self.toggleSound(); });
      on("score", function () { global.Game.clickScore(); });
      on("abilitySkill", function () {
        if (global.Game.mode !== "playing") return;
        global.Game.hintFor(global.Game.cheat ? "作弊模式：技能每秒释放 5 次"
          : global.Game.skillActive ? "充能中：技能每秒释放 5 次" : "拾取星星充能，充满后自动开启技能", 1200);
      });
      on("abilitySwap", function () {
        if (global.Game.mode === "playing") global.Game.switchChar();
      });

      if (global.addEventListener) {
        global.addEventListener("keydown", function (e) { self.handleKeyDown(e); });
      }
    },

    handleKeyDown: function (e) {
      if (!e || e.repeat) return;
      var code = e.code || "";
      if (code === "Escape" || code === "KeyP") {
        if (e.preventDefault) e.preventDefault();
        if (global.Game.mode === "playing" || global.Game.mode === "paused") global.Game.togglePause();
      } else if (code === "Enter") {
        if (global.Game.mode === "menu" || global.Game.mode === "dead") {
          if (e.preventDefault) e.preventDefault();
          this.startGame();
        }
      } else if (code === "KeyM") {
        this.toggleSound();
      }
    },

    toggleSound: function () {
      if (!global.sfx) return;
      var wasOn = global.sfx.enabled;
      global.sfx.setEnabled(!wasOn);
      this.el.btnSound.classList.toggle("is-off", wasOn);
      this.el.btnSound.textContent = wasOn ? "×" : "♪";
      try { localStorage.setItem("nieba-sound", wasOn ? "0" : "1"); } catch (err) {}
      this.sync(true);
    },

    selectCharacter: function (id) {
      if (!GAME.CHARS[id]) id = "thanos";
      this.selectedChar = id;
      var box = this.el.charSelect;
      if (!box || !box.querySelectorAll) return;
      var all = box.querySelectorAll(".char-card");
      for (var i = 0; i < all.length; i++) {
        all[i].classList.toggle("is-sel", all[i].getAttribute("data-char") === id);
      }
      if (global.sfx && global.sfx.ui) global.sfx.ui();
      this.sync(true);
    },

    buildCharSelect: function () {
      var box = typeof document !== "undefined" && document.getElementById ? document.getElementById("charSelect") : null;
      if (!box) return;
      box.innerHTML = "";
      var self = this;
      ["thanos", "aomenjin"].forEach(function (id) {
        var c = GAME.CHARS[id];
        var enemy = GAME.CHASERS[c.chaser];
        var card = document.createElement("button");
        card.type = "button";
        card.className = "char-card" + (id === self.selectedChar ? " is-sel" : "");
        card.setAttribute("data-char", id);
        card.innerHTML =
          '<div class="cc-portrait"><canvas class="cc-canvas" width="150" height="190"></canvas></div>' +
          '<div class="cc-body"><h3>' + c.name + '<small>' + c.title + '</small></h3>' +
          '<p class="cc-skill"><b>' + c.skill.name + '</b>' + c.skill.hint + '</p>' +
          '<p class="cc-enemy">追兵：<b style="color:' + enemy.colors.accent + '">' + enemy.name + '</b> · ' + enemy.role + '</p></div>';
        card.addEventListener("click", function () {
          self.selectCharacter(id);
          if (global.Game.mode === "menu") {
            try { localStorage.setItem("nieba-char", id); } catch (err) {}
          }
        });
        box.appendChild(card);

        var cv = card.querySelector("canvas");
        var cx = cv && cv.getContext ? cv.getContext("2d") : null;
        var set = global.Sprites && global.Sprites[id];
        if (!cx || !set) return;
        var pose = id === "thanos" ? "skill|1" : "run|3";
        var scale = (cv.height * 0.9) / (set.def.height * 100);
        cx.save();
        cx.translate(cv.width / 2, cv.height * 0.97);
        cx.scale(scale, scale);
        set.sprite.render(cx, pose);
        cx.restore();
      });
    },

    open: function (screen) {
      ["screenMenu", "screenPause", "screenDead"].forEach(function (k) {
        UI.el[k].classList.toggle("is-open", k === screen);
      });
      if (document.body) document.body.classList.toggle("in-game", !screen);
    },

    showMenu: function () {
      if (global.Game.returnToMenu) global.Game.returnToMenu();
      else global.Game.mode = "menu";
      this.open("screenMenu");
      this.el.hud.classList.add("is-dim");
      this.sync(true);
    },

    startGame: function () {
      global.sfx.resume();
      this.open(null);
      this.el.hud.classList.remove("is-dim");
      global.Game.start(this.selectedChar);
      this.sync(true);
    },

    flashSkill: function (kind) {
      var el = this.el.flashNum;
      if (!el) return;
      el.textContent = kind === "snap" ? "啪！" : "噗——！";
      el.className = "flash-num is-on " + (kind === "snap" ? "fn-snap" : "fn-fart");
      global.setTimeout(function () { el.className = "flash-num"; }, 900);
    },

    showDead: function (enemy, ch) {
      var g = global.Game;
      this.el.caughtBy.textContent = enemy.name + "（" + enemy.role + "）抓住了你";
      this.el.deadTitle.textContent = "被 " + enemy.name + " 逮住了";
      this.el.dScore.textContent = U.fmtInt(g.score);
      this.el.dDist.textContent = U.fmtInt(g.dist) + " m";
      this.el.dCoins.textContent = U.fmtInt(g.coins);
      this.el.dCombo.textContent = "x" + (g.maxCombo || 0);
      this.el.recordFlag.hidden = !g.newRecord;
      this.el.deadQuote.textContent = g.newRecord
        ? "新纪录！" + ch.name + " 说：" + ch.quip
        : enemy.name + " 说：" + (enemy.taunt[0] || "别跑！");
      if (g.capture) { this.el.deadShot.src = g.capture; this.el.deadShot.hidden = false; }
      else this.el.deadShot.hidden = true;
      this.el.btnSwitchName.textContent = GAME.CHARS[ch.id === "thanos" ? "aomenjin" : "thanos"].name;
      this.open("screenDead");
      this.el.hud.classList.add("is-dim");
      this.sync(true);
    },

    sync: function (force) {
      var g = global.Game;
      if (!g || !g.player) return;
      var L = this.lastText;

      function set(el, key, val) {
        val = String(val);
        if (force || L[key] !== val) {
          L[key] = val;
          if (el) el.textContent = val;
        }
      }

      var enemy = GAME.CHASERS[g.chaser ? g.chaser.id : "jianguo"] || GAME.CHASERS.jianguo;
      var ch = GAME.CHARS[g.player.charId || "thanos"] || GAME.CHARS.thanos;
      var mode = g.mode || "menu";
      var d = g.chaser ? g.chaser.danger : 0;
      var godOn = !!g.god;
      var cheatOn = !!g.cheat;
      var skillRunning = cheatOn || !!g.skillActive;
      var charge = U.clamp(g.energy || 0, 0, GAME.CFG.maxEnergy || 100);
      var chargePct = Math.round(charge / (GAME.CFG.maxEnergy || 100) * 100);
      set(this.el.energyText, "energyText", cheatOn ? "∞" : chargePct + "%");
      if (this.el.energyFill && this.el.energyFill.style) this.el.energyFill.style.width = (cheatOn ? 100 : chargePct) + "%";
      this.el.chargeWrap.classList.toggle("is-full", cheatOn || chargePct >= 100);
      this.el.chargeWrap.classList.toggle("is-active", skillRunning);
      this.el.cheatChip.hidden = !cheatOn;
      this.el.screenPause.classList.toggle("is-open", mode === "paused");
      this.el.btnGod.classList.toggle("is-on", godOn || cheatOn);
      this.el.btnGod.classList.toggle("is-off", !(godOn || cheatOn));
      if (document.body) document.body.classList.toggle("god-mode", godOn);
      if (document.body) document.body.classList.toggle("cheat-mode", cheatOn);

      if (mode === "menu") {
        this.el.hud.classList.add("is-dim");
        return;
      }

      set(this.el.score, "score", U.fmtInt(g.score));
      set(this.el.dist, "dist", U.fmtInt(g.dist));
      set(this.el.best, "best", U.fmtInt(g.best));
      set(this.el.coins, "coins", U.fmtInt(g.coins));

      var showCombo = g.combo >= 3;
      this.el.comboChip.hidden = !showCombo;
      if (showCombo) {
        set(this.el.combo, "combo", "x" + g.combo);
        this.el.comboChip.style.setProperty("--pop", (1 + Math.min(g.combo, 30) / 60).toFixed(2));
      }

      set(this.el.chaserName, "cn", enemy.name);
      set(this.el.chaserRole, "cr", enemy.role);
      this.el.dangerFill.style.width = (d * 100).toFixed(1) + "%";
      this.el.dangerFill.style.background = d > 0.72 ? "linear-gradient(90deg,#ff5f6d,#ff1744)"
        : d > 0.42 ? "linear-gradient(90deg,#ffd45e,#ff8a3d)" : "linear-gradient(90deg,#7cffb2,#39e6ff)";
      this.el.dangerFill.classList.toggle("is-crit", d > 0.78);
      var tip = d > 0.8 ? "快被抓住了！按「换」切人！" : d > 0.55 ? "很近了！" : d > 0.28 ? "被盯上了" : "安全";
      set(this.el.dangerTip, "dt", tip);
      this.el.dangerTip.classList.toggle("is-bad", d > 0.55);

      var k = skillRunning ? U.clamp(1 - g.skillCd / GAME.CFG.skillPeriod, 0, 1) : charge / (GAME.CFG.maxEnergy || 100);
      var ring = this.el.skillRing;
      if (ring && ring.style && ring.style.strokeDashoffset !== undefined) {
        ring.style.strokeDashoffset = (this.ringLen * (1 - k)).toFixed(1);
      }
      set(this.el.skillName, "sn", (cheatOn ? "作弊 5/s · " : g.skillActive ? "充能中 5/s · " : "充能满自动开启 · ") + ch.skill.name);
      set(this.el.skillIco, "si", ch.id === "thanos" ? ICON_FIST : ICON_DASH);
      this.el.abilitySkill.classList.toggle("is-ready", skillRunning && k >= 0.88);

      var other = GAME.CHARS[ch.id === "thanos" ? "aomenjin" : "thanos"];
      set(this.el.avCur, "ac", ch.name.charAt(0));
      set(this.el.avNext, "an", other.name.charAt(0));
      this.el.avCur.setAttribute("data-c", ch.id);
      this.el.avNext.setAttribute("data-c", other.id);

      this.el.hint.classList.toggle("is-on", g.hint.t > 0 && mode === "playing");
      if (g.hint.t > 0) { set(this.el.hintText, "ht", g.hint.text); set(this.el.hintSub, "hs", g.hint.sub || ""); }

      if (this.el.gestureHelp) {
        var showHelp = mode === "playing" && g.dist < 90;
        this.el.gestureHelp.classList.toggle("is-on", showHelp);
      }
      this.el.taunt.classList.toggle("is-on", g.taunt.t > 0 && mode === "playing");
      if (g.taunt.t > 0) set(this.el.taunt, "tt", enemy.name + "：" + g.taunt.text);

      var html = "";
      for (var i = 0; i < g.toast.length; i++) {
        var t = g.toast[i];
        html += '<div class="toast" style="opacity:' + Math.min(1, t.t / 0.4).toFixed(2) + '">' + t.text + "</div>";
      }
      if (this._toastCache !== html) { this._toastCache = html; this.el.toasts.innerHTML = html; }

      if (mode === "paused") {
        set(this.el.pauseStat, "ps", U.fmtInt(g.score) + " 分 · " + U.fmtInt(g.dist) + " 米 · " + g.coins + " 星星");
      }
    }
  };

  global.ui = UI;
})(window);
