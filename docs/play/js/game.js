/* 灭霸快跑 · 游戏主体：状态机 / 生成 / 碰撞 / 技能 / 计分 */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME, CFG = GAME.CFG, proj = global.Proj;
  var E = global.Ent, World = global.World;

  var Game = {
    boot: function (canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.mode = "menu";
      this.entities = [];
      this.particles = new E.Particles(340);
      this.player = new E.Player();
      this.chaser = new E.Chaser("jianguo");
      this.speed = CFG.speed0;
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0; this.skillActive = false;
      this.combo = 0; this.maxCombo = 0; this.comboT = 0;
      this.fartT = 0; this.skillCd = CFG.skillPeriod;
      this.skillCasts = 0; this.autoSkillCasts = 0;
      this.flash = { a: 0, color: "#ffffff" };
      this.shake = { t: 0, mag: 0 };
      this.hint = { text: "", sub: "", t: 0 };
      this.toast = [];
      this.taunt = { text: "", t: 0 };
      this.best = 0; this.newRecord = false;
      this.god = false;
      try { this.god = localStorage.getItem("nieba-god") === "1"; } catch (err) {}
      this.cheat = false; this.runCheated = false;
      this.scoreClicks = 0; this.scoreClickAt = 0;
      this.lastMilestone = 0; this.spawnCursor = 26; this.diffMsg = 0;
      this.capture = "";
      this.time = 0;
      try { this.best = parseInt(localStorage.getItem("nieba-best") || "0", 10) || 0; } catch (err) {}
      World.init();
      this.resize();
    },

    resize: function () {
      var rect = this.canvas.getBoundingClientRect();
      var cssW = Math.max(240, Math.round(rect.width || global.innerWidth));
      var cssH = Math.max(240, Math.round(rect.height || global.innerHeight));
      var dpr = U.DPR;
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.w = this.canvas.width;
      this.h = this.canvas.height;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      proj.resize(this.w, this.h);
      /* 竖屏时角色再收一点，保证路面看得清 */
      var aspect = this.w / this.h;
      CFG.playerVis = aspect < 0.55 ? 0.66 : aspect < 0.72 ? 0.72 : aspect < 0.9 ? 0.78 : aspect < 1.8 ? 0.86 : 0.92;
      CFG.chaserVis = CFG.playerVis;
      this.snapPx = CFG.snapRadius * (Math.max(420, Math.min(this.w, this.h)) / 900);
    },

    /* ---------- 开局 ---------- */
    start: function (charId) {
      this.mode = "playing";
      this.entities.length = 0;
      this.particles.clear();
      this.player = new E.Player();
      this.player.charId = charId || "thanos";
      this.chaser = new E.Chaser(GAME.CHARS[this.player.charId].chaser);
      this.speed = CFG.speed0;
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0; this.skillActive = false;
      this.combo = 0; this.maxCombo = 0; this.comboT = 0;
      this.fartT = 0; this.skillCd = CFG.skillPeriod;
      this.skillCasts = 0; this.autoSkillCasts = 0;
      this.flash = { a: 0, color: "#ffffff" };
      this.shake = { t: 0, mag: 0 };
      this.toast.length = 0;
      this.scoreClicks = 0; this.scoreClickAt = 0;
      this.runCheated = !!this.cheat;
      this.lastMilestone = 0; this.spawnCursor = 26; this.diffMsg = 0;
      this.newRecord = false;
      World.sideProps.length = 0;
      World.nextPropZ = 0;

      global.sfx.resume();
      global.sfx.start();
      var ch = GAME.CHARS[this.player.charId];
      var en = GAME.CHASERS[ch.chaser];
      this.showHint(ch.name + " 开跑！", "整屏滑动躲避 · 拾星充能 · 充能满自动开启 5 次/秒技能");
      this.pushToast("追你的是 " + en.name + "（" + en.role + "）", 2600);
      this.cheer();
      global.ui.sync();
    },

    togglePause: function () {
      if (this.mode === "playing") { this.mode = "paused"; }
      else if (this.mode === "paused") { this.mode = "playing"; }
      global.ui.sync();
    },

    returnToMenu: function () {
      this.mode = "menu";
      this.entities.length = 0;
      this.particles.clear();
      this.player = new E.Player();
      this.player.charId = (global.ui && global.ui.selectedChar && GAME.CHARS[global.ui.selectedChar])
        ? global.ui.selectedChar : "thanos";
      this.chaser = new E.Chaser(GAME.CHARS[this.player.charId].chaser);
      this.speed = CFG.speed0;
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0; this.skillActive = false;
      this.combo = 0; this.maxCombo = 0; this.comboT = 0;
      this.fartT = 0; this.skillCd = CFG.skillPeriod;
      this.skillCasts = 0; this.autoSkillCasts = 0;
      this.flash = { a: 0, color: "#ffffff" };
      this.shake = { t: 0, mag: 0 };
      this.hint = { text: "", sub: "", t: 0 };
      this.toast.length = 0; this.taunt = { text: "", t: 0 };
      this.newRecord = false; this.capture = "";
      this.scoreClicks = 0; this.scoreClickAt = 0;
      this.time = 0; this.lastMilestone = 0; this.spawnCursor = 26; this.diffMsg = 0;
      World.sideProps.length = 0;
      World.nextPropZ = 0;
      if (global.ui && global.ui.sync) global.ui.sync(true);
    },

    gameOver: function () {
      if (this.mode !== "playing") return;
      this.mode = "dead";
      global.sfx.gameOver();
      this.flash = { a: 0.9, color: "#ff2b45" };
      this.shake = { t: 0.6, mag: 26 };
      var enemy = GAME.CHASERS[this.chaser.id];
      var ch = GAME.CHARS[this.player.charId];
      if (!this.god && !this.cheat && !this.runCheated && Math.floor(this.score) > this.best) {
        this.best = Math.floor(this.score);
        try { localStorage.setItem("nieba-best", String(this.best)); } catch (err) {}
        this.newRecord = true;
      }
      this.flash.a = 0; this.shake.t = 0;
      this.render();          /* 保证抓到有内容、且不是一片红这一帧 */
      this.capture = this.grabSnapshot();
      global.ui.showDead(enemy, ch);
    },

    grabSnapshot: function () {
      try {
        var c = U.makeCanvas(Math.min(640, this.w), Math.min(360, this.h));
        var k = c.getContext("2d");
        k.drawImage(this.canvas, 0, 0, c.width, c.height);
        return c.toDataURL("image/jpeg", 0.55);
      } catch (err) { return ""; }
    },

    /* ---------- 输入 ---------- */
    onAction: function (action) {
      if (action === "press") { global.sfx.resume(); return; }
      if (action === "god") { this.toggleGod(); return; }
      if (this.mode === "menu" || this.mode === "dead") {
        if (action === "tap" || action === "jump") global.ui.startGame();
        return;
      }
      if (this.mode === "paused") {
        if (action === "tap") this.togglePause();
        return;
      }
      if (this.mode !== "playing") return;

      var pl = this.player;
      switch (action) {
        case "left":
          if (pl.moveLane(-1)) { global.sfx.slide(); this.puffDust(4); }
          break;
        case "right":
          if (pl.moveLane(1)) { global.sfx.slide(); this.puffDust(4); }
          break;
        case "jump":
          if (pl.jump()) { global.sfx.jump(); this.puffDust(7, true); }
          break;
        case "slide":
          if (pl.slide()) { global.sfx.slide(); this.puffDust(9); }
          break;
        case "switch":
          this.switchChar();
          break;
        case "skill":
          this.hintFor(this.cheat ? "作弊模式：技能每秒释放 5 次"
            : this.skillActive ? "充能中：技能每秒释放 5 次" : "拾取星星充能，充满后自动开启技能", 1300);
          break;
      }
    },

    /* ---------- 角色切换（追兵跟着换） ---------- */
    switchChar: function () {
      var pl = this.player;
      var nextId = pl.charId === "thanos" ? "aomenjin" : "thanos";
      var next = GAME.CHARS[nextId];
      var oldDanger = this.chaser.danger;

      pl.switchFrom = pl.charId;
      pl.switchT = 0.38;
      pl.charId = nextId;

      this.chaser = new E.Chaser(next.chaser);
      this.chaser.danger = U.clamp(oldDanger - CFG.switchDangerRelief, 0, 1);
      this.chaser.lane = pl.lane;
      this.chaser.z = CFG.chaserFar;

      global.sfx.switchChar(nextId === "thanos");
      this.flash = { a: 0.4, color: nextId === "thanos" ? "#b48cff" : "#ff7ad9" };
      this.shake = { t: 0.16, mag: 8 };

      var p = proj.project(pl.x, 0.9, CFG.playerZ);
      this.particles.burst(p.sx, p.sy, 24, {
        colors: nextId === "thanos" ? ["#b48cff", "#f4d67a", "#ffffff"] : ["#ff5f8d", "#7ce7ff", "#ffffff"],
        sp0: 120, sp1: 360, r0: 2, r1: 6, shape: "shard", g: 320
      });
      this.pushToast("切到 " + next.name + "，追兵换成 " + GAME.CHASERS[next.chaser].name, 2100);
      this.hintFor("换人 = 换追兵，先喘口气", 1500);
      global.ui.sync();
    },

    /* 固定周期：每 CFG.skillPeriod 秒自动释放一次
       用 += 保留每帧余量，低帧率 / 浮点累积也不会变成 4.x 次每秒 */
    updateSkillAuto: function (dt) {
      this.skillCd -= dt;
      var guard = 0;
      while (this.skillCd <= 0.000001 && guard++ < 12) {
        this.skillCd += CFG.skillPeriod;
        this.useSkill(true);
      }
    },

    /* ---------- 技能 ---------- */
    useSkill: function (auto) {
      var pl = this.player;
      if (!auto) {
        this.hintFor("拾取星星充能，充满后自动开启技能", 1300);
        global.sfx.ui();
        return;
      }
      this.skillCasts++;
      this.autoSkillCasts++;
      /* 5 次/秒时每一下都放全屏闪光和音效会把画面刷爆：效果照常生效，演出节流 */
      var big = this.time - (this.skillFxAt || -99) >= CFG.skillFxGap;
      if (big) this.skillFxAt = this.time;
      pl.skillT = 0.55;
      this.chaser.danger = U.clamp(this.chaser.danger - CFG.dangerBoost * 2, 0, 1);
      this.chaser.stagger = 1.4;
      var pc = proj.project(pl.x, 0.9, CFG.playerZ);

      if (pl.charId === "thanos") {
        if (big) global.sfx.snap();
        if (big) this.flash = { a: 0.8, color: "#fff2c4" };
        this.shake = big ? { t: 0.4, mag: 18 } : { t: Math.max(this.shake.t, 0.08), mag: 5 };
        var turned = 0;
        for (var i = 0; i < this.entities.length; i++) {
          var en = this.entities[i];
          if (en.kind !== "obstacle") continue;
          var rel = en.z - this.dist;
          if (rel > -1 && rel < 68) {
            en.kind = "pickup";
            en.type = "gem";
            en.def = GAME.PICKUPS.gem;
            en.y = 0.9;
            en.convertFlash = 1;
            turned++;
            var pp = proj.project(en.worldX(), 0.8, en.z);
            this.particles.burst(pp.sx, pp.sy, 7, {
              colors: ["#ffd400", "#ffffff", "#b48cff"], sp0: 80, sp1: 220, r0: 2, r1: 5, shape: "star", g: 260
            });
          }
        }
        this.particles.burst(pc.sx, pc.sy, big ? 34 : 10, {
          colors: ["#f4d67a", "#ffffff", "#b48cff"], sp0: 200, sp1: 660, r0: 3, r1: 8, shape: "shard", g: 140
        });
        if (big) {
          this.pushToast("响指！" + turned + " 个障碍变成星星", 2100);
          this.hintFor("啪—— 平衡了", 1500);
          global.ui.flashSkill("snap");
        }
        this.addScore(turned * 8);
      } else {
        if (big) global.sfx.fart();
        this.fartT = CFG.fartTime;
        if (big) this.flash = { a: 0.45, color: "#9be36b" };
        this.shake = big ? { t: 0.45, mag: 14 } : { t: Math.max(this.shake.t, 0.08), mag: 4 };
        for (var k = 0; k < (big ? 5 : 2); k++) {
          this.particles.smoke(pc.sx - 10 - k * 12, pc.sy + 10 + k * 4, big ? 5 : 2, ["#9be36b", "#c8f08a", "#e6f5b0", "#8fd16a"]);
        }
        this.particles.burst(pc.sx, pc.sy + 10, big ? 18 : 6, {
          colors: ["#b6e86b", "#e8f7a8", "#7ce7ff"], sp0: 100, sp1: 400, r0: 3, r1: 8, shape: "blob", g: -40, life1: 1.2
        });
        if (big) {
          this.pushToast("螺旋屁冲！追兵被熏退了", 2000);
          this.hintFor("噗—— 生化武器", 1400);
          global.ui.flashSkill("fart");
        }
      }
      global.ui.sync();
    },

    isInvincible: function () {
      return !!(this.god || this.cheat);
    },

    triggerFullCharge: function () {
      var pl = this.player;
      this.energy = CFG.maxEnergy;
      this.skillActive = true;
      this.chaser.danger = U.clamp(this.chaser.danger - 0.28, 0, 1);
      this.chaser.stagger = 1.5;
      this.addScore(CFG.fullChargeScore);
      this.flash = { a: 0.5, color: "#ffe58a" };
      this.shake = { t: 0.35, mag: 14 };
      global.sfx.power();
      var p = proj.project(pl.x, 0.95, CFG.playerZ);
      this.particles.burst(p.sx, p.sy, 24, {
        colors: ["#ffd400", "#fff3b0", "#39e6ff", "#ff4fa3"],
        sp0: 150, sp1: 480, r0: 2, r1: 7, shape: "star", g: 240
      });
      this.pushToast("充能充满！技能自动开启 +" + CFG.fullChargeScore, 2200);
      this.hintFor("充能满！技能自动开启 · 5 次/秒", 1500);
    },

    addEnergy: function (amount, forceFull) {
      var before = this.energy;
      this.energy = U.clamp(this.energy + (forceFull ? CFG.maxEnergy : (amount || 0)), 0, CFG.maxEnergy);
      if (this.energy >= CFG.maxEnergy && !this.skillActive) this.triggerFullCharge();
      global.ui.sync();
      return this.energy - before;
    },

    addDanger: function (d) {
      if (this.isInvincible() && d > 0) return;   /* 无敌 / 作弊：逼近条只降不升 */
      this.chaser.danger = U.clamp(this.chaser.danger + d, 0, 1);
    },

    toggleGod: function () {
      this.god = !this.god;
      try { localStorage.setItem("nieba-god", this.god ? "1" : "0"); } catch (err) {}
      global.sfx.power();
      if (this.god) {
        this.chaser.danger = 0;
        this.player.invulT = 0;
        this.pushToast("无敌模式：撞了也不疼（不计入最高分）", 2200);
        this.hintFor("无敌模式 ON", 1100);
      } else {
        this.pushToast("无敌模式关闭，祝好运", 1600);
        this.hintFor("无敌模式 OFF", 1100);
      }
      global.ui.sync();
    },

    clickScore: function () {
      var now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      if (!this.scoreClickAt || now - this.scoreClickAt > 2200) this.scoreClicks = 0;
      this.scoreClickAt = now;
      this.scoreClicks++;
      if (this.scoreClicks >= 5) {
        this.scoreClicks = 0;
        this.toggleCheat();
        return true;
      }
      return false;
    },

    toggleCheat: function (force) {
      var next = force === undefined ? !this.cheat : !!force;
      if (next === this.cheat) return this.cheat;
      this.cheat = next;
      if (this.cheat) {
        this.runCheated = true;
        this.chaser.danger = 0;
        this.player.invulT = 0;
        this.skillCd = Math.min(this.skillCd, CFG.skillPeriod);
        this.flash = { a: 0.5, color: "#ff4fa3" };
        this.shake = { t: 0.25, mag: 10 };
        global.sfx.power();
        this.pushToast("作弊模式 ON：无敌，本局不记录最高分", 2600);
        this.hintFor("作弊模式 ON · 不记录最高分", 1400);
      } else {
        if (!this.skillActive) this.skillCd = CFG.skillPeriod;
        this.pushToast("作弊模式关闭", 1600);
        this.hintFor("作弊模式 OFF", 1000);
      }
      global.ui.sync();
      return this.cheat;
    },

    showHint: function (text, sub) { this.hint = { text: text, sub: sub || "", t: 3.2 }; },
    hintFor: function (text, ms) { this.hint = { text: text, sub: "", t: (ms || 1400) / 1000 }; },
    pushToast: function (text, ms) {
      var life = (ms || 1800) / 1000;
      /* 高频技能会连续弹同一条：只刷新计时，不重复堆叠 */
      for (var i = 0; i < this.toast.length; i++) {
        if (this.toast[i].text === text) { this.toast[i].t = life; this.toast[i].life = life; return; }
      }
      this.toast.push({ text: text, t: life, life: life });
      if (this.toast.length > 4) this.toast.shift();
    },

    /* ---------- 关卡生成 ---------- */
    spawnAhead: function () {
      var need = this.dist + CFG.spawnZ;
      var guard = 0;
      while (this.spawnCursor < need && guard++ < 40) {
        this.spawnChunk(this.spawnCursor);
        var prog = U.clamp((this.speed - CFG.speed0) / (CFG.speedMax - CFG.speed0), 0, 1);
        this.spawnCursor += U.rand(13, 20) * U.lerp(1, 0.72, prog);
      }
    },

    spawnChunk: function (z) {
      var prog = U.clamp(z / 2600, 0, 1);
      var lanes = [0, 1, 2];
      for (var i = lanes.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = lanes[i]; lanes[i] = lanes[j]; lanes[j] = tmp;
      }

      var count = 1;
      if (z > 260 && U.chance(0.34 + prog * 0.3)) count = 2;
      if (z > 1200 && U.chance(0.12 + prog * 0.16)) count = 3;

      /* 三格全占改成全宽低杆：唯一解是滑铲 */
      if (count >= 3) {
        if (U.chance(0.5)) {
          this.addObstacle("bar", 1, z);
          this.addCoins([0, 1, 2], z + U.rand(11, 18), "line");
          return;
        }
        count = 2;
      }

      var blocked = [];
      for (var c = 0; c < count; c++) {
        var lane = lanes[c];
        this.addObstacle(this.pickObstacle(prog), lane, z + U.rand(-1.5, 1.5));
        blocked.push(lane);
      }

      var free = [];
      for (var f = 0; f < 3; f++) if (blocked.indexOf(f) === -1) free.push(f);
      if (free.length) {
        var lucky = U.pick(free);
        var r = Math.random();
        if (r < 0.5) this.addCoins([lucky], z, "arc");
        else if (r < 0.76) this.addPickup("gem", lucky, z);
        else if (r < 0.9) this.addPickup("power", lucky, z);
        else this.addPickup("bubble", lucky, z);
      }
      if (blocked.length && U.chance(0.3)) this.addCoins([U.pick(blocked)], z + U.rand(4, 9), "high");
    },

    pickObstacle: function (prog) {
      var pool = ["barrier", "barrier", "cone"];
      if (this.dist > 120) pool.push("box", "bin");
      if (this.dist > 420) pool.push("cart", "banner");
      if (this.dist > 800) pool.push("drone");
      if (prog > 0.35) pool.push("box", "drone", "banner");
      return U.pick(pool);
    },

    addObstacle: function (type, lane, z, opts) {
      var en = new E.Entity("obstacle", type, lane, z, opts);
      this.entities.push(en);
      return en;
    },
    addPickup: function (type, lane, z) {
      var en = new E.Entity("pickup", type, lane, z);
      en.y = type === "gem" ? 0.85 : type === "power" ? 0.9 : 0.95;
      this.entities.push(en);
      return en;
    },
    addCoins: function (lanes, z, shape) {
      for (var i = 0; i < lanes.length; i++) {
        var n = 4;
        for (var k = 0; k < n; k++) {
          var en = new E.Entity("pickup", "gem", lanes[i], z + k * 3.2);
          if (shape === "arc") en.y = 0.8 + Math.sin((k / (n - 1)) * Math.PI) * 1.3;
          else if (shape === "high") en.y = 2.05 + Math.sin((k / (n - 1)) * Math.PI) * 0.45;
          else en.y = 0.85;
          this.entities.push(en);
        }
      }
    },

    /* ---------- 碰撞 ---------- */
    /* rel = 相对玩家的深度：rel == playerZ 才是真正撞到玩家 */
    playerHits: function (en, rel) {
      var pl = this.player;
      var ex = en.attract && en.lerpX !== null ? en.lerpX : en.worldX();
      var ew = (en.kind === "obstacle" ? en.def.w : 0.5) * 0.5;
      if (en.def && en.def.wide) {
        /* 全宽横杆：横向不用判断，只看过没过去 */
      } else if (Math.abs(pl.x - ex) > (pl.halfWidth() + ew) * 0.86) {
        return false;
      }

      var ez = en.attract && en.lerpZ !== null ? en.lerpZ : rel;
      var zTol = en.kind === "obstacle" ? 0.85 + en.def.w * 0.1 : 1.25;
      if (Math.abs(ez - CFG.playerZ) > zTol) return false;
      if (en.kind === "pickup") return true;

      var pTop = pl.y + pl.topY(), pBottom = pl.y;
      var oTop = en.def.topAbs || en.top(), oBottom = en.bottom();
      return pTop > oBottom + 0.06 && pBottom < oTop - 0.06;
    },

    onHit: function (en) {
      var pl = this.player;
      en.dead = true;
      var p = proj.project(en.worldX(), 0.7, en.z);

      /* 无敌 / 作弊模式：障碍直接碎掉，不涨逼近条、不扣盾 */
      if (this.isInvincible()) {
        this.addScore(20);
        global.sfx.shield();
        this.particles.burst(p.sx, p.sy, 14, {
          colors: ["#ffe58a", "#ffffff", "#7ce7ff"], sp0: 150, sp1: 430, r0: 2, r1: 6, shape: "shard", g: 300
        });
        return;
      }

      if (pl.shield > 0) {
        pl.shield = 0;
        global.sfx.shield();
        this.particles.burst(p.sx, p.sy, 24, {
          colors: ["#7ce7ff", "#ffffff"], sp0: 160, sp1: 400, r0: 2, r1: 6, shape: "shard", g: 200
        });
        this.pushToast("护盾挡下一次！", 1500);
        this.addDanger(0.04);
        return;
      }

      this.__hits = (this.__hits || 0) + 1;
      pl.hitT = 0.55;
      pl.invulT = 0.9;
      this.combo = 0;
      this.speed = Math.max(CFG.speed0 * 0.72, this.speed * CFG.hitSlow);
      this.addDanger(CFG.dangerHit);
      global.sfx.hit();
      this.flash = { a: 0.5, color: "#ff3355" };
      this.shake = { t: 0.4, mag: 20 };
      this.particles.burst(p.sx, p.sy, 20, {
        colors: ["#c9cedd", "#8b93ad", "#ffd45e"], sp0: 120, sp1: 380, r0: 3, r1: 9, shape: "shard", g: 700
      });
      var enemy = GAME.CHASERS[this.chaser.id];
      this.taunt = { text: U.pick(enemy.taunt), t: 1.9 };
      this.chaser.lunge = 1;

      if (this.chaser.danger >= 1) this.gameOver();
      else this.hintFor(enemy.name + " 逼近了！切人或放技能拉开", 1500);
    },

    onPickup: function (en) {
      var pl = this.player;
      en.dead = true;
      en.collected = true;
      var p = proj.project(en.attract && en.lerpX !== null ? en.lerpX : en.worldX(),
        en.attract && en.lerpY !== null ? en.lerpY : en.y + 0.2,
        en.attract && en.lerpZ !== null ? en.lerpZ : en.z);

      if (en.type === "gem") {
        this.coins++;
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboT = 1.8;
        this.addScore(CFG.coinValue * (1 + Math.min(this.combo, 30) * 0.05));
        this.addDanger(-0.012);
        this.addEnergy(CFG.starCharge);
        global.sfx.coin(Math.min(12, this.combo));
        this.particles.burst(p.sx, p.sy, 9, {
          colors: ["#ffd400", "#ffffff", "#b48cff"], sp0: 90, sp1: 240, r0: 2, r1: 5, shape: "star", g: 260
        });
        if (this.combo % 10 === 0) this.hintFor("连击 x" + this.combo + "！", 900);
      } else if (en.type === "power") {
        this.addScore(120);
        this.pushToast("能量电池：充能直接充满", 1600);
        this.addEnergy(CFG.maxEnergy, true);
        global.sfx.power();
        this.particles.burst(p.sx, p.sy, 16, {
          colors: ["#4be3c8", "#ffffff"], sp0: 140, sp1: 340, r0: 2, r1: 6, shape: "ring", g: 120
        });
      } else {
        pl.shield = 1;
        global.sfx.shield();
        this.particles.burst(p.sx, p.sy, 18, {
          colors: ["#bfeaff", "#ffffff"], sp0: 120, sp1: 300, r0: 2, r1: 7, shape: "ring", g: -40
        });
        this.pushToast("获得护盾泡泡", 1400);
      }
    },

    addScore: function (v) { this.score += v; },

    /* ---------- 主更新 ---------- */
    update: function (dt) {
      this.time += dt;
      if (this.flash.a > 0) this.flash.a = Math.max(0, this.flash.a - dt * 2.6);
      if (this.shake.t > 0) this.shake.t = Math.max(0, this.shake.t - dt);
      if (this.hint.t > 0) this.hint.t -= dt;
      if (this.taunt.t > 0) this.taunt.t -= dt;
      for (var t = this.toast.length - 1; t >= 0; t--) {
        this.toast[t].t -= dt;
        if (this.toast[t].t <= 0) this.toast.splice(t, 1);
      }
      this.particles.update(dt);
      if (this.mode !== "playing") return;

      var pl = this.player;
      if (!this.cheat && this.skillActive) {
        this.energy = Math.max(0, this.energy - CFG.chargeDrain * dt);
        if (this.energy <= 0) {
          this.energy = 0;
          this.skillActive = false;
          this.skillCd = CFG.skillPeriod;
          this.pushToast("充能耗尽，技能已停止", 1500);
          this.hintFor("拾取星星重新充能", 1100);
        }
      }
      var boost = this.fartT > 0 ? CFG.fartBoost : 1;
      var target = Math.min(CFG.speedMax, CFG.speed0 + this.dist * CFG.speedRamp);
      this.speed = U.approach(this.speed, target * boost, dt * 14);

      if (this.fartT > 0) {
        this.fartT = Math.max(0, this.fartT - dt);
        var fp = proj.project(pl.x - 0.4, 0.3, CFG.playerZ);
        if (U.chance(dt * 24)) this.particles.smoke(fp.sx, fp.sy + 20, 2, ["#9be36b", "#c8f08a", "#e6f5b0"]);
      }

      this.dist += this.speed * dt;
      this.addScore(this.speed * dt * CFG.skillGainDist);
      if (this.cheat || this.skillActive) this.updateSkillAuto(dt);
      else this.skillCd = CFG.skillPeriod;
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
      this.addDanger(-CFG.dangerDecay * dt);
      /* 开局保护：前 4 秒逼近条不会顶满 */
      if (this.time < 4) this.chaser.danger = Math.min(this.chaser.danger, 0.55);

      pl.update(dt, this.speed);
      this.chaser.update(dt, pl, this.speed);
      /* 逼近条顶满 = 被抓住（留一点回落余量，避免永远差一丝） */
      if (this.chaser.danger >= 0.995 && !this.isInvincible()) { this.gameOver(); return; }

      var ms = Math.floor(this.dist / 500) * 500;
      if (ms > this.lastMilestone && ms > 0) {
        this.lastMilestone = ms;
        global.sfx.mileStone();
        this.pushToast(U.fmtInt(ms) + " 米！", 1500);
        this.addScore(120);
        this.flash = { a: 0.16, color: "#ffe9a8" };
      }
      if (this.dist > 900 && this.diffMsg === 0) { this.diffMsg = 1; this.hintFor("追兵开始认真了…", 1700); }
      if (this.dist > 2400 && this.diffMsg === 1) { this.diffMsg = 2; this.hintFor("路段变密，多用切换！", 1700); }

      this.spawnAhead();
      World.updateProps(this.dist);
      World.updateMotes(dt, this.speed);

      /* 实体判定 + 星星吸附 */
      var px = proj.project(pl.x, 1.05, CFG.playerZ);
      var snap = this.snapPx;
      for (var i = this.entities.length - 1; i >= 0; i--) {
        var en = this.entities[i];
        var rel = en.z - this.dist;
        if (en.dead || rel < CFG.playerZ - 2.6) { this.entities.splice(i, 1); continue; }

        if (en.kind === "obstacle") {
          var struck = this.playerHits(en, rel);
          if (struck && pl.invulT <= 0) { this.onHit(en); this.entities.splice(i, 1); continue; }
          if (struck) en.dead = true;      /* 无敌期内直接穿过，不重复判 */
          if (!en.scored && rel < CFG.playerZ - 1.4) {
            en.scored = true;
            this.addScore(14);
            this.addDanger(-0.014);
          }
          continue;
        }

        if (!en.collected) {
          var ex = en.lerpX !== null ? en.lerpX : en.worldX();
          var ey = en.lerpY !== null ? en.lerpY : en.y;
          var ez = en.lerpZ !== null ? en.lerpZ : en.z;
          var ep = proj.project(ex, ey + 0.2, ez);
          var dx = px.sx - ep.sx, dy = px.sy - ep.sy;
          if (dx * dx + dy * dy < snap * snap && Math.abs(ez - CFG.playerZ) < 7) {
            if (en.lerpX === null) { en.lerpX = ex; en.lerpY = ey; en.lerpZ = ez; }
            en.attract = true;
            var k = U.clamp(dt * 10, 0, 1);
            en.lerpX = U.lerp(en.lerpX, pl.x, k);
            en.lerpY = U.lerp(en.lerpY, 1.05, k);
            en.lerpZ = U.lerp(en.lerpZ, CFG.playerZ, k);
            if (Math.abs(en.lerpZ - CFG.playerZ) < 0.45) { this.onPickup(en); this.entities.splice(i, 1); continue; }
            continue;
          }
        }
        if (this.playerHits(en, rel)) { this.onPickup(en); this.entities.splice(i, 1); }
      }
    },

    /* ---------- 绘制 ---------- */
    render: function () {
      var ctx = this.ctx, w = this.w, h = this.h;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);

      var sx = 0, sy = 0;
      if (this.shake.t > 0) {
        var m = this.shake.mag * (this.shake.t / 0.5) * (h / 900);
        sx = U.rand(-m, m); sy = U.rand(-m, m);
      }
      ctx.save();
      ctx.translate(sx, sy);

      if (!this.__noWorld) World.drawSky(ctx, w, h, this.dist * 6);
      if (!this.__noRoad) World.drawRoad(ctx, w, h, this.dist);
      if (!this.__noWorld) World.drawProps(ctx, this.dist);

      /* 远近排序：远的先画 */
      var list = [];
      /* 越过玩家平面的东西直接不画：否则会被透视放大糊住屏幕 */
      var passCut = CFG.playerZ - 2.6;
      for (var i = 0; i < this.entities.length; i++) {
        var rel = this.entities[i].z - this.dist;
        if (rel > passCut && rel < CFG.zFar) list.push({ obj: this.entities[i], z: rel });
      }
      list.sort(function (a, b) { return b.z - a.z; });

      /* 追兵比玩家更靠近相机，必须最后画；危险度低时他在画面底部边缘，不遮挡玩家 */
      var chaserBehind = this.chaser.z > CFG.playerZ;
      if (this.mode !== "menu" && chaserBehind && !this.__noChaser) this.chaser.draw(ctx);

      for (var d = 0; d < list.length; d++) this.drawEntity(ctx, list[d].obj);

      if (this.mode !== "menu") {
        if (!this.__noPlayer) this.player.draw(ctx);
        if (!chaserBehind && !this.__noChaser) this.chaser.draw(ctx);
      }

      if (!this.__noParticles) this.particles.draw(ctx);
      if (!this.__noMotes && !this.__noWorld) World.drawMotes(ctx, w, h);
      World.drawFog(ctx, w, h);

      var spd = U.clamp((this.speed - CFG.speed0) / (CFG.speedMax - CFG.speed0), 0, 1);
      if (this.fartT > 0) spd = Math.min(1, spd + 0.45);
      if (!this.__noSpeed && !this.__noWorld) World.drawSpeedLines(ctx, w, h, spd * (this.mode === "playing" ? 1 : 0.2), this.time);

      ctx.restore();

      World.drawVignette(ctx, w, h, this.mode === "playing" ? this.chaser.danger : 0);
      World.drawFlash(ctx, w, h, this.flash);
    },

    drawEntity: function (ctx, en) {
      var rel = en.lerpZ !== null ? en.lerpZ : (en.z - this.dist);
      var x = en.lerpX !== null ? en.lerpX : en.worldX();


      if (en.kind === "obstacle") {
        var sprite = global.Assets.obstacle(en.type);
        if (!sprite) return;
        var worldH = en.def.vh || (en.def.h + (en.def.bottom || 0));
        var sc = proj.scaleOf(rel);
        var base = proj.project(x, 0, rel);
        ctx.save();
        ctx.globalAlpha = 0.28;
        U.fillEllipse(ctx, base.sx, proj.groundY(rel), sc * en.def.w * 0.42, sc * 0.08, "rgba(0,0,0,0.9)");
        ctx.restore();
        var opts = {};
        if (en.convertFlash) { opts.tint = 1 + en.convertFlash * 0.8; en.convertFlash = Math.max(0, en.convertFlash - 0.05); }
        opts.vis = 1;
        proj.drawSprite(ctx, sprite, en.type, x, rel, worldH, opts);
        if (rel > 6 && rel < 42) {
          var a = U.clamp((rel - 6) / 9, 0, 1) * U.clamp((42 - rel) / 9, 0, 1);
          this.drawActionHint(ctx, x, rel, en.def, a);
        }
      } else {
        var frames = global.Assets.spinFrames;
        var fi = Math.floor((((this.time * 9 + en.spin * 3) % frames) + frames) % frames);
        var ps = global.Assets.pickup(en.type);
        if (!ps) return;
        var yy = (en.lerpY !== null ? en.lerpY : en.y) + (en.lerpY === null ? Math.sin(this.time * 2.4 + en.bob) * 0.07 : 0);
        var p0 = proj.project(x, yy, rel);
        var sc2 = proj.scaleOf(rel);
        var col = en.type === "gem" ? "#ffd400" : en.type === "power" ? "#4be3c8" : "#7ce7ff";
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.4 * U.clamp((rel - 2) / 6, 0, 1);
        var gg = ctx.createLinearGradient(p0.sx, p0.sy - sc2 * 2.0, p0.sx, p0.sy);
        gg.addColorStop(0, U.rgba(col, 0));
        gg.addColorStop(1, U.rgba(col, 0.32));
        U.fillPoly(ctx, [[p0.sx - sc2 * 0.05, p0.sy - sc2 * 2.0], [p0.sx + sc2 * 0.05, p0.sy - sc2 * 2.0],
          [p0.sx + sc2 * 0.24, p0.sy], [p0.sx - sc2 * 0.24, p0.sy]], gg);
        ctx.restore();
        var wh = en.type === "gem" ? 0.55 : en.type === "power" ? 0.62 : 0.58;
        proj.drawSprite(ctx, ps, String(fi), x, rel, wh, { elev: yy });
      }
    },

    drawActionHint: function (ctx, x, rel, def, alpha) {
      if (alpha <= 0.02) return;
      var top = (def.topAbs && def.topAbs > 50) ? (def.bottom + def.h) : (def.bottom + def.h);
      var p = proj.project(x, top + 0.35, rel);
      var s = proj.scaleOf(rel);
      var r = Math.max(5, s * 0.12);
      ctx.save();
      ctx.globalAlpha = U.clamp(alpha, 0, 1) * 0.88;
      ctx.translate(p.sx, p.sy);
      U.fillEllipse(ctx, 0, 0, r * 1.35, r * 1.35, "rgba(8,10,22,0.55)");
      ctx.strokeStyle = def.action === "jump" ? "#7cff4d" : def.action === "slide" ? "#ff4fa3" : "#39e6ff";
      ctx.lineWidth = Math.max(1.5, r * 0.18);
      ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      var u = r * 0.62;
      if (def.action === "jump") {
        ctx.beginPath();
        ctx.moveTo(0, -u); ctx.lineTo(u * 0.78, u * 0.2); ctx.lineTo(u * 0.28, u * 0.2);
        ctx.lineTo(u * 0.28, u); ctx.lineTo(-u * 0.28, u); ctx.lineTo(-u * 0.28, u * 0.2);
        ctx.lineTo(-u * 0.78, u * 0.2); ctx.closePath(); ctx.fill();
      } else if (def.action === "slide") {
        ctx.beginPath();
        ctx.moveTo(0, u); ctx.lineTo(u * 0.78, -u * 0.2); ctx.lineTo(u * 0.28, -u * 0.2);
        ctx.lineTo(u * 0.28, -u); ctx.lineTo(-u * 0.28, -u); ctx.lineTo(-u * 0.28, -u * 0.2);
        ctx.lineTo(-u * 0.78, -u * 0.2); ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-u * 0.15, -u); ctx.lineTo(-u * 0.15, -u * 0.3); ctx.lineTo(-u * 0.9, -u * 0.3);
        ctx.lineTo(-u * 0.9, u * 0.3); ctx.lineTo(-u * 0.15, u * 0.3); ctx.lineTo(-u * 0.15, u);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha *= 0.55;
        ctx.beginPath();
        ctx.moveTo(u * 0.15, -u); ctx.lineTo(u * 0.15, -u * 0.3); ctx.lineTo(u * 0.9, -u * 0.3);
        ctx.lineTo(u * 0.9, u * 0.3); ctx.lineTo(u * 0.15, u * 0.3); ctx.lineTo(u * 0.15, u);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    },

    puffDust: function (n, up) {
      var pl = this.player;
      var p = proj.project(pl.x, 0.05, CFG.playerZ);
      this.particles.burst(p.sx, p.sy + 4, n, {
        colors: ["#cfd6e6", "#9aa2b8", "#f4e6c8"],
        dir: up ? -Math.PI / 2 : Math.PI * 0.5,
        sp0: 40, sp1: up ? 200 : 120, r0: 2, r1: up ? 5 : 8, shape: "blob", g: up ? 220 : 90, life1: 0.55
      });
    },
    cheer: function () {
      this.particles.burst(this.w * 0.5, this.h * 0.42, 26, {
        colors: ["#ffd45e", "#ff4fa3", "#39e6ff", "#b48cff"], sp0: 200, sp1: 580, r0: 3, r1: 8, shape: "shard", g: 460
      });
    }
  };

  global.Game = Game;

  /* 对外测试与自动化接口 */
  global.__THANOS_RUN = {
    game: Game,
    CFG: CFG,
    CHARS: GAME.CHARS,
    CHASERS: GAME.CHASERS,
    OBSTACLES: GAME.OBSTACLES,
    PICKUPS: GAME.PICKUPS,
    boot: function (canvas) { Game.boot(canvas); return Game; },
    start: function (charId) { Game.start(charId || "thanos"); return Game; },
    startGame: function (charId) {
      if (global.ui && global.ui.selectedChar) global.ui.selectedChar = charId || global.ui.selectedChar;
      if (global.ui && global.ui.startGame) global.ui.startGame();
      else Game.start(charId || "thanos");
      return Game;
    },
    pause: function () { if (Game.mode === "playing") Game.togglePause(); return Game; },
    resume: function () { if (Game.mode === "paused") Game.togglePause(); return Game; },
    togglePause: function () { Game.togglePause(); return Game; },
    returnToMenu: function () { if (global.ui && global.ui.showMenu) global.ui.showMenu(); else Game.returnToMenu(); return Game; },
    switchChar: function () { Game.switchChar(); return Game; },
    toggleGod: function () { Game.toggleGod(); return Game; },
    toggleCheat: function (force) { Game.toggleCheat(force); return Game; },
    clickScore: function () { Game.clickScore(); return Game; },
    addEnergy: function (amount, forceFull) { Game.addEnergy(amount, forceFull); return Game; },
    isInvincible: function () { return Game.isInvincible(); },
    useSkill: function () { Game.useSkill(true); return Game; },
    addObstacle: function (type, lane, z, opts) { return Game.addObstacle(type, lane, z, opts); },
    addPickup: function (type, lane, z) { return Game.addPickup(type, lane, z); },
    addCoins: function (lanes, z, shape) { Game.addCoins(lanes, z, shape); return Game; },
    spawnChunk: function (z) { Game.spawnChunk(z); return Game; },
    playerHits: function (en, rel) { return Game.playerHits(en, rel); },
    onHit: function (en) { Game.onHit(en); return Game; },
    onPickup: function (en) { Game.onPickup(en); return Game; },
    addDanger: function (value) { Game.addDanger(value); return Game; },
    addScore: function (value) { Game.addScore(value); return Game; },
    tick: function (dt) { Game.update(typeof dt === "number" ? dt : 1 / 60); return Game; },
    render: function () { Game.render(); return Game; },
    resize: function () { Game.resize(); return Game; }
  };
})(window);
