/* 灭霸快跑 · 浏览器单文件脚本包（由 tools/build-bundle.js 生成） */
/* 请修改 docs/play/js/ 下的源码后运行 node tools/build-bundle.js */
/* ===== utils.js ===== */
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

/* ===== config.js ===== */
/* 灭霸快跑 · 全局配置 / 角色数据 / 关卡调参 */
(function (global) {
  "use strict";

  var CFG = {
    /* ---- 伪 3D 投影（角色缩小 + 镜头抬高，避免挡住路面） ---- */
    camH: 3.55,         /* 摄像机高度：落地点更靠屏幕下方，前方路面留白更多 */
    focalK: { portrait: 0.95, square: 1.06, wide: 1.10, ultra: 1.42 },
    horizonK: 0.27,     /* 地平线位置（越小路面越多） */
    playerZ: 7.8,       /* 角色深度：越大角色越小 */
    laneX: 1.45,
    roadHalf: 2.5,
    zNear: 2.4,
    zFar: 150,
    bakeUnit: 200,      /* 烘焙精灵：200px = 1 世界单位 */

    /* 绘制缩放（只影响画面，不影响判定） */
    playerVis: 0.78,
    chaserVis: 0.78,

    /* ---- 纵向 / 物理 ---- */
    speed0: 24,
    speedMax: 62,
    speedRamp: 0.0022,
    gravity: 46,
    jumpV: 13.2,        /* 跳跃顶点 1.89，跳不过石墩 */
    jumpTime: 0.57,
    slideTime: 0.55,
    laneTime: 0.11,
    hitSlow: 0.55,

    /* ---- 追兵 / 危险度 ---- */
    dangerHit: 0.2,       /* 单次撞击：逼近条上涨 */
    dangerDecay: 0.032,     /* 每秒自动拉开（跑得顺就会回落） */
    dangerBoost: 0.16,      /* 吃星星 / 技能拉开 */
    chaserFar: 3.25,      /* 危险度 0：几乎掉出画面底边，只露一个头 */
    chaserLoom: 5.05,     /* 危险度 1：完全现身，在玩家脚边抓人 */
    switchCooldown: 5.5,
    switchDangerRelief: 0.3,

    /* ---- 生成 ---- */
    spawnZ: 120,
    coinValue: 25,

    /* ---- 技能 ---- */
    skillPeriod: 0.2,       /* 仅作弊模式：每秒释放 5 次 */
    skillFxGap: 0.9,        /* 作弊高频释放时，演出/音效至少间隔这么久 */
    skillGainDist: 0.55,
    snapRadius: 46,
    fartTime: 1.5,
    fartBoost: 1.45,

    /* ---- 星星充能 ---- */
    maxEnergy: 100,
    starCharge: 5           /* 每颗星星增加 5% 充能；20 颗充满 */
  };

  CFG.laneWorldX = function (lane) { return (lane - 1) * CFG.laneX; };

  var PALETTE = {
    sky1: "#1b2a5e", sky2: "#6c4a8a", sky3: "#e8926a", sky4: "#ffd9a0",
    road: "#3a3f52", roadEdge: "#2a2e3c", line: "#f2d24b",
    ground: "#2b2f3e", side: "#232739",
    gem: "#b48cff", gemCore: "#f0e6ff",
    neonA: "#ff4fa3", neonB: "#39e6ff", hud: "#ffd45e"
  };

  /* ---- 可切换角色 ---- */
  var CHARS = {
    thanos: {
      id: "thanos",
      name: "灭霸",
      title: "紫薯精 · 一个响指",
      chaser: "jianguo",
      height: 2.05,
      skill: { name: "无限响指", hint: "清空前方障碍并变成星星", verb: "啪！" },
      colors: { skin: "#8f7ad6", suit: "#5b3f9d", armor: "#c9a24a", dark: "#3a2a63", accent: "#f4d67a" },
      quip: "均衡才是真理。"
    },
    aomenjin: {
      id: "aomenjin",
      name: "肛门紧",
      title: "括约肌战士 · 越跑越紧",
      chaser: "furry",
      height: 1.62,
      skill: { name: "螺旋屁冲", hint: "毒气遮蔽追兵并猛冲一段", verb: "噗——！" },
      colors: { skin: "#ffcf9e", suit: "#ff5f8d", armor: "#ffe08a", dark: "#b8324f", accent: "#7ce7ff" },
      quip: "别追了，我真的憋不住。"
    }
  };

  /* ---- 追兵 ---- */
  var CHASERS = {
    jianguo: {
      id: "jianguo", name: "灭建国", role: "保安队长",
      colors: { skin: "#e8b48a", suit: "#2f4a7a", armor: "#f2c14a", dark: "#1d2c4a", accent: "#ff4b4b" },
      taunt: ["灭霸！你给我站住！", "赔我的绿化带！", "响指乱打是吧！"]
    },
    furry: {
      id: "furry", name: "扫福瑞", role: "扫地兽装",
      colors: { skin: "#ffb7d5", suit: "#7a5cff", armor: "#ffe6f4", dark: "#3c2a78", accent: "#4be3c8" },
      taunt: ["肛门紧！扫到你了！", "别跑，我扫帚不认人！", "今天的地还没拖！"]
    }
  };

  /* ---- 障碍 & 拾取（bottom=离地，h=本体高，vh=贴图总高，topAbs=判定顶） ---- */
  var OBSTACLES = {
    barrier: { name: "路障", action: "jump", w: 1.5, h: 0.85, bottom: 0 },
    cone:    { name: "雪糕筒", action: "jump", w: 0.95, h: 0.7, bottom: 0 },
    box:     { name: "石墩", action: "lane", w: 1.6, h: 2.1, bottom: 0 },
    cart:    { name: "摊贩推车", action: "lane", w: 1.9, h: 2.05, bottom: 0 },
    bin:     { name: "垃圾桶", action: "lane", w: 1.3, h: 2.0, bottom: 0 },
    bar:     { name: "限高杆", action: "slide", w: 3.4, h: 0.45, bottom: 1.0, vh: 2.2, topAbs: 99, wide: true },
    banner:  { name: "横幅", action: "slide", w: 1.5, h: 0.55, bottom: 1.0, vh: 2.1, topAbs: 99 },
    drone:   { name: "无人机", action: "slide", w: 1.1, h: 0.6, bottom: 1.05, vh: 2.2, topAbs: 99 }
  };

  var PICKUPS = {
    gem: { name: "充能星星", value: "charge" },
    power: { name: "能量电池", value: "full" },
    bubble: { name: "护盾泡泡", value: "shield" }
  };

  global.GAME = { CFG: CFG, PALETTE: PALETTE, CHARS: CHARS, CHASERS: CHASERS, OBSTACLES: OBSTACLES, PICKUPS: PICKUPS };
})(window);

/* ===== project.js ===== */
/* 灭霸快跑 · 伪 3D 投影：世界坐标 (x, y, z) -> 屏幕坐标 */
(function (global) {
  "use strict";

  var U = global.U, CFG = global.GAME.CFG;

  function Projector() {
    this.w = 0; this.h = 0;
    this.focal = 0; this.horizon = 0; this.camH = CFG.camH;
    this.dpr = U.DPR;
  }

  Projector.prototype.resize = function (w, h) {
    this.w = w; this.h = h;
    var aspect = w / h;
    var fk = aspect < 0.72 ? CFG.focalK.portrait
      : aspect < 1.18 ? CFG.focalK.square
        : aspect < 2.05 ? CFG.focalK.wide
          : CFG.focalK.ultra;
    this.focal = fk * h;
    this.horizon = CFG.horizonK * h;
    this.camH = CFG.camH;
  };

  Projector.prototype.scaleOf = function (z) {
    return this.focal / (z < CFG.zNear ? CFG.zNear : z);
  };

  Projector.prototype.project = function (x, y, z) {
    var s = this.scaleOf(z);
    return { sx: this.w * 0.5 + x * s, sy: this.horizon + (this.camH - y) * s, scale: s };
  };

  Projector.prototype.groundY = function (z) {
    return this.horizon + this.camH * this.scaleOf(z);
  };

  Projector.prototype.laneScreenX = function (lane, z) {
    return this.project(CFG.laneWorldX(lane), 0, z).sx;
  };

  Projector.prototype.roadQuad = function (z0, z1) {
    var half = CFG.roadHalf;
    var a = this.project(-half, 0, z0), b = this.project(half, 0, z0);
    var c = this.project(half, 0, z1), d = this.project(-half, 0, z1);
    return [[a.sx, a.sy], [b.sx, b.sy], [c.sx, c.sy], [d.sx, d.sy]];
  };

  /**
   * 画一个烘焙精灵。
   * x, z: 世界位置；worldH: 精灵在世界单位下的高度；
   * opts.elev: 抬离地面高度；opts.vis: 额外视觉缩放（不影响判定）
   */
  /**
   * 把精灵画在世界位置 (x, z)，脚底锚点落在地面上。
   * worldH: 精灵的世界高度；opts.vis: 额外视觉缩放；opts.elev: 抬离地面
   * sprite.live 为真时走实时矢量绘制（同屏只有 2 个角色，矢量更省内存）
   */
  Projector.prototype.drawSprite = function (ctx, sprite, pose, x, z, worldH, opts) {
    opts = opts || {};
    var elev = opts.elev || 0;
    var vis = opts.vis === undefined ? 1 : opts.vis;
    var p = this.project(x, elev, z);
    var pxPerUnit = this.scaleOf(z) * vis;
    var out = { sx: p.sx, sy: p.sy, scale: pxPerUnit, h: pxPerUnit * worldH, groundY: this.groundY(z) };
    if (out.h < 1.5) return out;

    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = U.clamp(opts.alpha, 0, 1);
    /* 切换闪白由全屏 flash 与粒子承担；避免 Canvas filter 在软件渲染下造成卡顿 */
    ctx.translate(p.sx, p.sy);
    if (sprite.live) {
      var k = pxPerUnit / 100;                 /* 角色内部单位 CU = 100 */
      ctx.scale(opts.flip ? -k : k, k);
      sprite.render(ctx, pose);
    } else {
      var sc = pxPerUnit / CFG.bakeUnit;       /* 烘焙图：bakeUnit px = 1 世界单位 */
      ctx.scale(opts.flip ? -sc : sc, sc);
      var s = sprite.get(pose);
      ctx.drawImage(s.canvas, -s.ox, -s.oy);
    }
    ctx.restore();
    return out;
  };

  global.Proj = new Projector();
  global.Proj.Projector = Projector;
})(window);

/* ===== audio.js ===== */
/* 灭霸快跑 · 程序化音效（WebAudio，无外部音频文件） */
(function (global) {
  "use strict";

  var U = global.U;

  function SFX() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.ready = false;
  }

  SFX.prototype.init = function () {
    if (this.ready) return true;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) { this.enabled = false; return false; }
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.ready = true;
      return true;
    } catch (e) { this.enabled = false; return false; }
  };

  SFX.prototype.resume = function () {
    if (!this.ready && this.enabled) this.init();
    if (this.ready && this.ctx.state === "suspended") this.ctx.resume();
  };

  SFX.prototype.setEnabled = function (on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  };

  /* ---- 基础单元 ---- */
  SFX.prototype.tone = function (o) {
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || "square";
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    var vol = o.vol === undefined ? 0.22 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, o.dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    if (o.filter) {
      var f = ctx.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = o.filter;
      g.connect(f); f.connect(this.master);
    } else {
      g.connect(this.master);
    }
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.02);
  };

  SFX.prototype.noise = function (o) {
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.3;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = o.type || "bandpass";
    f.frequency.setValueAtTime(o.freq || 800, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
    f.Q.value = o.q === undefined ? 1.2 : o.q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(o.vol === undefined ? 0.3 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  };

  /* ---- 具体音效 ---- */
  var S = SFX.prototype;

  S.jump = function () {
    this.tone({ type: "triangle", freq: 300, to: 760, dur: 0.17, vol: 0.2 });
    this.noise({ freq: 1400, to: 500, dur: 0.12, vol: 0.1 });
  };
  S.land = function () {
    this.noise({ freq: 260, to: 90, dur: 0.16, vol: 0.24, type: "lowpass" });
  };
  S.slide = function () {
    this.noise({ freq: 900, to: 220, dur: 0.4, vol: 0.2, q: 0.6 });
  };
  S.switchChar = function (up) {
    this.tone({ type: "sawtooth", freq: up ? 420 : 620, to: up ? 900 : 300, dur: 0.16, vol: 0.16, filter: 2600 });
    this.tone({ type: "square", freq: up ? 840 : 1240, to: up ? 1500 : 600, dur: 0.13, vol: 0.07, delay: 0.03 });
  };
  S.coin = function (step) {
    var base = 880 * Math.pow(1.0595, Math.min(12, step || 0));
    this.tone({ type: "triangle", freq: base, dur: 0.08, vol: 0.13 });
    this.tone({ type: "sine", freq: base * 2, dur: 0.06, vol: 0.07, delay: 0.04 });
  };
  S.power = function () {
    this.tone({ type: "square", freq: 220, to: 1200, dur: 0.28, vol: 0.14, filter: 4000 });
  };
  S.shield = function () {
    this.tone({ type: "sine", freq: 1200, to: 640, dur: 0.3, vol: 0.16 });
    this.tone({ type: "sine", freq: 1800, to: 960, dur: 0.26, vol: 0.08, delay: 0.05 });
  };
  S.hit = function () {
    this.noise({ freq: 500, to: 70, dur: 0.34, vol: 0.4, type: "lowpass" });
    this.tone({ type: "sawtooth", freq: 180, to: 60, dur: 0.3, vol: 0.2, filter: 900 });
  };
  S.snap = function () {
    this.noise({ freq: 3000, to: 300, dur: 0.14, vol: 0.42, q: 0.7 });
    this.tone({ type: "square", freq: 1200, to: 180, dur: 0.4, vol: 0.13, delay: 0.05, filter: 2000 });
    for (var i = 0; i < 5; i++) {
      this.tone({ type: "triangle", freq: 660 * Math.pow(1.26, i), dur: 0.2, vol: 0.09, delay: 0.12 + i * 0.07 });
    }
  };
  S.fart = function () {
    /* 经典屁声：低频锯齿 + 抖动 */
    if (!this.enabled || !this.ready) return;
    var ctx = this.ctx, t0 = ctx.currentTime;
    var osc = ctx.createOscillator(), lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, t0);
    osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.55);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(26, t0);
    lfo.frequency.linearRampToValueAtTime(14, t0 + 0.5);
    lfoGain.gain.value = 34;
    lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
    f.type = "lowpass"; f.frequency.setValueAtTime(700, t0);
    f.frequency.exponentialRampToValueAtTime(200, t0 + 0.5);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    osc.connect(f); f.connect(g); g.connect(this.master);
    osc.start(t0); lfo.start(t0);
    osc.stop(t0 + 0.65); lfo.stop(t0 + 0.65);
    this.noise({ freq: 220, to: 90, dur: 0.5, vol: 0.16, type: "lowpass" });
  };
  S.alarm = function () {
    this.tone({ type: "square", freq: 780, to: 520, dur: 0.22, vol: 0.15 });
    this.tone({ type: "square", freq: 700, to: 480, dur: 0.22, vol: 0.15, delay: 0.26 });
  };
  S.gameOver = function () {
    var seq = [523, 415, 349, 262];
    for (var i = 0; i < seq.length; i++) {
      this.tone({ type: "square", freq: seq[i], dur: 0.34, vol: 0.16, delay: i * 0.17, filter: 1800 });
    }
    this.noise({ freq: 400, to: 60, dur: 0.9, vol: 0.2, type: "lowpass", delay: 0.1 });
  };
  S.ui = function () {
    this.tone({ type: "square", freq: 660, dur: 0.06, vol: 0.1 });
  };
  S.start = function () {
    var seq = [392, 523, 659, 880];
    for (var i = 0; i < seq.length; i++) {
      this.tone({ type: "triangle", freq: seq[i], dur: 0.18, vol: 0.16, delay: i * 0.08 });
    }
  };
  S.mileStone = function () {
    var seq = [659, 880, 1046];
    for (var i = 0; i < seq.length; i++) this.tone({ type: "square", freq: seq[i], dur: 0.14, vol: 0.12, delay: i * 0.07 });
  };

  global.sfx = new SFX();
})(window);

/* ===== characters.js ===== */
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

/* ===== obstacles.js ===== */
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

/* ===== world.js ===== */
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

/* ===== entities.js ===== */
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

/* ===== input.js ===== */
/* 灭霸快跑 · 输入层
 * 触屏：整屏四向滑动（左右换道 / 上跳 / 下滑铲）+ 轻点跳 + 长按切人
 * 键盘：方向键 / WASD / 空格跳 / Q 切人 / G 切换作弊模式
 */
(function (global) {
  "use strict";

  var U = global.U;

  function Input(target) {
    this.target = target;
    this.touch = ("ontouchstart" in global) || (navigator.maxTouchPoints > 0);
    this.keys = Object.create(null);
    this.enabled = true;

    /* 手势参数 */
    this.swipeMin = 26;      /* 触发滑动的最小位移（CSS px） */
    this.tapMax = 250;       /* 轻点判定的最长时间 */
    this.holdAfter = 340;    /* 长按判定 */
    this.holdCheck = 300;    /* 长按额外等待（总共 ~640ms） */
    this._bind();
  }

  Input.prototype.emit = function (action) {
    if (!this.enabled) return;
    if (typeof this.target === "function") this.target(action);
    else if (this.target && this.target.onAction) this.target.onAction(action);
  };

  Input.prototype.handleKeyDown = function (e) {
    var KEYMAP = {
      ArrowLeft: "left", KeyA: "left",
      ArrowRight: "right", KeyD: "right",
      ArrowUp: "jump", KeyW: "jump", Space: "jump",
      ArrowDown: "slide", KeyS: "slide",
      KeyQ: "switch", KeyE: "switch", ShiftLeft: "switch", ShiftRight: "switch",
      KeyG: "cheat"
    };
    var a = KEYMAP[e.code];
    if (!a) return false;
    if (e.preventDefault) e.preventDefault();
    if (this.keys[e.code]) return true;
    this.keys[e.code] = true;
    this.emit(a);
    return true;
  };

  Input.prototype.handleKeyUp = function (e) {
    this.keys[e.code] = false;
  };

  Input.prototype._bind = function () {
    var self = this;

    /* ---------------- 键盘 ---------------- */
    global.addEventListener("keydown", function (e) {
      self.handleKeyDown(e);
    }, { passive: false });
    global.addEventListener("keyup", function (e) { self.handleKeyUp(e); });
    global.addEventListener("blur", function () { self.keys = Object.create(null); });

    /* ---------------- 指针手势 ---------------- */
    var surface = document.getElementById("stage");
    if (!surface) return;
    var sx = 0, sy = 0, st = 0, id = null, done = false, holdTimer = null;

    function inUI(ev) {
      var t = ev.target;
      return !!(t && t.closest && t.closest("[data-ui-clickable]"));
    }

    function onStart(ev) {
      if (inUI(ev)) return;
      if (id !== null) return;
      id = ev.pointerId;
      sx = ev.clientX; sy = ev.clientY;
      st = performance.now();
      done = false;
      self.emit("press");
      if (surface.setPointerCapture) { try { surface.setPointerCapture(ev.pointerId); } catch (e) {} }
      holdTimer = global.setTimeout(function () {
        if (done) return;
        done = true;
        self.emit("switch");
        self.vibrate(30);
      }, self.holdAfter + self.holdCheck);
    }

    function onMove(ev) {
      if (id === null || ev.pointerId !== id || done) return;
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.abs(dx) < self.swipeMin && Math.abs(dy) < self.swipeMin) return;
      done = true;
      if (holdTimer) { global.clearTimeout(holdTimer); holdTimer = null; }
      var action;
      if (Math.abs(dx) > Math.abs(dy)) action = dx > 0 ? "right" : "left";
      else action = dy > 0 ? "slide" : "jump";
      self.emit(action);
      self.vibrate(action === "jump" || action === "slide" ? 12 : 8);
    }

    function onEnd(ev) {
      if (id === null || (ev && ev.pointerId !== id)) return;
      if (holdTimer) { global.clearTimeout(holdTimer); holdTimer = null; }
      var dur = performance.now() - st;
      if (!done && dur < self.tapMax) {
        /* 轻点：直接跳；技能靠星星充能，满后自动释放 */
        self.emit("tap");
      }
      id = null;
      done = false;
    }

    if (global.PointerEvent) {
      surface.addEventListener("pointerdown", onStart);
      surface.addEventListener("pointermove", onMove);
      surface.addEventListener("pointerup", onEnd);
      surface.addEventListener("pointercancel", onEnd);
      /* 鼠标右键 = 切人，方便桌面测试 */
      surface.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        self.emit("switch");
      });
    } else {
      surface.addEventListener("touchstart", function (e) {
        var t = e.changedTouches[0];
        onStart({ pointerId: t.identifier, clientX: t.clientX, clientY: t.clientY, target: e.target });
      }, { passive: true });
      surface.addEventListener("touchmove", function (e) {
        var t = e.changedTouches[0];
        onMove({ pointerId: t.identifier, clientX: t.clientX, clientY: t.clientY });
        e.preventDefault();
      }, { passive: false });
      surface.addEventListener("touchend", function (e) {
        var t = e.changedTouches[0];
        onEnd({ pointerId: t.identifier });
      }, { passive: true });
    }

    /* 多指时阻止页面缩放 */
    document.addEventListener("touchmove", function (e) {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });

    this._gpPrev = {};
  };

  Input.prototype.vibrate = function (ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  };

  Input.prototype.reflectDevice = function () {
    document.documentElement.classList.toggle("is-touch", this.touch);
    document.documentElement.classList.toggle("is-desktop", !this.touch);
  };

  global.Input = Input;
})(window);

/* ===== ui.js ===== */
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
        "recordFlag", "deadQuote", "btnSwitchName", "btnSound", "hud", "gestureHelp", "abilitySkill", "abilitySwap",
        "energyFill", "energyText", "chargeWrap", "cheatChip", "skillBadge"];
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
      on("btnSound", function () { self.toggleSound(); });
      on("score", function () { global.Game.clickScore(); });
      on("abilitySkill", function () {
        if (global.Game.mode !== "playing") return;
        global.Game.hintFor(global.Game.cheat ? "作弊模式：无敌，技能每秒释放 5 次"
          : "拾取星星充能（每颗 +5%），充满后自动释放一次技能", 1200);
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
      var cheatOn = !!g.cheat;
      var charge = U.clamp(g.energy || 0, 0, GAME.CFG.maxEnergy || 100);
      var chargePct = Math.round(charge / (GAME.CFG.maxEnergy || 100) * 100);
      set(this.el.energyText, "energyText", cheatOn ? "∞" : chargePct + "%");
      if (this.el.energyFill && this.el.energyFill.style) this.el.energyFill.style.width = (cheatOn ? 100 : chargePct) + "%";
      this.el.chargeWrap.classList.toggle("is-full", cheatOn || chargePct >= 100);
      this.el.chargeWrap.classList.toggle("is-active", cheatOn);
      this.el.cheatChip.hidden = !cheatOn;
      this.el.screenPause.classList.toggle("is-open", mode === "paused");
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

      /* 技能环就是充能条：普通模式显示当前充能，作弊模式恒满 */
      var k = cheatOn ? 1 : charge / (GAME.CFG.maxEnergy || 100);
      var ring = this.el.skillRing;
      if (ring && ring.style && ring.style.strokeDashoffset !== undefined) {
        ring.style.strokeDashoffset = (this.ringLen * (1 - k)).toFixed(1);
      }
      set(this.el.skillName, "sn", (cheatOn ? "作弊 5/s · " : "充能 " + chargePct + "% · ") + ch.skill.name);
      set(this.el.skillBadge, "sb", cheatOn ? "5/s" : "充能");
      set(this.el.skillIco, "si", ch.id === "thanos" ? ICON_FIST : ICON_DASH);
      this.el.abilitySkill.classList.toggle("is-ready", cheatOn || chargePct >= 100);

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

/* ===== game.js ===== */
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
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0;
      this.combo = 0; this.maxCombo = 0; this.comboT = 0;
      this.fartT = 0; this.skillCd = CFG.skillPeriod;
      this.skillCasts = 0; this.autoSkillCasts = 0;
      this.flash = { a: 0, color: "#ffffff" };
      this.shake = { t: 0, mag: 0 };
      this.hint = { text: "", sub: "", t: 0 };
      this.toast = [];
      this.taunt = { text: "", t: 0 };
      this.best = 0; this.newRecord = false;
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
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0;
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
      this.showHint(ch.name + " 开跑！", "整屏滑动躲避 · 星星 +5% 充能 · 满能自动放一次技能");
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
      this.dist = 0; this.score = 0; this.coins = 0; this.energy = 0;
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
      if (!this.cheat && !this.runCheated && Math.floor(this.score) > this.best) {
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
      if (action === "god" || action === "cheat") { this.toggleCheat(); return; }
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
            : "拾取星星充能（每颗 +5%），充满后自动释放一次技能", 1300);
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

    /* 仅作弊模式使用：每 CFG.skillPeriod 秒自动释放一次。
       用 += 保留每帧余量，低帧率 / 浮点累积也不会变成 4.x 次每秒。 */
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
        this.hintFor("拾取星星充能（每颗 +5%），充满后自动释放一次技能", 1300);
        global.sfx.ui();
        return;
      }
      this.skillCasts++;
      this.autoSkillCasts++;
      /* 普通模式每次满能只释放一次，演出保持完整；作弊 5 次/秒时节流演出 */
      var big = !this.cheat || this.time - (this.skillFxAt || -99) >= CFG.skillFxGap;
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
      return !!this.cheat;
    },

    triggerFullCharge: function () {
      this.energy = 0;
      this.useSkill(true);
    },

    addEnergy: function (amount, forceFull) {
      if (this.cheat) return 0;
      var max = CFG.maxEnergy;
      var before = this.energy;
      this.energy = U.clamp(this.energy + (forceFull ? max : (amount || 0)), 0, max);
      var full = this.energy >= max;
      if (full) this.triggerFullCharge();
      global.ui.sync();
      return full ? Math.max(0, max - before) : this.energy - before;
    },

    addDanger: function (d) {
      if (this.isInvincible() && d > 0) return;   /* 无敌 / 作弊：逼近条只降不升 */
      this.chaser.danger = U.clamp(this.chaser.danger + d, 0, 1);
    },

    toggleGod: function () {
      /* 旧接口兼容：无敌已并入作弊模式 */
      return this.toggleCheat();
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
      if (!next && this.cheat && this.runCheated &&
        (this.mode === "playing" || this.mode === "paused")) {
        this.pushToast("本局已开启无敌，结束后才能关闭", 1800);
        this.hintFor("本局无敌模式已锁定", 1200);
        global.ui.sync();
        return true;
      }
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
        this.pushToast("作弊模式 ON：无敌 + 技能 5 次/秒，本局锁定且不记录最高分", 3000);
        this.hintFor("作弊模式 ON · 本局无敌已锁定", 1500);
      } else {
        this.skillCd = CFG.skillPeriod;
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

      /* 作弊模式：无敌，障碍直接碎掉，不涨逼近条、不扣盾 */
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
        this.pushToast(this.cheat ? "能量电池：+120 分" : "能量电池：立即充满并自动释放技能", 1600);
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
      if (this.cheat) this.updateSkillAuto(dt);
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

/* ===== main.js ===== */
/* 灭霸快跑 · 入口：启动循环 / 尺寸自适应 / 输入绑定 */
(function (global) {
  "use strict";

  var U = global.U;
  var canvas, last = 0, fpsT = 0, frames = 0, fps = 60, lowPerf = 0;
  var lastDpr = U.DPR;

  function fatal(msg, where) {
    var box = document.getElementById("bootError");
    if (!box) {
      box = document.createElement("div");
      box.id = "bootError";
      box.setAttribute("style",
        "position:fixed;left:8px;right:8px;bottom:8px;z-index:999;max-height:45vh;overflow:auto;" +
        "background:rgba(40,0,10,.92);color:#ff8fa3;font:12px/1.5 monospace;padding:10px;" +
        "border:1px solid #ff4d6d;border-radius:10px;white-space:pre-wrap;pointer-events:auto");
      document.body.appendChild(box);
    }
    box.textContent += "[" + where + "] " + msg + "\n";
    console.error(msg);
  }

  function boot() {
    canvas = document.getElementById("stage");
    global.Game.boot(canvas);
    global.ui.init();

    try {
      if (localStorage.getItem("nieba-sound") === "0") {
        global.sfx.enabled = false;
        global.ui.el.btnSound.textContent = "×";
        global.ui.el.btnSound.classList.add("is-off");
      }
    } catch (err) {}

    global.input = new global.Input(function (action) {
      try { global.Game.onAction(action); }
      catch (err) { fatal((err && err.stack) || String(err), "action:" + action); }
    });
    global.input.reflectDevice();

    fit();
    /* 首帧先显示角色与菜单；贴图预热放到空闲帧，避免在线入口白等。 */
    scheduleWarmSprites();

    var timer = null;
    function onResize() {
      if (timer) global.clearTimeout(timer);
      timer = global.setTimeout(function () {
        fit();
        global.Game.resize();
        /* 设备像素比变了（拖到外接屏 / 缩放），烘焙精灵要重来 */
        if (Math.abs(global.devicePixelRatio - lastDpr) > 0.01) {
          lastDpr = global.devicePixelRatio;
          U.DPR = Math.min(2, global.devicePixelRatio || 1);
          rebuildSprites();
        }
      }, 110);
    }
    global.addEventListener("resize", onResize);
    global.addEventListener("orientationchange", function () { global.setTimeout(onResize, 220); });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && global.Game.mode === "playing") global.Game.togglePause();
    });

    last = performance.now();
    requestAnimationFrame(loop);
  }

  global.addEventListener("error", function (e) {
    fatal((e && e.message ? e.message : "未知错误") + (e && e.filename ? " @ " + e.filename + ":" + e.lineno : ""), "window");
  });
  global.addEventListener("unhandledrejection", function (e) {
    fatal(String((e && e.reason && e.reason.message) || (e && e.reason) || "Promise 失败"), "promise");
  });

  function fit() {
    var w = Math.max(1, Math.round(window.innerWidth || document.documentElement.clientWidth || 360));
    var h = Math.max(1, Math.round(window.innerHeight || document.documentElement.clientHeight || 640));
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    document.documentElement.style.setProperty("--vh", h + "px");
    document.documentElement.style.setProperty("--vw", w + "px");
  }

  /* 角色是实时矢量绘制（live），不需要预热；只烘焙障碍和拾取物。 */
  function warmTasks() {
    var tasks = [];
    var states = [["run", 10], ["air", 4], ["slide", 2], ["hit", 2], ["skill", 2]];
    ["thanos", "aomenjin", "jianguo", "furry"].forEach(function (id) {
      var set = global.Sprites[id];
      if (set.sprite.live) return;
      states.forEach(function (st) {
        for (var f = 0; f < st[1]; f++) {
          (function (pose) {
            tasks.push(function () { set.sprite.get(pose); });
          })(st[0] + "|" + f);
        }
      });
    });
    for (var k in global.GAME.OBSTACLES) {
      (function (key, sprite) {
        if (sprite) tasks.push(function () { sprite.get(key); });
      })(k, global.Assets.obstacle(k));
    }
    ["gem", "power", "bubble"].forEach(function (p) {
      var s = global.Assets.pickup(p);
      if (!s) return;
      for (var i = 0; i < global.Assets.spinFrames; i++) {
        (function (frame) {
          tasks.push(function () { s.get(frame); });
        })(String(i));
      }
    });
    return tasks;
  }

  function warmSprites() {
    var tasks = warmTasks();
    for (var i = 0; i < tasks.length; i++) tasks[i]();
  }

  function scheduleWarmSprites() {
    var tasks = warmTasks();
    var idle = global.requestIdleCallback;
    function next() {
      if (idle) global.requestIdleCallback(step, { timeout: 500 });
      else global.setTimeout(function () { step(null); }, 16);
    }
    function step(deadline) {
      var until = performance.now() + 5;
      do {
        tasks.shift()();
      } while (tasks.length && performance.now() < until &&
        (!deadline || typeof deadline.timeRemaining !== "function" || deadline.timeRemaining() > 2));
      if (tasks.length) next();
    }
    next();
  }

  function rebuildSprites() {
    /* 精灵内部按屏幕像素烘焙：清掉缓存，下一帧自然重建 */
    ["thanos", "aomenjin", "jianguo", "furry"].forEach(function (id) {
      var sp = global.Sprites[id].sprite;
      if (sp.clear) sp.clear();
    });
    for (var k in global.GAME.OBSTACLES) {
      var s = global.Assets.obstacle(k);
      if (s) s.clear();
    }
    ["gem", "power", "bubble"].forEach(function (p) {
      var s = global.Assets.pickup(p);
      if (s) s.clear();
    });
    warmSprites();
  }

  function loop(now) {
    var dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;

    frames++; fpsT += dt;
    if (fpsT >= 0.6) {
      fps = frames / fpsT; frames = 0; fpsT = 0;
      lowPerf = fps < 32 ? Math.min(3, lowPerf + 1) : Math.max(0, lowPerf - 1);
      global.Game.lowPerf = lowPerf;
    }

    try {
      global.Game.update(dt);
      global.Game.render();
      global.ui.sync();
    } catch (err) {
      fatal((err && err.stack) || String(err), "loop");
      return;                       /* 停掉循环，避免每帧刷屏 */
    }
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
