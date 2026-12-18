/* 灭霸快跑 · 障碍物 / 拾取物 精灵（矢量程序化 + 烘焙） */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME, BS = GAME.CFG.bakeUnit, P = GAME.PALETTE;

  function unit(wWorld) { return wWorld * BS; }

  /* ---------------- 障碍 ---------------- */

  var builders = {
    /* 塑料路障：只能跳 */
    barrier: function () {
      var w = unit(1.6), h = unit(0.85);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        /* 支腿 */
        U.fillRrect(ctx, w * 0.14, h * 0.58, w * 0.09, h * 0.42, 3, "#2f3446");
        U.fillRrect(ctx, w * 0.77, h * 0.58, w * 0.09, h * 0.42, 3, "#2f3446");
        /* 横板 */
        U.fillRrect(ctx, 0, h * 0.1, w, h * 0.5, 6, "#f2622f");
        ctx.strokeStyle = "#b23f16"; ctx.lineWidth = 3; ctx.stroke();
        /* 白斜条 */
        ctx.save();
        U.rrectPath(ctx, 0, h * 0.1, w, h * 0.5, 6); ctx.clip();
        ctx.fillStyle = "#fff4ea";
        for (var i = -2; i < 8; i++) {
          ctx.save();
          ctx.translate(i * w * 0.18, 0); ctx.rotate(-0.42);
          ctx.fillRect(0, -h, w * 0.075, h * 3);
          ctx.restore();
        }
        ctx.restore();
        /* 顶部提手 */
        U.fillRrect(ctx, w * 0.4, 0, w * 0.2, h * 0.14, 4, "#f2622f");
        /* 反光点 */
        U.fillEllipse(ctx, w * 0.18, h * 0.2, w * 0.05, h * 0.05, U.rgba("#ffe9a8", 0.9));
      }};
    },
    /* 雪糕筒 */
    cone: function () {
      var w = unit(0.95), h = unit(0.7);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        U.fillEllipse(ctx, w * 0.5, h * 0.94, w * 0.44, h * 0.09, "#20263a");
        U.fillPoly(ctx, [[w * 0.5, h * 0.02], [w * 0.72, h * 0.9], [w * 0.28, h * 0.9]],
          U.vGradient(ctx, 0, 0, h, [[0, "#ff8a4c"], [1, "#e04e12"]]));
        ctx.save();
        U.poly(ctx, [[w * 0.5, h * 0.02], [w * 0.72, h * 0.9], [w * 0.28, h * 0.9]]); ctx.clip();
        ctx.fillStyle = "#fff6ef";
        ctx.fillRect(0, h * 0.36, w, h * 0.12);
        ctx.fillRect(0, h * 0.62, w, h * 0.1);
        ctx.restore();
        U.fillEllipse(ctx, w * 0.5, h * 0.05, w * 0.09, h * 0.04, "#ffb37a");
      }};
    },
    /* 石墩：整条道堵死 */
    box: function () {
      var w = unit(1.7), h = unit(2.1);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        var side = w * 0.16;
        U.fillPoly(ctx, [[side, 0], [w, h * 0.14], [w, h * 0.86], [side, h]], "#5c6178");
        U.fillPoly(ctx, [[0, h * 0.12], [side, 0], [side, h], [0, h * 0.94]], "#454a5e");
        U.fillRrect(ctx, 0, h * 0.12, side, h * 0.82, 2, "#3b4054");
        U.fillPoly(ctx, [[0, h * 0.12], [side, 0], [w, h * 0.14], [w - side, h * 0.26]], "#767c95");
        /* 涂鸦 "灭" */
        ctx.save();
        ctx.translate(w * 0.6, h * 0.52);
        ctx.fillStyle = U.rgba("#ff4fa3", 0.9);
        ctx.font = "bold " + Math.round(h * 0.4) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("禁", 0, 0);
        ctx.restore();
        /* 黄黑警示底 */
        ctx.save();
        U.fillRrect(ctx, side, h * 0.86, w - side, h * 0.14, 2, "#f2d24b");
        ctx.clip();
        ctx.fillStyle = "#22262f";
        for (var i = 0; i < 8; i++) {
          ctx.save(); ctx.translate(side + i * w * 0.14, h * 0.86); ctx.rotate(-0.5);
          ctx.fillRect(0, -h * 0.1, w * 0.05, h * 0.4); ctx.restore();
        }
        ctx.restore();
      }};
    },
    /* 摊贩推车 */
    cart: function () {
      var w = unit(1.9), h = unit(2.05);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        /* 顶棚 */
        U.fillPoly(ctx, [[w * 0.06, h * 0.24], [w * 0.94, h * 0.24], [w * 0.86, h * 0.04], [w * 0.14, h * 0.04]], "#c8452f");
        ctx.save(); ctx.clip();
        for (var s = 0; s < 8; s++) { ctx.fillStyle = s % 2 ? "#fff2e6" : "#c8452f"; ctx.fillRect(w * 0.06 + s * w * 0.11, 0, w * 0.11, h * 0.26); }
        ctx.restore();
        U.limb(ctx, w * 0.22, h * 0.26, w * 0.22, h * 0.5, 4, "#8e93a8");
        U.limb(ctx, w * 0.78, h * 0.26, w * 0.78, h * 0.5, 4, "#8e93a8");
        /* 车身 */
        U.fillRrect(ctx, w * 0.12, h * 0.5, w * 0.76, h * 0.32, 6, "#3d7f8c");
        ctx.strokeStyle = "#26545c"; ctx.lineWidth = 3; ctx.stroke();
        U.fillRrect(ctx, w * 0.18, h * 0.56, w * 0.3, h * 0.2, 4, U.rgba("#ffe9a8", 0.85));
        ctx.fillStyle = "#2b3a45";
        ctx.font = "bold " + Math.round(h * 0.13) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("烤冷面", w * 0.33, h * 0.66);
        /* 蒸笼 */
        U.fillEllipse(ctx, w * 0.72, h * 0.47, w * 0.1, h * 0.05, "#e6d2b4");
        U.fillEllipse(ctx, w * 0.72, h * 0.42, w * 0.08, h * 0.04, "#f5e7d0");
        /* 轮子 */
        U.fillEllipse(ctx, w * 0.26, h * 0.87, w * 0.09, h * 0.09, "#22262f");
        U.fillEllipse(ctx, w * 0.74, h * 0.87, w * 0.09, h * 0.09, "#22262f");
        U.fillEllipse(ctx, w * 0.26, h * 0.87, w * 0.035, h * 0.035, "#8e93a8");
        U.fillEllipse(ctx, w * 0.74, h * 0.87, w * 0.035, h * 0.035, "#8e93a8");
      }};
    },
    /* 垃圾桶 */
    bin: function () {
      var w = unit(1.3), h = unit(2.0);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        U.fillPoly(ctx, [[w * 0.1, h * 0.18], [w * 0.9, h * 0.18], [w * 0.82, h], [w * 0.18, h]],
          U.vGradient(ctx, 0, 0, h, [[0, "#4f7a4a"], [1, "#2f4d2e"]]));
        U.fillRrect(ctx, w * 0.04, h * 0.08, w * 0.92, h * 0.12, 5, "#3c5f38");
        U.fillRrect(ctx, w * 0.3, 0, w * 0.4, h * 0.1, 4, "#5b8a54");
        ctx.strokeStyle = U.rgba("#dfe9dc", 0.4); ctx.lineWidth = 3;
        for (var i = 1; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(w * (0.2 + i * 0.16), h * 0.24); ctx.lineTo(w * (0.22 + i * 0.16), h * 0.94); ctx.stroke();
        }
        /* 分类标 */
        U.fillEllipse(ctx, w * 0.5, h * 0.5, w * 0.16, h * 0.1, "#dfe9dc");
        ctx.fillStyle = "#2f4d2e";
        ctx.font = "bold " + Math.round(h * 0.1) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("垃圾", w * 0.5, h * 0.5);
        /* 溢出的袋子 */
        U.fillBlob(ctx, w * 0.72, h * 0.1, w * 0.16, "#8c93a6", 0.28, 3);
        U.fillBlob(ctx, w * 0.28, h * 0.06, w * 0.13, "#a7adbf", 0.3, 7);
      }};
    },
    /* 限高杆：只能滑铲 */
    bar: function () {
      var w = unit(3.4), h = unit(2.2);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        var barTop = h * 0.341, barH = h * 0.205;
        /* 立柱 */
        U.fillRrect(ctx, w * 0.03, barTop - h * 0.02, w * 0.05, h * 0.52, 3, "#4a4f63");
        U.fillRrect(ctx, w * 0.92, barTop - h * 0.02, w * 0.05, h * 0.52, 3, "#4a4f63");
        /* 横杆 */
        U.fillRrect(ctx, 0, barTop, w, barH, 5, "#f2d24b");
        ctx.save();
        U.rrectPath(ctx, 0, barTop, w, barH, 5); ctx.clip();
        ctx.fillStyle = "#22262f";
        for (var i = 0; i < 10; i++) { ctx.save(); ctx.translate(i * w * 0.11, barTop); ctx.rotate(-0.55); ctx.fillRect(0, -barH, w * 0.05, barH * 4); ctx.restore(); }
        ctx.restore();
        ctx.strokeStyle = "#8a7a20"; ctx.lineWidth = 2.5; ctx.stroke();
        /* 挂牌 */
        U.fillRrect(ctx, w * 0.38, barTop + barH, w * 0.24, h * 0.16, 3, "#c8452f");
        ctx.fillStyle = "#fff";
        ctx.font = "bold " + Math.round(h * 0.09) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("低", w * 0.5, barTop + barH + h * 0.08);
      }};
    },
    /* 横幅 */
    banner: function () {
      var w = unit(1.6), h = unit(2.1);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        var top = h * 0.262, bh = h * 0.262;
        U.limb(ctx, w * 0.05, top - h * 0.06, w * 0.05, h, 5, "#5a5f72");
        U.limb(ctx, w * 0.95, top - h * 0.06, w * 0.95, h, 5, "#5a5f72");
        /* 布面（波浪） */
        ctx.beginPath();
        ctx.moveTo(w * 0.03, top);
        for (var i = 0; i <= 20; i++) {
          var t = i / 20;
          ctx.lineTo(w * (0.03 + t * 0.94), top + Math.sin(t * Math.PI * 3) * h * 0.02);
        }
        for (var j = 20; j >= 0; j--) {
          var t2 = j / 20;
          ctx.lineTo(w * (0.03 + t2 * 0.94), top + bh + Math.sin(t2 * Math.PI * 3 + 0.7) * h * 0.03);
        }
        ctx.closePath();
        ctx.fillStyle = U.vGradient(ctx, 0, top, top + bh, [[0, "#3a6fd8"], [1, "#24479c"]]);
        ctx.fill();
        ctx.fillStyle = "#fff8e6";
        ctx.font = "bold " + Math.round(bh * 0.5) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("创建文明城市", w * 0.5, top + bh * 0.55);
        /* 绳子 */
        ctx.strokeStyle = "#d8cbb0"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w * 0.05, top - h * 0.05); ctx.lineTo(w * 0.12, top + h * 0.02); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.95, top - h * 0.05); ctx.lineTo(w * 0.88, top + h * 0.02); ctx.stroke();
      }};
    },
    /* 无人机：低空悬停，需滑铲 */
    drone: function () {
      var w = unit(1.4), h = unit(2.2);
      return { w: w, h: h, anchorX: w / 2, anchorY: h, draw: function (ctx) {
        var bodyY = h * 0.386;
        /* 起落架吊下来的高度感 */
        ctx.strokeStyle = U.rgba("#9aa2b8", 0.5); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w * 0.3, bodyY + h * 0.06); ctx.lineTo(w * 0.3, h * 0.66); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.7, bodyY + h * 0.06); ctx.lineTo(w * 0.7, h * 0.66); ctx.stroke();
        /* 机身 */
        U.fillRrect(ctx, w * 0.26, bodyY - h * 0.05, w * 0.48, h * 0.12, 6, "#2b3040");
        U.fillEllipse(ctx, w * 0.5, bodyY + h * 0.06, w * 0.11, h * 0.05, "#4a5169");
        U.fillEllipse(ctx, w * 0.5, bodyY + h * 0.07, w * 0.05, h * 0.025, "#0f1420");
        /* 四旋翼 */
        var props = [[w * 0.12, bodyY - h * 0.06], [w * 0.88, bodyY - h * 0.06], [w * 0.2, bodyY + h * 0.02], [w * 0.8, bodyY + h * 0.02]];
        for (var i = 0; i < props.length; i++) {
          U.limb(ctx, w * 0.5, bodyY, props[i][0], props[i][1], 4, "#3a4157");
          U.fillEllipse(ctx, props[i][0], props[i][1], w * 0.2, h * 0.012, U.rgba("#cfd6e6", 0.55));
        }
        /* 警示灯 */
        U.fillEllipse(ctx, w * 0.5, bodyY - h * 0.07, w * 0.05, h * 0.02, "#ff4b4b");
        ctx.globalCompositeOperation = "lighter";
        U.fillEllipse(ctx, w * 0.5, bodyY + h * 0.1, w * 0.22, h * 0.12, U.rgba("#ff4b4b", 0.28));
        ctx.globalCompositeOperation = "source-over";
      }};
    }
  };

  /* ---------------- 拾取物 ---------------- */
  var SPIN_FRAMES = 10;
  var pickupSprites = {};

  function gemFrame(idx) {
    var size = unit(0.5);
    var w = size * 1.25, h = size * 1.6;
    var t = idx / SPIN_FRAMES;
    var sq = Math.abs(Math.cos(t * Math.PI));   /* 旋转的横向压缩 */
    var c = "#ffd400";
    return { w: w, h: h, anchorX: w / 2, anchorY: h * 0.5, draw: function (ctx) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.35 + sq * 0.65, 1);
      ctx.globalCompositeOperation = "lighter";
      U.fillEllipse(ctx, 0, 0, w * 0.6, h * 0.58, U.radialGradient(ctx, 0, 0, w * 0.6, [[0, U.rgba(c, 0.58)], [1, U.rgba(c, 0)]]));
      ctx.globalCompositeOperation = "source-over";
      var s = size * 0.48;
      var pts = [];
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5;
        var r = i % 2 ? s * 0.46 : s;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      U.fillPoly(ctx, pts, U.vGradient(ctx, 0, -s, s, [[0, "#fff9c8"], [0.48, c], [1, "#ff8a3d"]]));
      ctx.strokeStyle = U.rgba("#ffffff", 0.86); ctx.lineWidth = 2.2; ctx.lineJoin = "round"; ctx.stroke();
      U.fillPoly(ctx, [[0, -s * 0.62], [s * 0.16, -s * 0.16], [0, s * 0.16], [-s * 0.16, -s * 0.16]], U.rgba("#ffffff", 0.48));
      U.fillEllipse(ctx, -s * 0.2, -s * 0.32, s * 0.11, s * 0.18, U.rgba("#ffffff", 0.9), -0.45);
      ctx.restore();
    }};
  }

  function powerFrame(idx) {
    var w = unit(0.42), h = unit(0.72);
    return { w: w, h: h, anchorX: w / 2, anchorY: h * 0.5, draw: function (ctx) {
      var bob = Math.sin(idx / SPIN_FRAMES * Math.PI * 2) * h * 0.03;
      ctx.save(); ctx.translate(0, bob);
      ctx.globalCompositeOperation = "lighter";
      U.fillEllipse(ctx, w / 2, h / 2, w * 0.85, h * 0.75, U.radialGradient(ctx, w / 2, h / 2, w * 0.85, [[0, U.rgba("#4be3c8", 0.4)], [1, "rgba(0,0,0,0)"]]));
      ctx.globalCompositeOperation = "source-over";
      U.fillRrect(ctx, w * 0.12, h * 0.1, w * 0.76, h * 0.82, 5, "#1d2740");
      ctx.strokeStyle = "#4be3c8"; ctx.lineWidth = 3; ctx.stroke();
      U.fillRrect(ctx, w * 0.32, h * 0.02, w * 0.36, h * 0.1, 3, "#4be3c8");
      ctx.fillStyle = "#4be3c8";
      ctx.beginPath();
      ctx.moveTo(w * 0.56, h * 0.26); ctx.lineTo(w * 0.36, h * 0.52); ctx.lineTo(w * 0.48, h * 0.52);
      ctx.lineTo(w * 0.42, h * 0.78); ctx.lineTo(w * 0.66, h * 0.46); ctx.lineTo(w * 0.52, h * 0.46);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }};
  }

  function bubbleFrame(idx) {
    var w = unit(0.6), h = unit(0.6);
    var t = idx / SPIN_FRAMES;
    return { w: w * 1.4, h: h * 1.4, anchorX: w * 0.7, anchorY: h * 0.7, draw: function (ctx) {
      var cx = w * 0.7, cy = h * 0.7, r = w * 0.45 * (1 + Math.sin(t * Math.PI * 2) * 0.06);
      ctx.globalCompositeOperation = "lighter";
      U.fillEllipse(ctx, cx, cy, r * 1.5, r * 1.5, U.radialGradient(ctx, cx, cy, r * 1.5, [[0.4, U.rgba("#7ce7ff", 0.18)], [1, "rgba(0,0,0,0)"]]));
      ctx.globalCompositeOperation = "source-over";
      U.ellipse(ctx, cx, cy, r, r);
      ctx.fillStyle = U.rgba("#bfeaff", 0.22); ctx.fill();
      ctx.strokeStyle = U.rgba("#eaf7ff", 0.9); ctx.lineWidth = 2.5; ctx.stroke();
      U.fillEllipse(ctx, cx - r * 0.35, cy - r * 0.4, r * 0.22, r * 0.14, U.rgba("#ffffff", 0.9), -0.6);
      U.fillEllipse(ctx, cx + r * 0.3, cy + r * 0.32, r * 0.12, r * 0.07, U.rgba("#ffffff", 0.5), 0.4);
      ctx.fillStyle = "#0f3a4a";
      ctx.font = "bold " + Math.round(r * 0.8) + "px 'Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("盾", cx, cy + r * 0.06);
    }};
  }

  function buildSet(kind, fn) {
    var sprite = U.bakeSprite(function (pose) {
      return fn(parseInt(pose, 10) || 0);
    }, 14);
    pickupSprites[kind] = sprite;
    return sprite;
  }

  /* 障碍贴图：静态，一种一张 */
  var obstacleSprites = {};
  for (var key in builders) {
    if (builders.hasOwnProperty(key)) {
      (function (k) {
        obstacleSprites[k] = { sprite: U.bakeSprite(function () { return builders[k](); }, 10) };
      })(key);
    }
  }

  global.Assets = {
    obstacle: function (kind) { return obstacleSprites[kind] ? obstacleSprites[kind].sprite : null; },
    pickup: function (kind) {
      if (!pickupSprites[kind]) {
        if (kind === "gem") pickupSprites[kind] = buildSet(kind, gemFrame);
        else if (kind === "power") pickupSprites[kind] = buildSet(kind, powerFrame);
        else pickupSprites[kind] = buildSet(kind, bubbleFrame);
      }
      return pickupSprites[kind];
    },
    spinFrames: SPIN_FRAMES
  };
})(window);
