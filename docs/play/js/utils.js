/* 灭霸快跑 · 通用工具：画布 / 随机 / 绘制辅助 / 离屏贴图烘焙 */
(function (global) {
  "use strict";

  var DPR = Math.min(2, (global.devicePixelRatio || 1));

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function rand(a, b) {
    if (b === undefined) { b = a; a = 0; }
    return a + Math.random() * (b - a);
  }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function chance(p) { return Math.random() < p; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function approach(v, target, rate) {
    if (v < target) return Math.min(target, v + rate);
    return Math.max(target, v - rate);
  }
  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function rrectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
  function fillRrect(ctx, x, y, w, h, r, fill) {
    if (fill) ctx.fillStyle = fill;
    rrectPath(ctx, x, y, w, h, r);
    ctx.fill();
  }
  function strokeRrect(ctx, x, y, w, h, r, stroke, lw) {
    rrectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 2;
    ctx.stroke();
  }

  function poly(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
  }
  function fillPoly(ctx, pts, fill) {
    if (fill) ctx.fillStyle = fill;
    poly(ctx, pts);
    ctx.fill();
  }

  /* 不规则圆形，用来做星星光晕 / 屁云 / 灌木 */
  function blobPath(ctx, x, y, r, wobble, seed) {
    wobble = wobble === undefined ? 0.12 : wobble;
    seed = seed || 0;
    ctx.beginPath();
    var steps = 24;
    for (var i = 0; i <= steps; i++) {
      var a = (i / steps) * Math.PI * 2;
      var rr = r * (1 + Math.sin(a * 3 + seed) * wobble + Math.cos(a * 5 - seed * 1.7) * wobble * 0.5);
      var px = x + Math.cos(a) * rr;
      var py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function fillBlob(ctx, x, y, r, fill, wobble, seed) {
    blobPath(ctx, x, y, r, wobble, seed);
    if (fill) ctx.fillStyle = fill;
    ctx.fill();
  }
  function ellipse(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  }
  function fillEllipse(ctx, x, y, rx, ry, fill, rot) {
    ellipse(ctx, x, y, rx, ry, rot);
    if (fill) ctx.fillStyle = fill;
    ctx.fill();
  }

  function vGradient(ctx, x, y0, y1, stops) {
    var g = ctx.createLinearGradient(x, y0, x, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function radialGradient(ctx, x, y, r, stops) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }

  function parseHex(hex) {
    var h = String(hex).trim();
    if (h.charAt(0) === "#") h = h.slice(1);
    if (h.length === 3) h = h.replace(/./g, function (c) { return c + c; });
    var n = parseInt(h, 16);
    if (isNaN(n)) return [128, 128, 128];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, alpha) {
    var c = parseHex(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + alpha + ")";
  }
  function mix(hexA, hexB, t) {
    var a = parseHex(hexA), b = parseHex(hexB);
    return "rgb(" + Math.round(lerp(a[0], b[0], t)) + "," + Math.round(lerp(a[1], b[1], t)) + "," + Math.round(lerp(a[2], b[2], t)) + ")";
  }
  function shade(hex, amount) {
    return amount >= 0 ? mix(hex, "#ffffff", amount) : mix(hex, "#000000", -amount);
  }

  function rot(ctx, x, y, a, fn) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    fn();
    ctx.restore();
  }

  /* 粗线条四肢（带圆头），跑步小人必备 */
  function limb(ctx, x0, y0, x1, y1, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  function jointLimb(ctx, x0, y0, mid, x1, y1, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(mid[0], mid[1]);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  /**
   * 烘焙精灵：把一个 pose 画到离屏 canvas 并缓存。
   * pose 是字符串（例如 "run:0.31|air:0"），同 pose 只画一次。
   * 返回 draw(ctx, pose, cx, footY, scale, flip)
   */
  function bakeSprite(drawFn, pad) {
    pad = pad || 12;
    var cache = Object.create(null);
    var order = [];
    function build(pose) {
      var info = drawFn(pose);
      var c = makeCanvas(info.w + pad * 2, info.h + pad * 2);
      var cx = c.getContext("2d");
      cx.translate(pad, pad);
      info.draw(cx);
      return {
        canvas: c,
        ox: info.anchorX + pad,   /* 锚点（脚底中心）在离屏图里的位置 */
        oy: info.anchorY + pad
      };
    }
    return {
      get: function (pose) { return cache[pose] || (cache[pose] = (order.push(pose), build(pose))); },
      draw: function (ctx, pose, x, y, scale, flip) {
        var s = this.get(pose);
        scale = scale === undefined ? 1 : scale;
        ctx.save();
        ctx.translate(x, y);
        if (flip) ctx.scale(-scale, scale); else ctx.scale(scale, scale);
        ctx.drawImage(s.canvas, -s.ox, -s.oy);
        ctx.restore();
      },
      size: function (pose) { var s = this.get(pose); return { w: s.canvas.width, h: s.canvas.height }; },
      clear: function () { cache = Object.create(null); order.length = 0; }
    };
  }

  function fmtInt(n) { return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  global.U = {
    DPR: DPR,
    makeCanvas: makeCanvas, rand: rand, randInt: randInt, pick: pick, chance: chance,
    clamp: clamp, lerp: lerp, approach: approach, smoothstep: smoothstep,
    rrectPath: rrectPath, fillRrect: fillRrect, strokeRrect: strokeRrect,
    poly: poly, fillPoly: fillPoly, blobPath: blobPath, fillBlob: fillBlob,
    ellipse: ellipse, fillEllipse: fillEllipse,
    vGradient: vGradient, radialGradient: radialGradient,
    parseHex: parseHex, rgba: rgba, mix: mix, shade: shade,
    rot: rot, limb: limb, jointLimb: jointLimb,
    bakeSprite: bakeSprite, fmtInt: fmtInt
  };
})(window);
