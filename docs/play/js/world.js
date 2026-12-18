/* 灭霸快跑 · 世界渲染：天空 / 天际线视差 / 路面 / 两侧布景 / 雾 */
(function (global) {
  "use strict";

  var U = global.U, GAME = global.GAME, CFG = GAME.CFG, P = GAME.PALETTE;
  var proj = global.Proj;

  var W = {
    init: function () {
      this.skyGrad = null;
      this.skyKey = "";
      this.skyline = this.bakeSkyline();
      this.sideProps = [];   /* 两侧布景（路灯/树/楼） */
      this.nextPropZ = 0;
      this.motes = [];
      for (var i = 0; i < 26; i++) {
        this.motes.push({ x: U.rand(1), y: U.rand(1), z: U.rand(1), s: U.rand(0.6, 2.2) });
      }
    },

    /* ---------- 天际线（烘焙一次，横向平铺做视差） ---------- */
    bakeSkyline: function () {
      var w = 2048, h = 420;
      var c = U.makeCanvas(w, h);
      var ctx = c.getContext("2d");
      var far = "#2a2f57", mid = "#1f2444", lit = ["#ffd98a", "#7ce7ff", "#ff4fa3", "#b48cff"];

      function layer(baseY, minH, maxH, minW, maxW, color, winChance, winColor) {
        var x = -40;
        while (x < w) {
          var bw = U.rand(minW, maxW);
          var bh = U.rand(minH, maxH);
          var by = baseY - bh;
          ctx.fillStyle = color;
          ctx.fillRect(x, by, bw, bh);
          /* 楼顶装饰 */
          if (U.chance(0.4)) {
            ctx.fillRect(x + bw * 0.35, by - U.rand(6, 26), bw * 0.1, 26);
          }
          if (U.chance(0.3)) {
            ctx.beginPath();
            ctx.moveTo(x, by); ctx.lineTo(x + bw / 2, by - U.rand(10, 30)); ctx.lineTo(x + bw, by);
            ctx.closePath(); ctx.fill();
          }
          /* 窗户 */
          var cols = Math.max(1, Math.floor(bw / 16));
          var rows = Math.max(1, Math.floor(bh / 20));
          for (var r = 0; r < rows; r++) {
            for (var cc = 0; cc < cols; cc++) {
              if (U.chance(winChance)) {
                ctx.fillStyle = U.chance(0.75) ? winColor : U.pick(lit);
                ctx.globalAlpha = U.rand(0.25, 0.85);
                ctx.fillRect(x + 6 + cc * 16, by + 8 + r * 20, 7, 10);
              }
            }
          }
          ctx.globalAlpha = 1;
          /* 霓虹招牌 */
          if (U.chance(0.16) && bh > maxH * 0.5) {
            ctx.fillStyle = U.pick(lit);
            ctx.globalAlpha = 0.8;
            var sw = Math.min(bw * 0.8, U.rand(20, 60));
            ctx.fillRect(x + (bw - sw) / 2, by + bh * U.rand(0.2, 0.6), sw, U.rand(4, 12));
            ctx.globalAlpha = 1;
          }
          x += bw + U.rand(2, 12);
        }
      }

      /* 远处淡，近处深 */
      layer(h * 0.92, 60, 210, 26, 70, U.rgba(far, 0.55), 0.1, "#ffe4a8");
      layer(h * 1.0, 80, 260, 34, 92, U.rgba(mid, 0.85), 0.14, "#ffe4a8");

      /* 一个大月亮 */
      var g = ctx.createRadialGradient(w * 0.72, h * 0.2, 0, w * 0.72, h * 0.2, 130);
      g.addColorStop(0, "rgba(255,240,200,0.95)");
      g.addColorStop(0.25, "rgba(255,225,170,0.5)");
      g.addColorStop(1, "rgba(255,220,160,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(w * 0.72, h * 0.2, 130, 0, Math.PI * 2); ctx.fill();

      return { canvas: c, w: w, h: h };
    },

    /* ---------- 天空 ---------- */
    drawSky: function (ctx, w, h, scroll) {
      var hy = proj.horizon;
      var key = Math.round(h) + ":" + Math.round(hy);
      if (this.skyKey !== key) {
        this.skyKey = key;
        this.skyGrad = U.vGradient(ctx, 0, 0, hy, [
          [0, P.sky1], [0.45, P.sky2], [0.82, P.sky3], [1, P.sky4]
        ]);
      }
      ctx.fillStyle = this.skyGrad;
      ctx.fillRect(0, 0, w, hy + 2);

      /* 星点 */
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (var i = 0; i < 40; i++) {
        var sx = (i * 137.5 + scroll * 0.02) % w;
        var sy = (i * 61.3) % (hy * 0.5);
        var r = (i % 3) * 0.4 + 0.5;
        ctx.globalAlpha = 0.15 + (i % 5) * 0.12;
        ctx.fillRect(w - sx, sy, r, r);
      }
      ctx.globalAlpha = 1;

      /* 天际线视差 */
      var sk = this.skyline;
      var dw = sk.w, dh = sk.h;
      var targetH = hy * 0.72;
      var scale = targetH / dh;
      var drawW = dw * scale;
      var off = (-scroll * 0.06) % drawW;
      if (off > 0) off -= drawW;
      ctx.save();
      ctx.globalAlpha = 0.9;
      for (var t = 0; t < Math.ceil(w / drawW) + 2; t++) {
        ctx.drawImage(sk.canvas, off + t * drawW, hy - targetH, drawW, targetH);
      }
      ctx.restore();

      /* 地平线光带 */
      var glow = ctx.createLinearGradient(0, hy - targetH * 0.25, 0, hy + 4);
      glow.addColorStop(0, "rgba(255,150,90,0)");
      glow.addColorStop(0.7, "rgba(255,170,110,0.35)");
      glow.addColorStop(1, "rgba(255,200,150,0.6)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, hy - targetH * 0.25, w, targetH * 0.25 + 6);
    },

    /* ---------- 路面 ---------- */
    drawRoad: function (ctx, w, h, dist) {
      var hy = proj.horizon;

      /* 地面底色 */
      ctx.fillStyle = U.vGradient(ctx, 0, hy, h, [[0, P.ground], [1, "#171b28"]]);
      ctx.fillRect(0, hy, w, h - hy);

      /* 路肩外的土带 */
      var shoulder = CFG.roadHalf + 2.2;
      var qOut = proj.roadQuad(CFG.zNear, CFG.zFar);
      /* 用两块梯形做路肩 */
      for (var side = -1; side <= 1; side += 2) {
        var a = proj.project(side * CFG.roadHalf, 0, CFG.zNear);
        var b = proj.project(side * shoulder, 0, CFG.zNear);
        var c = proj.project(side * shoulder, 0, CFG.zFar);
        var d = proj.project(side * CFG.roadHalf, 0, CFG.zFar);
        U.fillPoly(ctx, [[a.sx, a.sy], [b.sx, b.sy], [c.sx, c.sy], [d.sx, d.sy]], P.side);
      }

      /* 主路面 */
      var quad = proj.roadQuad(CFG.zNear, CFG.zFar);
      U.fillPoly(ctx, quad, U.vGradient(ctx, 0, hy, h, [[0, U.shade(P.road, 0.22)], [0.25, P.road], [1, U.shade(P.road, -0.12)]]));

      /* 横向条纹：靠 dist 滚动，制造速度感 */
      var stripeSpacing = 6;
      var phase = dist % stripeSpacing;
      ctx.save();
      U.poly(ctx, quad); ctx.clip();
      for (var z = CFG.zNear; z < CFG.zFar; z += 1.4) {
        var zz = z + (stripeSpacing - phase);
        if (Math.floor(zz / stripeSpacing) % 2 !== 0) continue;
        if (zz > CFG.zFar) break;
        var y0 = proj.groundY(zz);
        var y1 = proj.groundY(zz + 1.2);
        if (y1 > h + 40 || y0 < hy) continue;
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        var l = proj.project(-CFG.roadHalf, 0, zz), r = proj.project(CFG.roadHalf, 0, zz);
        var l2 = proj.project(-CFG.roadHalf, 0, zz + 1.2), r2 = proj.project(CFG.roadHalf, 0, zz + 1.2);
        U.fillPoly(ctx, [[l.sx, l.sy], [r.sx, r.sy], [r2.sx, r2.sy], [l2.sx, l2.sy]], "rgba(255,255,255,0.035)");
      }
      ctx.restore();

      /* 车道虚线：画成透视梯形。stroke + 固定 lineWidth 会在近处放大成粗杆 */
      var dashLen = 1.05, gap = 4.2, period = dashLen + gap, halfW = 0.032;
      ctx.fillStyle = U.rgba(P.line, 0.34);
      if (!global.__hideDashes) {
      for (var lane = 0; lane < 2; lane++) {
        var xw = (lane === 0 ? -0.5 : 0.5) * CFG.laneX;
        var startZ = CFG.playerZ + 3.5;   /* 近处不画：透视会把短线拉成竖杆 */
        var k0 = Math.ceil((dist + startZ) / period);
        for (var k = k0; k * period < dist + CFG.zFar; k++) {
          var r0 = Math.max(k * period, dist + startZ) - dist;
          var r1 = Math.min(k * period + dashLen, dist + CFG.zFar) - dist;
          if (r1 <= r0 + 0.04) continue;
          var qa = proj.project(xw - halfW, 0, r0), qb = proj.project(xw + halfW, 0, r0);
          var qc = proj.project(xw + halfW, 0, r1), qd = proj.project(xw - halfW, 0, r1);
          U.fillPoly(ctx, [[qa.sx, qa.sy], [qb.sx, qb.sy], [qc.sx, qc.sy], [qd.sx, qd.sy]]);
        }
      }
      }

      /* 路缘实线 + 霓虹 */
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        var p1 = proj.project(s2 * CFG.roadHalf, 0, CFG.zNear);
        var p2 = proj.project(s2 * CFG.roadHalf, 0, CFG.zFar);
        var grad = ctx.createLinearGradient(p1.sx, p1.sy, p2.sx, p2.sy);
        grad.addColorStop(0, s2 < 0 ? U.rgba(P.neonA, 0.85) : U.rgba(P.neonB, 0.85));
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, proj.scaleOf(CFG.zNear) * 0.05);
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
      }
    },

    /* ---------- 两侧布景 ---------- */
    updateProps: function (dist, addFn) {
      while (this.nextPropZ < dist + CFG.spawnZ + 30) {
        this.nextPropZ += U.rand(5, 11);
        var side = U.chance(0.5) ? -1 : 1;
        var kind = U.pick(["lamp", "tree", "building", "sign", "bench"]);
        this.sideProps.push({ z: this.nextPropZ, side: side, kind: kind, seed: U.rand(10), h: U.rand(0.85, 1.25) });
        /* 对面偶尔再来一个 */
        if (U.chance(0.5)) {
          this.sideProps.push({ z: this.nextPropZ + U.rand(1, 4), side: -side, kind: U.pick(["lamp", "tree", "sign"]), seed: U.rand(10), h: U.rand(0.8, 1.2) });
        }
      }
      /* 清理已越过的 */
      var keep = [];
      for (var i = 0; i < this.sideProps.length; i++) {
        var rel = this.sideProps[i].z - dist;
        if (rel > CFG.zNear - 4) keep.push(this.sideProps[i]);
      }
      this.sideProps = keep;
    },

    drawProps: function (ctx, dist) {
      var props = this.sideProps.slice().sort(function (a, b) { return (b.z - dist) - (a.z - dist); });
      for (var i = 0; i < props.length; i++) {
        var pr = props[i];
        var rel = pr.z - dist;
        if (rel < CFG.zNear - 3 || rel > CFG.zFar) continue;
        var fade = U.clamp((rel - CFG.zNear) / 8, 0, 1);
        this.drawProp(ctx, pr, rel, fade);
      }
    },

    drawProp: function (ctx, pr, rel, fade) {
      var xw = pr.side * (CFG.roadHalf + U.lerp(1.1, 2.0, (pr.seed % 3) / 2));
      var p = proj.project(xw, 0, rel);
      var s = p.scale;
      if (s < 2 || p.sy < proj.horizon) return;
      ctx.save();
      ctx.globalAlpha = fade;
      var seed = pr.seed;
      var H = s * pr.h;

      if (pr.kind === "lamp") {
        var lh = H * 4.2;
        ctx.strokeStyle = "#3c4258"; ctx.lineWidth = Math.max(1.5, s * 0.06);
        ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(p.sx, p.sy - lh);
        ctx.quadraticCurveTo(p.sx, p.sy - lh - s * 0.1, p.sx - pr.side * s * 0.5, p.sy - lh - s * 0.05);
        ctx.stroke();
        var lx = p.sx - pr.side * s * 0.5, ly = p.sy - lh - s * 0.05;
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = U.radialGradient(ctx, lx, ly, s * 0.9, [[0, "rgba(255,220,150,0.55)"], [1, "rgba(255,200,120,0)"]]);
        ctx.beginPath(); ctx.arc(lx, ly, s * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        U.fillEllipse(ctx, lx, ly, s * 0.13, s * 0.09, "#fff0c4");
      } else if (pr.kind === "tree") {
        var th = H * 2.2;
        ctx.strokeStyle = "#4a3b2b"; ctx.lineWidth = Math.max(1.5, s * 0.09);
        ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(p.sx + pr.side * s * 0.05, p.sy - th); ctx.stroke();
        var cx = p.sx + pr.side * s * 0.05, cy = p.sy - th - s * 0.2;
        U.fillBlob(ctx, cx, cy, s * 0.55, "#2f5d3a", 0.16, seed);
        U.fillBlob(ctx, cx - s * 0.22, cy - s * 0.18, s * 0.36, "#3d7349", 0.2, seed + 3);
      } else if (pr.kind === "building") {
        var bw = s * 1.9, bh = H * 7;
        var bx = p.sx - (pr.side < 0 ? bw * 0.15 : bw * 0.85);
        ctx.fillStyle = "#242a44";
        ctx.fillRect(bx, p.sy - bh, bw, bh);
        ctx.fillStyle = "rgba(255,210,130,0.5)";
        var cols = Math.max(1, Math.floor(bw / Math.max(4, s * 0.2)));
        var rows = Math.max(1, Math.floor(bh / Math.max(5, s * 0.26)));
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var hash = Math.sin(seed * 12.9898 + r * 78.233 + c * 37.719) * 43758.545;
            if ((hash - Math.floor(hash)) > 0.55) {
              ctx.fillRect(bx + 2 + c * (bw / cols), p.sy - bh + 3 + r * (bh / rows), Math.max(1, bw / cols * 0.5), Math.max(1, bh / rows * 0.45));
            }
          }
        }
      } else if (pr.kind === "sign") {
        var sh = H * 2.6;
        ctx.strokeStyle = "#4d5470"; ctx.lineWidth = Math.max(1.2, s * 0.05);
        ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(p.sx, p.sy - sh); ctx.stroke();
        var sw = s * 0.9, shh = s * 0.6;
        ctx.save();
        ctx.translate(p.sx, p.sy - sh - shh * 0.4);
        ctx.rotate(Math.sin(seed) * 0.06);
        U.fillRrect(ctx, -sw / 2, -shh / 2, sw, shh, s * 0.06, pr.side < 0 ? U.shade(P.neonA, -0.15) : U.shade(P.neonB, -0.2));
        ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "bold " + Math.max(4, shh * 0.36) + "px 'Microsoft YaHei',sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var texts = ["灭霸止步", "文明跑步", "禁止响指", "罚款200", "肛门紧专用道", "保洁中"];
        ctx.fillText(texts[Math.floor(seed) % texts.length], 0, 0);
        ctx.restore();
      } else {
        /* bench */
        var bwd = s * 0.8;
        ctx.fillStyle = "#4a3b2b";
        ctx.fillRect(p.sx - bwd / 2, p.sy - s * 0.18, bwd, s * 0.08);
        ctx.fillRect(p.sx - bwd / 2, p.sy - s * 0.36, bwd, s * 0.06);
        ctx.strokeStyle = "#333847"; ctx.lineWidth = Math.max(1, s * 0.035);
        ctx.beginPath(); ctx.moveTo(p.sx - bwd * 0.4, p.sy - s * 0.18); ctx.lineTo(p.sx - bwd * 0.4, p.sy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.sx + bwd * 0.4, p.sy - s * 0.18); ctx.lineTo(p.sx + bwd * 0.4, p.sy); ctx.stroke();
      }
      ctx.restore();
    },

    /* ---------- 远处雾 ---------- */
    drawFog: function (ctx, w, h) {
      var hy = proj.horizon;
      var band = h * 0.085;
      var g = ctx.createLinearGradient(0, hy - band * 0.35, 0, hy + band);
      g.addColorStop(0, "rgba(150,116,178,0.62)");
      g.addColorStop(0.55, "rgba(140,108,170,0.28)");
      g.addColorStop(1, "rgba(140,108,170,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, hy - band * 0.35, w, band * 1.35);
    },

    /* ---------- 空气尘埃（速度感） ---------- */
    updateMotes: function (dt, speed) {
      for (var i = 0; i < this.motes.length; i++) {
        var m = this.motes[i];
        m.z -= dt * speed * 0.06;
        if (m.z < 0.2) { m.z = U.rand(4, 14); m.x = U.rand(1); m.y = U.rand(1); }
      }
    },
    drawMotes: function (ctx, w, h) {
      ctx.save();
      for (var i = 0; i < this.motes.length; i++) {
        var m = this.motes[i];
        var sx = w * 0.5 + (m.x - 0.5) * w * 2.2 / m.z;
        var sy = proj.horizon + (m.y - 0.5) * h * 1.2 / m.z;
        if (sx < -20 || sx > w + 20 || sy < 0 || sy > h) continue;
        ctx.globalAlpha = U.clamp(0.5 / m.z, 0.04, 0.5);
        ctx.fillStyle = "#ffe6c0";
        ctx.fillRect(sx, sy, m.s, m.s * 3);
      }
      ctx.restore();
    },

    /* ---------- 撞击/技能全屏闪光 ---------- */
    drawFlash: function (ctx, w, h, flash) {
      if (!flash || flash.a <= 0.001) return;
      ctx.save();
      ctx.globalAlpha = U.clamp(flash.a, 0, 1);
      ctx.fillStyle = flash.color;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    },

    /* ---------- 速度线 ---------- */
    drawSpeedLines: function (ctx, w, h, intensity, t) {
      if (intensity <= 0.02) return;
      ctx.save();
      var cx = w * 0.5, cy = proj.horizon + (h - proj.horizon) * 0.42;
      ctx.globalAlpha = U.clamp(intensity * 0.5, 0, 0.55);
      ctx.strokeStyle = "rgba(255,240,220,0.9)";
      for (var i = 0; i < 14; i++) {
        var a = (i / 14) * Math.PI * 2 + t * 0.6;
        var r0 = Math.min(w, h) * (0.32 + (i % 3) * 0.06);
        var r1 = r0 + Math.min(w, h) * (0.1 + intensity * 0.28);
        ctx.lineWidth = 1 + intensity * 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.75);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.75);
        ctx.stroke();
      }
      ctx.restore();
    },

    /* ---------- 暗角 ---------- */
    drawVignette: function (ctx, w, h, danger) {
      var g = ctx.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.32, w * 0.5, h * 0.52, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(6,4,16,0.55)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      if (danger > 0.35) {
        var k = (danger - 0.35) / 0.65;
        var r = ctx.createRadialGradient(w * 0.5, h * 0.62, Math.min(w, h) * 0.42, w * 0.5, h * 0.62, Math.max(w, h) * 0.72);
        r.addColorStop(0, "rgba(255,40,60,0)");
        r.addColorStop(1, "rgba(255,32,54," + (k * 0.34).toFixed(3) + ")");
        ctx.fillStyle = r;
        ctx.fillRect(0, 0, w, h);
      }
    }
  };

  global.World = W;
})(window);
