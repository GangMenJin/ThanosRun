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
