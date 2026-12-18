/* 灭霸快跑 · 实体：玩家 / 追兵 / 场景物体 / 粒子 */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME, CFG = GAME.CFG, proj = global.Proj;

  /* ===================== 粒子 ===================== */
  function Particles(max) {
    this.list = [];
    this.max = max || 320;
  }
  Particles.prototype.add = function (p) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push(p);
  };
  Particles.prototype.burst = function (x, y, n, opts) {
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var a = opts.dir !== undefined ? opts.dir + U.rand(-0.9, 0.9) : U.rand(Math.PI * 2);
      var sp = U.rand(opts.sp0 || 60, opts.sp1 || 260);
      this.add({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 40),
        g: opts.g === undefined ? 520 : opts.g,
        life: U.rand(opts.life0 || 0.35, opts.life1 || 0.85), t: 0,
        r: U.rand(opts.r0 || 2, opts.r1 || 7),
        color: U.pick(opts.colors || ["#ffd45e", "#ff9e4a", "#fff3c4"]),
        shape: opts.shape || "dot", spin: U.rand(-8, 8), rot: U.rand(Math.PI), drag: opts.drag || 0
      });
    }
  };
  Particles.prototype.smoke = function (x, y, n, colors) {
    for (var i = 0; i < n; i++) {
      this.add({
        x: x + U.rand(-12, 12), y: y + U.rand(-6, 6),
        vx: U.rand(-40, 40), vy: U.rand(-90, -20), g: -30,
        life: U.rand(0.5, 1.1), t: 0, r: U.rand(8, 22),
        color: U.pick(colors || ["#c9d3b0", "#a8c48a", "#e2ead0"]),
        shape: "blob", spin: U.rand(-3, 3), rot: U.rand(Math.PI), drag: 1.6, grow: U.rand(14, 34)
      });
    }
  };
  Particles.prototype.update = function (dt) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.t += dt;
      if (p.t >= p.life) { this.list.splice(i, 1); continue; }
      var dd = p.drag ? Math.exp(-p.drag * dt) : 1;
      p.vx *= dd;
      p.vy = p.vy * dd + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.spin * dt;
      if (p.grow) p.r += p.grow * dt;
    }
  };
  Particles.prototype.draw = function (ctx) {
    for (var i = 0; i < this.list.length; i++) {
      var p = this.list[i];
      var k = 1 - p.t / p.life;
      ctx.save();
      ctx.globalAlpha = U.clamp(k, 0, 1) * (p.shape === "blob" ? 0.5 : 0.95);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "blob") { U.blobPath(ctx, 0, 0, p.r, 0.28, p.rot); ctx.fill(); }
      else if (p.shape === "shard") {
        ctx.beginPath();
        ctx.moveTo(-p.r, -p.r * 0.4); ctx.lineTo(p.r, -p.r * 0.7);
        ctx.lineTo(p.r * 0.6, p.r * 0.7); ctx.lineTo(-p.r * 0.8, p.r * 0.4);
        ctx.closePath(); ctx.fill();
      } else if (p.shape === "ring") {
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.r * (1 + (1 - k) * 2.4), 0, Math.PI * 2); ctx.stroke();
      } else if (p.shape === "star") {
        ctx.beginPath();
        for (var s = 0; s < 8; s++) {
          var a = (s / 8) * Math.PI * 2, rr = s % 2 ? p.r * 0.42 : p.r;
          ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, p.r * (0.4 + k * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  };
  Particles.prototype.clear = function () { this.list.length = 0; };

  /* ===================== 玩家 ===================== */
  function Player() {
    this.lane = 1;
    this.laneFrom = CFG.laneWorldX(1);
    this.laneT = 1;
    this.y = 0; this.vy = 0;
    this.air = false; this.airT = 0;
    this.sliding = false; this.slideT = 0;
    this.state = "run";
    this.hitT = 0; this.skillT = 0; this.invulT = 0;
    this.switchT = 0; this.switchFrom = null;
    this.shield = 0;
    this.runCycle = 0;
    this.x = CFG.laneWorldX(1);
    this.dangerAfterSwitch = 0;
  }

  Player.prototype.char = function () { return GAME.CHARS[this.charId]; };
  Player.prototype.height = function () { return global.Sprites[this.charId].def.height; };
  Player.prototype.topY = function () { return this.sliding ? this.height() * 0.42 : this.height(); };
  Player.prototype.halfWidth = function () { return 0.4; };

  Player.prototype.currentLaneX = function () {
    var target = CFG.laneWorldX(this.lane);
    if (this.laneT >= 1) return target;
    return U.lerp(this.laneFrom, target, U.smoothstep(U.clamp(this.laneT, 0, 1)));
  };
  Player.prototype.moveLane = function (dir) {
    var next = U.clamp(this.lane + dir, 0, 2);
    if (next === this.lane) return false;
    this.laneFrom = this.currentLaneX();
    this.lane = next;
    this.laneT = 0;
    return true;
  };
  Player.prototype.jump = function () {
    if (this.air || this.sliding) return false;
    this.air = true; this.vy = CFG.jumpV; this.airT = 0;
    return true;
  };
  Player.prototype.slide = function () {
    if (this.sliding) return false;
    this.sliding = true; this.slideT = 0;
    if (this.air) this.vy = -Math.abs(this.vy) * 1.25 - 4;
    return true;
  };

  Player.prototype.update = function (dt, speed) {
    if (this.laneT < 1) this.laneT = Math.min(1, this.laneT + dt / CFG.laneTime);
    this.x = this.currentLaneX();

    if (this.air) {
      this.airT += dt;
      this.vy -= CFG.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.air = false; this.vy = 0; this.airT = 0; }
    }
    if (this.sliding) {
      this.slideT += dt;
      if (this.slideT >= CFG.slideTime && !this.air) this.sliding = false;
    }
    if (this.hitT > 0) this.hitT = Math.max(0, this.hitT - dt);
    if (this.invulT > 0) this.invulT = Math.max(0, this.invulT - dt);
    if (this.skillT > 0) this.skillT = Math.max(0, this.skillT - dt);
    if (this.switchT > 0) this.switchT = Math.max(0, this.switchT - dt);

    this.runCycle += dt * (1.4 + speed / 24) * 0.9;

    if (this.skillT > 0) this.state = "skill";
    else if (this.hitT > 0) this.state = "hit";
    else if (this.air) this.state = "air";
    else if (this.sliding) this.state = "slide";
    else this.state = "run";
  };

  Player.prototype.pose = function () {
    var set = global.Sprites[this.charId];
    if (this.state === "air") return set.airPose(this.airT / CFG.jumpTime);
    if (this.state === "slide") return set.slidePose(this.slideT / CFG.slideTime);
    if (this.state === "hit") return set.hitPose(this.hitT / 0.5);
    if (this.state === "skill") return set.skillPose(this.skillT / 0.55);
    return set.runPose(this.runCycle);
  };

  Player.prototype.draw = function (ctx) {
    var set = global.Sprites[this.charId];
    var worldH = set.height;
    var vis = CFG.playerVis;
    var z = CFG.playerZ;
    var sc = proj.scaleOf(z);
    var ground = proj.groundY(z);
    var px = proj.project(this.x, 0, z);
    var opts = {};

    /* 切换残影 */
    if (this.switchT > 0 && this.switchFrom) {
      var k = this.switchT / 0.38;
      var oldSet = global.Sprites[this.switchFrom];
      proj.drawSprite(ctx, oldSet.sprite, oldSet.slidePose(1), this.x, z + (1 - k) * 0.6,
        oldSet.height, { alpha: k * 0.5, vis: vis });
      opts.tint = 1 + k * 0.7;
    }

    /* 影子 */
    ctx.save();
    ctx.globalAlpha = U.clamp(0.4 - this.y * 0.1, 0.06, 0.4);
    U.fillEllipse(ctx, px.sx, ground, sc * 0.4 * (this.sliding ? 1.3 : 1), sc * 0.09, "rgba(0,0,0,0.9)");
    ctx.restore();

    /* 护盾 */
    if (this.shield > 0) {
      var pulse = 1 + Math.sin(global.performance.now() / 180) * 0.05;
      var rr = sc * worldH * vis * 0.6 * pulse;
      var cy = px.sy - sc * (this.y + worldH * 0.45) * vis;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = U.radialGradient(ctx, px.sx, cy, rr,
        [[0, "rgba(120,230,255,0.05)"], [0.75, "rgba(120,230,255,0.15)"], [1, "rgba(160,240,255,0.4)"]]);
      ctx.beginPath(); ctx.arc(px.sx, cy, rr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(210,250,255,0.75)"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }

    opts.elev = this.y;
    if (this.invulT > 0) opts.alpha = 0.55 + 0.45 * Math.sin(global.performance.now() / 55);
    opts.vis = vis;
    proj.drawSprite(ctx, set.sprite, this.pose(), this.x, z, worldH, opts);

    /* 撞击闪光 */
    if (this.hitT > 0.3) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (this.hitT - 0.3) * 1.5;
      ctx.fillStyle = "#ff5566";
      ctx.beginPath();
      ctx.arc(px.sx, px.sy - sc * worldH * vis * 0.45, sc * worldH * vis * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  /* ===================== 追兵 =====================
   * 永远在玩家身后（z > playerZ），危险度越高越靠近、越大。
   * 这样不会挡住玩家，但压迫感照样做出来。
   */
  function Chaser(id) {
    this.id = id;
    this.danger = 0;
    this.z = CFG.chaserFar;
    this.playerX = CFG.laneWorldX(1);
    this.side = 1;
    this.lane = 1;
    this.laneFrom = CFG.laneWorldX(1);
    this.laneT = 1;
    this.runCycle = U.rand(1);
    this.stagger = 0;
    this.lunge = 0;
    this.t = 0;
    this.shake = 0;
  }

  Chaser.prototype.set = function () { return global.Sprites[this.id]; };
  Chaser.prototype.cfg = function () { return GAME.CHASERS[this.id]; };

  /* 追兵在玩家身后 = 更靠近相机 = z 更小 = 屏幕位置更低。
     危险度越高越贴近玩家深度（越大），并用横向偏移避免正后方遮挡。 */
  Chaser.prototype.targetZ = function () {
    /* 屏幕几何：z 越小越靠近相机 -> 越靠画面底部、越被裁切 */
    var z = U.lerp(CFG.chaserFar, CFG.chaserLoom, U.smoothstep(this.danger));

    if (this.stagger > 0) z += (this.stagger / 1.4) * 1.1;   /* 被技能打退：退回画面外 */
    return U.clamp(z, CFG.zNear + 0.6, CFG.playerZ - 1.2);
  };

  /* 侧移用屏幕像素控制（换算成世界单位），保证他永远在画面里、又不会正压住玩家 */
  Chaser.prototype.lateral = function () {
    var side = this.side || 1;
    var px = U.lerp(232, 92, U.smoothstep(this.danger)) * (proj.h / 900);
    return (px / proj.scaleOf(this.z)) * side;
  };

  Chaser.prototype.update = function (dt, player, speed) {
    this.t += dt;
    this.playerX = CFG.laneWorldX(player.lane);
    this.side = this.lane >= player.lane ? 1 : -1;
    this.z = U.approach(this.z, this.targetZ(), dt * (2.6 + this.danger * 4.5));

    /* 往玩家所在车道挤 */
    var want = player.lane;
    if (want !== this.lane && this.laneT >= 1) {
      this.laneFrom = CFG.laneWorldX(this.lane);
      this.lane = want;
      this.laneT = 0;
    }
    if (this.laneT < 1) this.laneT = Math.min(1, this.laneT + dt / 0.3);

    this.runCycle += dt * (1.5 + speed / 26) * (0.85 + this.danger * 0.6);
    this.lunge = Math.max(0, this.lunge - dt * 2.2);
    this.stagger = Math.max(0, this.stagger - dt);
    this.shake = this.danger > 0.75 ? dt : Math.max(0, this.shake - dt);
  };

  Chaser.prototype.currentX = function () {
    var laneX = this.laneT >= 1
      ? CFG.laneWorldX(this.lane)
      : U.lerp(this.laneFrom, CFG.laneWorldX(this.lane), U.smoothstep(this.laneT));
    /* 身后位置：跟着玩家的横向位置 + 侧向偏移 */
    var px = this.playerX === undefined ? laneX : this.playerX;
    return px + this.lateral();
  };

  Chaser.prototype.pose = function () {
    var f = Math.floor(((this.runCycle % 1) + 1) % 1 * global.Sprites.RUN_FRAMES);
    if (this.stagger > 0.05) return "hit|" + (f % 2);
    if (this.danger > 0.72) return "skill|" + (f % 2);
    return "run|" + f;
  };

  Chaser.prototype.draw = function (ctx) {
    var set = this.set();
    var x = this.currentX();
    var worldH = set.height;
    var vis = CFG.chaserVis;
    var sc = proj.scaleOf(this.z);
    var ground = proj.groundY(this.z);
    var p = proj.project(x, 0, this.z);

    /* 影子 */
    ctx.save();
    ctx.globalAlpha = U.clamp(0.34 - (this.z - CFG.chaserNear) * 0.012, 0.08, 0.34);
    U.fillEllipse(ctx, p.sx, ground, sc * 0.44, sc * 0.09, "rgba(0,0,0,0.9)");
    ctx.restore();

    /* 逼近红光（贴地一圈，不遮人） */
    if (this.danger > 0.5) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (this.danger - 0.5) * 0.7;
      var rr = sc * worldH * vis * 0.9;
      ctx.fillStyle = U.radialGradient(ctx, p.sx, ground, rr,
        [[0, "rgba(255,50,60,0.35)"], [1, "rgba(255,50,60,0)"]]);
      ctx.beginPath(); ctx.ellipse(p.sx, ground, rr, rr * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    var jitter = this.danger > 0.8 ? U.rand(-2, 2) * (this.danger - 0.8) * 12 : 0;
    proj.drawSprite(ctx, set.sprite, this.pose(), x, this.z, worldH, { vis: vis });

    /* 逼近到极限：从画面底部伸出一只手抓玩家 */
    if (this.danger > 0.82) {
      var reach = (this.danger - 0.82) / 0.18;
      var pp = proj.project(x, 0, this.z);
      var target = proj.project(this.playerX === undefined ? x : this.playerX, 0.95, CFG.playerZ);
      var hx = U.lerp(pp.sx, target.sx, reach * 0.85) + jitter;
      var hy = U.lerp(pp.sy - sc * worldH * 0.55, target.sy + sc * 0.2, reach * 0.9);
      var col = this.cfg().colors;
      ctx.save();
      ctx.globalAlpha = 0.55 + reach * 0.45;
      ctx.strokeStyle = col.skin;
      ctx.lineWidth = Math.max(4, sc * 0.075);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pp.sx + sc * 0.28, pp.sy - sc * worldH * 0.35);
      ctx.quadraticCurveTo((pp.sx + hx) / 2, hy - sc * 0.25, hx, hy);
      ctx.stroke();
      /* 手指 */
      ctx.lineWidth = Math.max(2.5, sc * 0.038);
      for (var fg = 0; fg < 4; fg++) {
        var ang = -0.5 + fg * 0.34 + Math.sin(this.t * 9 + fg) * 0.12;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(ang - Math.PI / 2) * sc * 0.16, hy + Math.sin(ang - Math.PI / 2) * sc * 0.16);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 逼近条上的怒吼气泡 */
    if (this.danger > 0.85) {
      var top = p.sy - sc * worldH * vis * 1.05;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "rgba(255,40,60,0.9)";
      U.fillEllipse(ctx, p.sx + jitter, top, sc * 0.16, sc * 0.16, "rgba(255,40,60,0.9)");
      ctx.fillStyle = "#fff";
      ctx.font = "bold " + Math.max(8, sc * 0.2) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("!", p.sx + jitter, top);
      ctx.restore();
    }
  };

  /* ===================== 场景物体 ===================== */
  function Entity(kind, type, lane, z, opts) {
    this.kind = kind;
    this.type = type;
    this.lane = lane;
    this.z = z;
    this.dead = false;
    this.y = 0;
    this.offsetX = 0;
    this.def = kind === "obstacle" ? GAME.OBSTACLES[type] : GAME.PICKUPS[type];
    this.spin = U.rand(10);
    this.bob = U.rand(Math.PI * 2);
    this.collected = false;
    this.attr = 0;
    this.attract = false;
    this.lerpX = null; this.lerpY = null; this.lerpZ = null;
    if (opts) for (var k in opts) if (opts.hasOwnProperty(k)) this[k] = opts[k];
  }

  Entity.prototype.worldX = function () { return CFG.laneWorldX(this.lane) + this.offsetX; };
  Entity.prototype.top = function () {
    if (this.kind !== "obstacle") return this.y + 0.45;
    var d = this.def;
    return (d.bottom || 0) + d.h;
  };
  Entity.prototype.bottom = function () {
    return this.kind === "obstacle" ? (this.def.bottom || 0) : this.y - 0.35;
  };

  global.Ent = { Particles: Particles, Player: Player, Chaser: Chaser, Entity: Entity };
})(window);
