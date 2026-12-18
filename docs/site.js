(function () {
  "use strict";

  if (location.protocol === "file:") {
    document.querySelectorAll("#play-link, #nav-play, [data-play-link]").forEach(function (link) {
      link.href = "game.html";
    });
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
