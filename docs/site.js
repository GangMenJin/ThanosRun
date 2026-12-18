(function () {
  "use strict";

  /* 在线开跑是主入口：空闲时预先缓存游戏页与单文件脚本包，点击后直接进入。 */
  function prefetchGame() {
    if (location.protocol === "file:") return;
    [
      { href: "game", as: "document" },
      { href: "play/styles.css?v=20261218-3", as: "style" },
      { href: "play/js/game.bundle.js?v=20261218-3", as: "script" }
    ].forEach(function (item) {
      if (document.querySelector('link[data-prefetch-href="' + item.href + '"]')) return;
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.as = item.as;
      link.href = item.href;
      link.setAttribute("data-prefetch-href", item.href);
      document.head.appendChild(link);
    });
  }

  if (location.protocol === "file:") {
    document.querySelectorAll("#play-link, #nav-play, [data-play-link]").forEach(function (link) {
      link.href = "game.html";
    });
  } else if ("requestIdleCallback" in window) {
    window.requestIdleCallback(prefetchGame, { timeout: 1200 });
  } else {
    window.setTimeout(prefetchGame, 120);
  }

  function focusTarget(target, behavior) {
    if (!target) return;
    target.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : behavior
    });
    target.focus({ preventScroll: true });
  }

  document.querySelectorAll("[data-scroll-target]").forEach(function (button) {
    button.addEventListener("click", function () {
      var target = document.getElementById(button.dataset.scrollTarget);
      if (!target) return;
      focusTarget(target, "smooth");
      try {
        history.replaceState(null, "", location.pathname + location.search);
      } catch (error) {
        /* file:// in restrictive browsers */
      }
    });
  });

  if (location.hash) {
    var initialTarget = document.getElementById(location.hash.slice(1));
    if (initialTarget) focusTarget(initialTarget, "auto");
  }
})();
