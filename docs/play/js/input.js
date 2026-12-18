/* 灭霸快跑 · 输入层
 * 触屏：整屏四向滑动（左右换道 / 上跳 / 下滑铲）+ 轻点跳 + 长按切人
 * 键盘：方向键 / WASD / 空格跳 / Q 切人；普通模式充能满后自动开启 5 次/秒技能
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
      KeyG: "god"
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
        /* 轻点：直接跳；技能按固定周期自动释放 */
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
