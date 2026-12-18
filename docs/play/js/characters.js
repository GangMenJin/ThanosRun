/* 灭霸快跑 · 角色精灵：共享骨骼 + 每个角色自己的画法 */
/* 全部用矢量程序化绘制，然后烘焙成离屏贴图，不依赖任何图片素材 */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME;
  var CU = 100;   /* 角色内部单位：100px = 1 世界单位（实时矢量绘制） */

  /* ---------- 姿态帧 ---------- */
  var RUN_FRAMES = 10;

  function poseSpec(state, frame) { return state + "|" + frame; }

  /* 跑步相位 -> 骨架角度 */
  function runRig(state, frame) {
    if (state === "run") {
      var p = frame / RUN_FRAMES;
      var a = p * Math.PI * 2;
      return {
        t: p,
        thighF: Math.sin(a) * 0.68,
        thighB: Math.sin(a + Math.PI) * 0.68,
        kneeF: 0.35 + Math.max(0, -Math.cos(a)) * 0.95,
        kneeB: 0.35 + Math.max(0, Math.cos(a)) * 0.7,
        armF: Math.sin(a + Math.PI) * 0.62,
        armB: Math.sin(a) * 0.52,
        elbowF: 0.55 + Math.max(0, Math.sin(a)) * 0.5,
        elbowB: 0.55 + Math.max(0, -Math.sin(a)) * 0.5,
        bob: -Math.abs(Math.sin(a * 1)) * 0.035 - 0.0,
        lean: 0.1,
        headTilt: Math.sin(a) * 0.05,
        squash: 1 + Math.cos(a * 2) * 0.02,
        airborne: 0
      };
    }
    if (state === "air") {
      var r = [
        { thighF: 0.95, thighB: -0.35, kneeF: 1.25, kneeB: 0.5, armF: -1.5, armB: -1.1, lean: 0.18, bob: -0.02, squash: 1.05 },
        { thighF: 0.55, thighB: 0.15, kneeF: 0.9, kneeB: 0.4, armF: -1.9, armB: -1.5, lean: 0.05, bob: 0.0, squash: 1.03 },
        { thighF: 0.2, thighB: -0.5, kneeF: 0.5, kneeB: 1.0, armF: -1.2, armB: -1.7, lean: -0.08, bob: -0.01, squash: 1.0 },
        { thighF: -0.15, thighB: -0.55, kneeF: 1.1, kneeB: 1.25, armF: 0.5, armB: 0.2, lean: -0.12, bob: -0.04, squash: 0.94 }
      ][Math.min(3, frame)] || {};
      r.t = 0; r.airborne = 1; r.headTilt = 0; r.squash = r.squash || 1;
      r.elbowF = 0.7; r.elbowB = 0.7;
      return r;
    }
    if (state === "slide") {
      var s = frame === 0
        ? { thighF: 1.25, thighB: 1.05, kneeF: 0.15, kneeB: 0.55, armF: 1.4, armB: 1.1, lean: -0.62, bob: -0.3, squash: 0.9 }
        : { thighF: 1.45, thighB: 1.2, kneeF: 0.1, kneeB: 0.35, armF: 1.5, armB: 1.2, lean: -0.72, bob: -0.34, squash: 0.86 };
      s.t = 0; s.airborne = 0; s.headTilt = -0.15; s.elbowF = 0.4; s.elbowB = 0.4;
      return s;
    }
    if (state === "hit") {
      var h = frame === 0
        ? { thighF: -0.35, thighB: 0.4, kneeF: 0.6, kneeB: 0.3, armF: -2.0, armB: -1.7, lean: -0.3, bob: -0.05, squash: 0.96 }
        : { thighF: -0.2, thighB: 0.55, kneeF: 0.85, kneeB: 0.25, armF: -2.3, armB: -1.9, lean: -0.42, bob: 0, squash: 1.02 };
      h.t = 0; h.airborne = 0; h.headTilt = -0.25; h.elbowF = 1.1; h.elbowB = 1.0;
      return h;
    }
    if (state === "skill") {
      var k = frame === 0
        ? { thighF: 0.7, thighB: -0.5, kneeF: 0.9, kneeB: 0.4, armF: -2.4, armB: -2.2, lean: 0.3, bob: -0.03, squash: 1.06 }
        : { thighF: 1.0, thighB: -0.7, kneeF: 1.1, kneeB: 0.3, armF: -2.8, armB: -2.6, lean: 0.42, bob: -0.05, squash: 1.1 };
      k.t = 0; k.airborne = 0.4; k.headTilt = 0.1; k.elbowF = 0.5; k.elbowB = 0.5;
      return k;
    }
    return runRig("run", 0);
  }

  /* ---------- 通用骨架 ---------- */
  /* geom: 各角色比例；style: 各角色画法回调 */
  function buildRunner(def) {
    var H = def.height * CU;
    var g = {
      H: H,
      hipY: -H * (def.hip || 0.52),
      shoulderY: -H * (def.shoulder || 0.83),
      neckY: -H * (def.neck || 0.86),
      headR: H * (def.headR || 0.115),
      torsoW: H * (def.torsoW || 0.2),
      hipW: H * (def.hipW || 0.14),
      armLen: H * (def.armLen || 0.30),
      foreLen: H * (def.foreLen || 0.27),
      thighLen: H * (def.thighLen || 0.26),
      shinLen: H * (def.shinLen || 0.26),
      legW: H * (def.legW || 0.085),
      armW: H * (def.armW || 0.062),
      footW: H * (def.footW || 0.11)
    };

    var sprite = {
      live: true,
      /* 实时矢量绘制没有缓存，这两个方法只为兼容旧调用点 */
      get: function (pose) {
        return { live: true, pose: pose, canvas: null, ox: 0, oy: 0 };
      },
      clear: function () {},
      /* ctx 已平移到脚底原点，且 1 世界单位 = 100px */
      render: function (ctx, pose) {
        var parts = pose.split("|");
        var rig = runRig(parts[0], parseInt(parts[1] || "0", 10) || 0);
        renderFrame(ctx, def, g, rig, parts[0]);
      }
    };

    return {
      sprite: sprite,
      def: def,
      geom: g,
      height: def.height,
      /* 碰撞盒（世界单位） */
      hitbox: def.hitbox,
      pose: function (state, frame) { return poseSpec(state, frame); },
      runPose: function (t) {
        return poseSpec("run", Math.floor(((t % 1) + 1) % 1 * RUN_FRAMES));
      },
      airPose: function (k) { return poseSpec("air", U.clamp(Math.floor(k * 4), 0, 3)); },
      slidePose: function (k) { return poseSpec("slide", k > 0.4 ? 1 : 0); },
      hitPose: function (k) { return poseSpec("hit", k > 0.5 ? 1 : 0); },
      skillPose: function (k) { return poseSpec("skill", k > 0.4 ? 1 : 0); }
    };
  }

  function renderFrame(ctx, def, g, rig, state) {
    var style = def.style;
    (function () {
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.save();
        ctx.translate(0, rig.bob * g.H);
        ctx.scale(rig.squash > 0 ? 1 : 1, 1);

        var lean = rig.lean;

        /* ---- 后腿 / 后臂 ---- */
        drawLeg(ctx, g, style, -g.hipW * 0.55, rig.thighB, rig.kneeB, true);
        drawArm(ctx, g, style, -g.torsoW * 0.78, rig.armB, rig.elbowB, true, false);

        /* ---- 躯干 ---- */
        ctx.save();
        ctx.translate(0, g.hipY * 0.0 + 0);
        ctx.rotate(lean * 0.35);
        style.torso(ctx, g, state, rig);
        ctx.restore();

        /* ---- 前腿 ---- */
        drawLeg(ctx, g, style, g.hipW * 0.55, rig.thighF, rig.kneeF, false);

        /* ---- 头 ---- */
        ctx.save();
        var hx = Math.sin(lean) * (g.shoulderY - g.hipY) * 0.9;
        var hy = g.neckY + Math.sin(lean) * 4;
        ctx.translate(hx, hy);
        ctx.rotate(rig.headTilt + lean * 0.25);
        style.head(ctx, g, state, rig);
        ctx.restore();

        /* ---- 前臂 + 手持物 ---- */
        drawArm(ctx, g, style, g.torsoW * 0.78, rig.armF, rig.elbowF, false, true, style, rig, state);

        /* ---- 额外装饰（汗滴、围兜、扫帚等） ---- */
        if (style.extras) style.extras(ctx, g, state, rig);

        ctx.restore();
        ctx.restore();
    })();
  }

  function drawLeg(ctx, g, style, x0, thigh, knee, back) {
    var y0 = g.hipY;
    var kx = x0 + Math.sin(thigh) * g.thighLen;
    var ky = y0 + Math.cos(thigh) * g.thighLen;
    var shinAngle = thigh - knee;
    var fx = kx + Math.sin(shinAngle) * g.shinLen;
    var fy = ky + Math.cos(shinAngle) * g.shinLen;
    ctx.globalAlpha = back ? 0.86 : 1;
    style.leg(ctx, g, x0, y0, kx, ky, fx, fy, back);
    ctx.globalAlpha = 1;
  }

  function drawArm(ctx, g, style, x0, arm, elbow, back, front, holder, rig, state) {
    var y0 = g.shoulderY + g.H * 0.02;
    var ex = x0 + Math.sin(arm) * g.armLen;
    var ey = y0 + Math.cos(arm) * g.armLen;
    var foreAngle = arm - elbow;
    var hx = ex + Math.sin(foreAngle) * g.foreLen;
    var hy = ey + Math.cos(foreAngle) * g.foreLen;
    ctx.globalAlpha = back ? 0.86 : 1;
    style.arm(ctx, g, x0, y0, ex, ey, hx, hy, back, front);
    ctx.globalAlpha = 1;
    if (front && holder && style.held) style.held(ctx, g, hx, hy, foreAngle, rig, state);
    if (front && holder && style.hand) style.hand(ctx, g, hx, hy, foreAngle);
  }

  /* =====================================================================
   *  灭霸
   * ===================================================================== */
  var C = GAME.CHARS, CH = GAME.CHASERS;

  var thanosStyle = {
    torso: function (ctx, g, state) {
      var col = C.thanos.colors;
      var tw = g.torsoW * 1.25, top = g.shoulderY - g.H * 0.02, bot = g.hipY + g.H * 0.02;
      /* 胸甲 */
      U.fillPoly(ctx, [
        [-tw, top], [tw, top], [tw * 0.92, top + (bot - top) * 0.52],
        [tw * 0.62, bot], [-tw * 0.62, bot], [-tw * 0.92, top + (bot - top) * 0.52]
      ], U.vGradient(ctx, 0, top, bot, [[0, U.shade(col.suit, 0.18)], [0.45, col.suit], [1, U.shade(col.suit, -0.28)]]));
      /* 金色胸甲纹 */
      ctx.strokeStyle = col.armor;
      ctx.lineWidth = g.H * 0.022;
      U.poly(ctx, [[-tw * 0.8, top + 6], [0, top + (bot - top) * 0.42], [tw * 0.8, top + 6]]);
      ctx.stroke();
      U.fillRrect(ctx, -tw * 0.5, bot - g.H * 0.09, g.H * 0.1, g.H * 0.06, 3, col.armor);
      /* 腰带 */
      U.fillRrect(ctx, -tw * 0.72, bot - g.H * 0.03, tw * 1.44, g.H * 0.05, 4, U.shade(col.armor, -0.15));
      U.fillRrect(ctx, -g.H * 0.04, bot - g.H * 0.035, g.H * 0.08, g.H * 0.06, 3, col.accent);
      /* 肩甲 */
      U.fillBlob(ctx, -tw * 1.02, top + g.H * 0.02, g.H * 0.085, U.shade(col.armor, 0.1), 0.16, 1);
      U.fillBlob(ctx, tw * 1.02, top + g.H * 0.02, g.H * 0.085, col.armor, 0.16, 2);
      ctx.strokeStyle = U.shade(col.armor, -0.35);
      ctx.lineWidth = 2;
      ctx.stroke();
    },
    head: function (ctx, g, state) {
      var col = C.thanos.colors;
      var r = g.headR * 1.18;
      /* 大下巴头型 */
      U.fillPoly(ctx, [
        [-r * 0.92, -r * 0.75], [r * 0.92, -r * 0.75], [r * 0.86, r * 0.42],
        [r * 0.42, r * 1.18], [-r * 0.42, r * 1.18], [-r * 0.86, r * 0.42]
      ], U.vGradient(ctx, 0, -r, r * 1.2, [[0, U.shade(col.skin, 0.22)], [1, U.shade(col.skin, -0.16)]]));
      /* 竖向下巴沟（灭霸标志性长下巴） */
      ctx.strokeStyle = U.shade(col.skin, -0.3);
      ctx.lineWidth = Math.max(1.5, r * 0.09);
      ctx.beginPath(); ctx.moveTo(0, r * 0.5); ctx.lineTo(0, r * 1.1); ctx.stroke();
      /* 眉头 + 眼 */
      ctx.fillStyle = U.shade(col.dark, -0.1);
      U.fillRrect(ctx, -r * 0.78, -r * 0.28, r * 0.62, r * 0.16, 2, ctx.fillStyle);
      U.fillRrect(ctx, r * 0.16, -r * 0.28, r * 0.62, r * 0.16, 2, ctx.fillStyle);
      U.fillEllipse(ctx, -r * 0.46, -r * 0.02, r * 0.2, r * 0.15, "#1a1030");
      U.fillEllipse(ctx, r * 0.46, -r * 0.02, r * 0.2, r * 0.15, "#1a1030");
      U.fillEllipse(ctx, -r * 0.42, -r * 0.06, r * 0.07, r * 0.06, "#fff");
      U.fillEllipse(ctx, r * 0.5, -r * 0.06, r * 0.07, r * 0.06, "#fff");
      /* 嘴 */
      ctx.strokeStyle = U.shade(col.skin, -0.42);
      ctx.lineWidth = Math.max(1.5, r * 0.1);
      ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.62); ctx.lineTo(r * 0.3, r * 0.62); ctx.stroke();
      /* 头侧高光 */
      U.fillEllipse(ctx, -r * 0.55, -r * 0.5, r * 0.3, r * 0.16, U.rgba("#ffffff", 0.22), -0.5);
    },
    leg: function (ctx, g, x0, y0, kx, ky, fx, fy, back) {
      var col = C.thanos.colors;
      var c = back ? U.shade(col.dark, -0.12) : col.dark;
      U.limb(ctx, x0, y0, kx, ky, g.legW * 1.15, c);
      U.limb(ctx, kx, ky, fx, fy, g.legW * 0.95, c);
      /* 金护膝 */
      U.fillBlob(ctx, kx, ky, g.legW * 0.66, back ? U.shade(col.armor, -0.2) : col.armor, 0.2, 3);
      /* 靴子 */
      U.fillRrect(ctx, fx - g.footW * 0.5, fy - g.H * 0.02, g.footW * 1.25, g.H * 0.05, 4, back ? U.shade(col.armor, -0.25) : U.shade(col.armor, -0.05));
    },
    arm: function (ctx, g, x0, y0, ex, ey, hx, hy, back) {
      var col = C.thanos.colors;
      var c = back ? U.shade(col.skin, -0.18) : col.skin;
      U.limb(ctx, x0, y0, ex, ey, g.armW * 1.15, back ? U.shade(col.suit, -0.2) : col.suit);
      U.limb(ctx, ex, ey, hx, hy, g.armW, c);
      U.fillEllipse(ctx, hx, hy, g.armW * 0.72, g.armW * 0.72, c);
    },
    /* 右手无限手套 */
    hand: function (ctx, g, hx, hy, ang) {
      var col = C.thanos.colors;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang * 0.4);
      U.fillRrect(ctx, -g.H * 0.05, -g.H * 0.055, g.H * 0.105, g.H * 0.11, 5, col.armor);
      ctx.strokeStyle = U.shade(col.armor, -0.4); ctx.lineWidth = 2; ctx.stroke();
      /* 四指关节 */
      for (var i = 0; i < 4; i++) {
        U.fillRrect(ctx, -g.H * 0.045 + i * g.H * 0.026, -g.H * 0.075, g.H * 0.02, g.H * 0.026, 2, U.shade(col.armor, 0.2));
      }
      var gems = ["#ff4d4d", "#39e6ff", "#7cff4d", "#ffd400", "#ff7ad9", "#b48cff"];
      for (var j = 0; j < 6; j++) {
        var gx = -g.H * 0.04 + (j % 3) * g.H * 0.04;
        var gy = -g.H * 0.02 + Math.floor(j / 3) * g.H * 0.04;
        U.fillBlob(ctx, gx, gy, g.H * 0.016, gems[j], 0.25, j);
        U.fillEllipse(ctx, gx - g.H * 0.005, gy - g.H * 0.005, g.H * 0.006, g.H * 0.004, U.rgba("#ffffff", 0.8));
      }
      ctx.restore();
    },
    extras: function (ctx, g, state) {
      if (state === "skill") {
        var col = C.thanos.colors;
        ctx.globalCompositeOperation = "lighter";
        U.fillEllipse(ctx, g.torsoW * 0.78 + g.armLen, g.shoulderY + g.H * 0.02, g.H * 0.3, g.H * 0.3,
          U.radialGradient(ctx, 0, 0, g.H * 0.3, [[0, U.rgba(col.accent, 0.75)], [1, U.rgba(col.accent, 0)]]));
        ctx.globalCompositeOperation = "source-over";
      }
    }
  };

  /* =====================================================================
   *  肛门紧 —— 夹紧小跑，胸前一个"紧"字
   * ===================================================================== */
  var aomenStyle = {
    torso: function (ctx, g, state) {
      var col = C.aomenjin.colors;
      var tw = g.torsoW * 0.86, top = g.shoulderY, bot = g.hipY + g.H * 0.03;
      /* 紧身衣 */
      U.fillPoly(ctx, [
        [-tw, top], [tw, top], [tw * 1.12, bot], [-tw * 1.12, bot]
      ], U.vGradient(ctx, 0, top, bot, [[0, U.shade(col.suit, 0.22)], [1, U.shade(col.suit, -0.12)]]));
      /* 白领 */
      U.fillRrect(ctx, -tw * 0.9, top - g.H * 0.02, tw * 1.8, g.H * 0.045, 4, "#fff7ef");
      /* 胸前"紧"字围兜 */
      var bw = tw * 1.5, bh = (bot - top) * 0.62;
      U.fillRrect(ctx, -bw / 2, top + g.H * 0.045, bw, bh, 6, "#fff2f6");
      ctx.strokeStyle = col.dark; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = col.dark;
      ctx.font = "bold " + Math.round(g.H * 0.2) + "px 'Microsoft YaHei','PingFang SC',sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("紧", 0, top + g.H * 0.045 + bh * 0.55);
      /* 腰带（憋住） */
      U.fillRrect(ctx, -tw * 1.2, bot - g.H * 0.045, tw * 2.4, g.H * 0.05, 4, col.armor);
    },
    head: function (ctx, g, state) {
      var col = C.aomenjin.colors;
      var r = g.headR * 1.05;
        U.blobPath(ctx, 0, 0, r, 0.06, 1.1);
      ctx.fillStyle = U.vGradient(ctx, 0, -r, r, [[0, U.shade(col.skin, 0.25)], [1, U.shade(col.skin, -0.1)]]);
      ctx.fill();
      /* 稀疏黑发 */
      ctx.fillStyle = "#2b1d16";
      U.fillEllipse(ctx, 0, -r * 0.72, r * 0.86, r * 0.4, "#2b1d16");
      for (var i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(-r * 0.5 + i * r * 0.34, -r * 0.92);
        ctx.rotate(-0.4 + i * 0.28);
        U.fillEllipse(ctx, 0, 0, r * 0.06, r * 0.28, "#2b1d16");
        ctx.restore();
      }
      /* 惊恐眼（瞪大） */
      U.fillEllipse(ctx, -r * 0.38, -r * 0.02, r * 0.28, r * 0.3, "#fff");
      U.fillEllipse(ctx, r * 0.38, -r * 0.02, r * 0.28, r * 0.3, "#fff");
      var look = state === "hit" ? 0 : r * 0.07;
      U.fillEllipse(ctx, -r * 0.36 + look, -r * 0.02, r * 0.12, r * 0.14, "#20140f");
      U.fillEllipse(ctx, r * 0.4 + look, -r * 0.02, r * 0.12, r * 0.14, "#20140f");
      /* 八字眉（痛苦） */
      ctx.strokeStyle = "#2b1d16"; ctx.lineWidth = Math.max(2, r * 0.12);
      ctx.beginPath(); ctx.moveTo(-r * 0.66, -r * 0.42); ctx.lineTo(-r * 0.16, -r * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.66, -r * 0.42); ctx.lineTo(r * 0.16, -r * 0.3); ctx.stroke();
      /* 抿紧的嘴 */
      ctx.strokeStyle = "#a2312f"; ctx.lineWidth = Math.max(2, r * 0.13);
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.55); ctx.quadraticCurveTo(0, r * 0.42, r * 0.3, r * 0.55);
      ctx.stroke();
      /* 腮红 + 汗 */
      U.fillEllipse(ctx, -r * 0.62, r * 0.26, r * 0.2, r * 0.12, U.rgba("#ff6b8a", 0.45));
      U.fillEllipse(ctx, r * 0.62, r * 0.26, r * 0.2, r * 0.12, U.rgba("#ff6b8a", 0.45));
      sweat(ctx, r, -r * 0.95, -r * 0.1);
      sweat(ctx, r, r * 1.02, r * 0.15);
    },
    leg: function (ctx, g, x0, y0, kx, ky, fx, fy, back) {
      var col = C.aomenjin.colors;
      var c = back ? U.shade(col.suit, -0.22) : col.suit;
      U.limb(ctx, x0, y0, kx, ky, g.legW * 0.92, c);
      U.limb(ctx, kx, ky, fx, fy, g.legW * 0.8, c);
      U.fillRrect(ctx, fx - g.footW * 0.42, fy - g.H * 0.018, g.footW * 1.05, g.H * 0.042, 4, back ? "#d9dbe6" : "#fff");
    },
    arm: function (ctx, g, x0, y0, ex, ey, hx, hy, back) {
      var col = C.aomenjin.colors;
      var c = back ? U.shade(col.skin, -0.12) : col.skin;
      U.limb(ctx, x0, y0, ex, ey, g.armW * 0.85, back ? U.shade(col.suit, -0.2) : col.suit);
      U.limb(ctx, ex, ey, hx, hy, g.armW * 0.78, c);
      U.fillEllipse(ctx, hx, hy, g.armW * 0.58, g.armW * 0.58, c);
    },
    /* 双手掐腰 */
    held: function (ctx, g, hx, hy, ang) {
      var col = C.aomenjin.colors;
      ctx.save();
      ctx.translate(hx, hy);
      U.fillEllipse(ctx, 0, 0, g.H * 0.03, g.H * 0.03, col.skin);
      ctx.strokeStyle = U.shade(col.dark, 0.1); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, g.H * 0.03, 0.3, 2.6); ctx.stroke();
      ctx.restore();
    },
    extras: function (ctx, g, state, rig) {
      var col = C.aomenjin.colors;
      if (state === "skill" || state === "slide") {
        /* 屁云 */
        ctx.globalCompositeOperation = "source-over";
        for (var i = 0; i < 4; i++) {
          var bx = -g.H * (0.2 + i * 0.16), by = g.hipY + g.H * 0.1 + i * g.H * 0.015;
          var br = g.H * (0.12 - i * 0.02);
          U.fillBlob(ctx, bx, by, br, U.rgba(i % 2 ? "#9be36b" : "#c8f08a", 0.6 - i * 0.12), 0.3, i + 1);
        }
      }
      if (state === "run") {
        /* 紧张抖动线 */
        ctx.strokeStyle = U.rgba(col.accent, 0.5);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-g.torsoW * 1.9, g.hipY - g.H * 0.12);
        ctx.lineTo(-g.torsoW * 1.4, g.hipY - g.H * 0.1);
        ctx.stroke();
      }
    }
  };

  function sweat(ctx, r, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    U.fillPoly(ctx, [[0, -r * 0.3], [r * 0.14, r * 0.05], [0, r * 0.2], [-r * 0.14, r * 0.05]], U.rgba("#7ce7ff", 0.85));
    ctx.restore();
  }

  /* =====================================================================
   *  灭建国（保安）
   * ===================================================================== */
  var jianguoStyle = {
    torso: function (ctx, g, state) {
      var col = CH.jianguo.colors;
      var tw = g.torsoW * 1.15, top = g.shoulderY, bot = g.hipY + g.H * 0.05;
      /* 深蓝制服 */
      U.fillPoly(ctx, [[-tw, top], [tw, top], [tw * 1.06, bot], [-tw * 1.06, bot]],
        U.vGradient(ctx, 0, top, bot, [[0, U.shade(col.suit, 0.16)], [1, U.shade(col.suit, -0.2)]]));
      /* 大肚子 */
      U.fillBlob(ctx, 0, bot - g.H * 0.06, tw * 0.95, U.shade(col.suit, 0.06), 0.1, 5);
      /* 反光背心（黄条） */
      ctx.strokeStyle = col.armor; ctx.lineWidth = g.H * 0.035;
      ctx.beginPath(); ctx.moveTo(-tw * 0.5, top); ctx.lineTo(-tw * 0.42, bot); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tw * 0.5, top); ctx.lineTo(tw * 0.42, bot); ctx.stroke();
      U.fillRrect(ctx, -tw * 1.02, top + (bot - top) * 0.42, tw * 2.04, g.H * 0.035, 2, "#dfe6ef");
      /* 胸牌 */
      U.fillRrect(ctx, tw * 0.18, top + g.H * 0.06, g.H * 0.1, g.H * 0.055, 2, col.accent);
      ctx.fillStyle = "#1b2434";
      ctx.font = "bold " + Math.round(g.H * 0.05) + "px 'Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("保安", tw * 0.18 + g.H * 0.05, top + g.H * 0.088);
      /* 对讲机 */
      U.fillRrect(ctx, -tw * 0.82, top + g.H * 0.05, g.H * 0.05, g.H * 0.08, 2, "#22283a");
      U.limb(ctx, -tw * 0.8, top + g.H * 0.05, -tw * 0.86, top - g.H * 0.05, 2, "#22283a");
    },
    head: function (ctx, g, state) {
      var col = CH.jianguo.colors;
      var r = g.headR * 1.12;
        U.blobPath(ctx, 0, r * 0.06, r * 1.02, 0.07, 1.2);
      ctx.fillStyle = U.vGradient(ctx, 0, -r, r, [[0, U.shade(col.skin, 0.2)], [1, U.shade(col.skin, -0.12)]]);
      ctx.fill();
      /* 双下巴 */
      U.fillEllipse(ctx, 0, r * 0.88, r * 0.72, r * 0.34, U.shade(col.skin, -0.08));
      /* 大盖帽 */
      U.fillEllipse(ctx, 0, -r * 0.72, r * 1.16, r * 0.52, U.shade(col.suit, -0.1));
      U.fillRrect(ctx, -r * 1.1, -r * 0.78, r * 2.2, r * 0.44, 4, col.suit);
      U.fillEllipse(ctx, 0, -r * 1.12, r * 0.92, r * 0.34, U.shade(col.suit, 0.18));
      U.fillRrect(ctx, -r * 1.32, -r * 0.44, r * 2.64, r * 0.2, 3, "#1a2233");
      /* 帽徽 */
      U.fillBlob(ctx, 0, -r * 1.06, r * 0.24, col.accent, 0.3, 2);
      /* 怒目 + 浓眉 */
      ctx.strokeStyle = "#251a12"; ctx.lineWidth = Math.max(2.5, r * 0.16);
      ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.1); ctx.lineTo(-r * 0.18, r * 0.08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.1); ctx.lineTo(r * 0.18, r * 0.08); ctx.stroke();
      U.fillEllipse(ctx, -r * 0.42, r * 0.2, r * 0.17, r * 0.14, "#fff");
      U.fillEllipse(ctx, r * 0.42, r * 0.2, r * 0.17, r * 0.14, "#fff");
      U.fillEllipse(ctx, -r * 0.4, r * 0.22, r * 0.09, r * 0.09, "#1b140e");
      U.fillEllipse(ctx, r * 0.44, r * 0.22, r * 0.09, r * 0.09, "#1b140e");
      /* 吼叫的嘴 */
      if (state === "run" || state === "skill") {
        U.fillEllipse(ctx, 0, r * 0.72, r * 0.3, r * 0.22, "#5c2020");
        U.fillRrect(ctx, -r * 0.22, r * 0.58, r * 0.44, r * 0.08, 2, "#fff");
      } else {
        ctx.strokeStyle = "#5c2020"; ctx.lineWidth = Math.max(2, r * 0.12);
        ctx.beginPath(); ctx.moveTo(-r * 0.28, r * 0.7); ctx.lineTo(r * 0.28, r * 0.7); ctx.stroke();
      }
      /* 哨子 */
      U.fillBlob(ctx, r * 0.95, r * 0.5, r * 0.2, col.armor, 0.15, 1);
    },
    leg: function (ctx, g, x0, y0, kx, ky, fx, fy, back) {
      var col = CH.jianguo.colors;
      var c = back ? U.shade(col.suit, -0.3) : U.shade(col.suit, -0.12);
      U.limb(ctx, x0, y0, kx, ky, g.legW * 1.1, c);
      U.limb(ctx, kx, ky, fx, fy, g.legW * 0.95, c);
      U.fillRrect(ctx, fx - g.footW * 0.5, fy - g.H * 0.022, g.footW * 1.3, g.H * 0.055, 4, back ? "#151a26" : "#20263a");
    },
    arm: function (ctx, g, x0, y0, ex, ey, hx, hy, back) {
      var col = CH.jianguo.colors;
      var c = back ? U.shade(col.suit, -0.26) : U.shade(col.suit, 0.05);
      U.limb(ctx, x0, y0, ex, ey, g.armW * 1.05, c);
      U.limb(ctx, ex, ey, hx, hy, g.armW * 0.92, c);
      U.fillEllipse(ctx, hx, hy, g.armW * 0.62, g.armW * 0.62, col.skin);
    },
    /* 手里的橡胶棍 / 哨子手势 */
    held: function (ctx, g, hx, hy, ang) {
      var col = CH.jianguo.colors;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang * 0.5 + 0.6);
      U.fillRrect(ctx, 0, -g.H * 0.02, g.H * 0.3, g.H * 0.04, 3, "#2a2f3f");
      U.fillRrect(ctx, g.H * 0.26, -g.H * 0.028, g.H * 0.06, g.H * 0.056, 3, col.armor);
      ctx.restore();
    },
    extras: function (ctx, g, state) {
      var col = CH.jianguo.colors;
      if (state === "skill") {
        /* 警灯 */
        ctx.globalCompositeOperation = "lighter";
        U.fillEllipse(ctx, 0, g.hipY - g.H * 0.3, g.H * 0.4, g.H * 0.4,
          U.radialGradient(ctx, 0, 0, g.H * 0.4, [[0, U.rgba(col.accent, 0.7)], [1, U.rgba(col.accent, 0)]]));
        ctx.globalCompositeOperation = "source-over";
      }
    }
  };

  /* =====================================================================
   *  扫福瑞（扫地兽装）
   * ===================================================================== */
  var furryStyle = {
    torso: function (ctx, g, state) {
      var col = CH.furry.colors;
      var tw = g.torsoW * 1.05, top = g.shoulderY, bot = g.hipY + g.H * 0.04;
      U.fillBlob(ctx, 0, (top + bot) / 2, tw * 1.25, U.vGradient(ctx, 0, top, bot, [[0, U.shade(col.suit, 0.2)], [1, U.shade(col.suit, -0.15)]]), 0.1, 9);
      /* 白肚皮 */
      U.fillEllipse(ctx, 0, bot - g.H * 0.06, tw * 0.62, g.H * 0.14, U.shade(col.armor, 0.1));
      /* 围裙（保洁） */
      U.fillPoly(ctx, [[-tw * 0.7, top + g.H * 0.08], [tw * 0.7, top + g.H * 0.08], [tw * 0.86, bot], [-tw * 0.86, bot]],
        U.rgba("#ffffff", 0.22));
      ctx.fillStyle = "#fff";
      ctx.font = "bold " + Math.round(g.H * 0.075) + "px 'Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("福瑞物业", 0, top + (bot - top) * 0.4);
    },
    head: function (ctx, g, state) {
      var col = CH.furry.colors;
      var r = g.headR * 1.3;
      /* 兽耳 */
      U.fillPoly(ctx, [[-r * 0.8, -r * 0.5], [-r * 1.05, -r * 1.85], [-r * 0.18, -r * 0.92]], U.shade(col.suit, -0.1));
      U.fillPoly(ctx, [[r * 0.8, -r * 0.5], [r * 1.05, -r * 1.85], [r * 0.18, -r * 0.92]], U.shade(col.suit, -0.1));
      U.fillPoly(ctx, [[-r * 0.72, -r * 0.62], [-r * 0.88, -r * 1.5], [-r * 0.3, -r * 0.9]], U.rgba("#ff9ec4", 0.9));
      U.fillPoly(ctx, [[r * 0.72, -r * 0.62], [r * 0.88, -r * 1.5], [r * 0.3, -r * 0.9]], U.rgba("#ff9ec4", 0.9));
      /* 毛脑袋 */
        U.blobPath(ctx, 0, 0, r, 0.09, 1.05);
      ctx.fillStyle = U.vGradient(ctx, 0, -r, r, [[0, U.shade(col.suit, 0.24)], [1, col.suit]]);
      ctx.fill();
      /* 口鼻 */
      U.fillEllipse(ctx, 0, r * 0.42, r * 0.6, r * 0.42, U.shade(col.armor, 0.15));
      U.fillEllipse(ctx, 0, r * 0.24, r * 0.16, r * 0.12, "#3a2a3f");
      ctx.strokeStyle = "#3a2a3f"; ctx.lineWidth = Math.max(1.6, r * 0.07);
      ctx.beginPath(); ctx.moveTo(-r * 0.22, r * 0.58); ctx.quadraticCurveTo(0, r * 0.72, r * 0.22, r * 0.58); ctx.stroke();
      /* 大眼（兽装护目镜） */
      U.fillEllipse(ctx, -r * 0.44, -r * 0.12, r * 0.3, r * 0.28, "#fff");
      U.fillEllipse(ctx, r * 0.44, -r * 0.12, r * 0.3, r * 0.28, "#fff");
      U.fillEllipse(ctx, -r * 0.42, -r * 0.1, r * 0.15, r * 0.17, col.accent);
      U.fillEllipse(ctx, r * 0.46, -r * 0.1, r * 0.15, r * 0.17, col.accent);
      U.fillEllipse(ctx, -r * 0.42, -r * 0.1, r * 0.07, r * 0.09, "#20182f");
      U.fillEllipse(ctx, r * 0.46, -r * 0.1, r * 0.07, r * 0.09, "#20182f");
      /* 护目镜带 */
      ctx.strokeStyle = U.rgba("#20182f", 0.5); ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.moveTo(-r * 0.98, -r * 0.36); ctx.lineTo(r * 0.98, -r * 0.36); ctx.stroke();
    },
    leg: function (ctx, g, x0, y0, kx, ky, fx, fy, back) {
      var col = CH.furry.colors;
      var c = back ? U.shade(col.suit, -0.24) : U.shade(col.suit, 0.08);
      U.limb(ctx, x0, y0, kx, ky, g.legW * 1.1, c);
      U.limb(ctx, kx, ky, fx, fy, g.legW * 0.95, c);
      /* 兽爪 */
      U.fillBlob(ctx, fx + g.footW * 0.2, fy - g.H * 0.005, g.footW * 0.52, back ? U.shade(col.armor, -0.2) : col.armor, 0.25, 4);
    },
    arm: function (ctx, g, x0, y0, ex, ey, hx, hy, back) {
      var col = CH.furry.colors;
      var c = back ? U.shade(col.suit, -0.2) : U.shade(col.suit, 0.12);
      U.limb(ctx, x0, y0, ex, ey, g.armW * 1.05, c);
      U.limb(ctx, ex, ey, hx, hy, g.armW * 0.95, c);
      U.fillBlob(ctx, hx, hy, g.armW * 0.66, col.armor, 0.22, 6);
    },
    /* 大扫帚 */
    held: function (ctx, g, hx, hy, ang) {
      var col = CH.furry.colors;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang * 0.6 - 0.9);
      /* 杆 */
      U.fillRrect(ctx, -g.H * 0.02, -g.H * 0.02, g.H * 0.46, g.H * 0.045, 3, "#b98a52");
      ctx.strokeStyle = U.shade("#b98a52", -0.3); ctx.lineWidth = 1.5; ctx.stroke();
      /* 帚头 */
      var bx = g.H * 0.44;
      for (var i = 0; i < 9; i++) {
        var spread = (i - 4) * 0.09;
        U.limb(ctx, bx, 0, bx + g.H * 0.2, Math.sin(spread) * g.H * 0.24, g.H * 0.018, i % 2 ? col.accent : "#e8eef6");
      }
      U.fillRrect(ctx, bx - g.H * 0.03, -g.H * 0.06, g.H * 0.06, g.H * 0.12, 3, col.suit);
      ctx.restore();
    },
    extras: function (ctx, g, state) {
      var col = CH.furry.colors;
      /* 尾巴 */
      U.fillBlob(ctx, -g.torsoW * 1.3, g.hipY - g.H * 0.02, g.H * 0.08, U.shade(col.suit, 0.2), 0.3, 3);
      if (state === "skill") {
        ctx.globalCompositeOperation = "lighter";
        U.fillEllipse(ctx, 0, g.hipY, g.H * 0.45, g.H * 0.3,
          U.radialGradient(ctx, 0, 0, g.H * 0.45, [[0, U.rgba(col.accent, 0.6)], [1, U.rgba(col.accent, 0)]]));
        ctx.globalCompositeOperation = "source-over";
      }
      /* 飘出的灰尘 */
      if (state === "run") {
        for (var d = 0; d < 3; d++) {
          U.fillBlob(ctx, -g.H * (0.25 + d * 0.14), g.hipY + g.H * (0.1 + d * 0.06), g.H * (0.05 - d * 0.008),
            U.rgba("#cfd6e6", 0.35 - d * 0.08), 0.35, d * 2 + 1);
        }
      }
    }
  };

  /* ---------- 构建 ---------- */
  function proportional(charCfg, extra) {
    return U.lerp ? extra : extra;
  }

  global.Sprites = {
    RUN_FRAMES: RUN_FRAMES,
    thanos: buildRunner({
      height: C.thanos.height,
      hip: 0.5, shoulder: 0.82, neck: 0.855, headR: 0.118, torsoW: 0.2, hipW: 0.13,
armLen: 0.26, foreLen: 0.24,
      hitbox: { w: 0.9, head: 2.05, foot: 0 },
      style: thanosStyle
    }),
    aomenjin: buildRunner({
      height: C.aomenjin.height,
      hip: 0.5, shoulder: 0.82, neck: 0.85, headR: 0.115, torsoW: 0.155, hipW: 0.1,
      armLen: 0.24, foreLen: 0.24, thighLen: 0.24, shinLen: 0.24, legW: 0.075, armW: 0.055, footW: 0.1,
      hitbox: { w: 0.72, head: 1.62, foot: 0 },
      style: aomenStyle
    }),
    jianguo: buildRunner({
      height: 1.8,
      hip: 0.48, shoulder: 0.8, neck: 0.83, headR: 0.115, torsoW: 0.2, hipW: 0.13,
      armLen: 0.27, foreLen: 0.25, thighLen: 0.23, shinLen: 0.23, legW: 0.095, armW: 0.07, footW: 0.11,
      hitbox: { w: 0.95 },
      style: jianguoStyle
    }),
    furry: buildRunner({
      height: 1.72,
      hip: 0.5, shoulder: 0.8, neck: 0.82, headR: 0.125, torsoW: 0.18, hipW: 0.12,
      armLen: 0.26, foreLen: 0.24, thighLen: 0.24, shinLen: 0.24, legW: 0.09, armW: 0.07, footW: 0.11,
      hitbox: { w: 0.9 },
      style: furryStyle
    })
  };
})(window);
