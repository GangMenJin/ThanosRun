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
