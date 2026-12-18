"""Exercise the single-window PySide6 desktop shell with real Qt resizing."""

from __future__ import annotations

import os
from pathlib import Path
import sys
import time


ROOT = Path(__file__).resolve().parents[1]
if "--software" in sys.argv:
    os.environ["THANOS_RUN_SOFTWARE"] = "1"
sys.path.insert(0, str(ROOT / "desktop"))

from desktop_app import APP_ROOT, GPU_MODE, AssetServer, GameWindow, QApplication, Qt  # noqa: E402
from PySide6.QtCore import QPoint, QSize  # noqa: E402
from PySide6.QtTest import QTest  # noqa: E402


def wait_for(check, message, timeout=9000):
    deadline = time.monotonic() + timeout / 1000
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        QTest.qWait(25)
    raise AssertionError(message)


def js(view, source):
    values = []
    view.page().runJavaScript(source, 0, values.append)
    wait_for(lambda: values, f"JavaScript did not respond: {source}")
    return values[0]


def click(view, selector):
    raw = js(
        view,
        f"""JSON.stringify((() => {{
            const button = document.querySelector({selector!r});
            if (!button) return null;
            button.scrollIntoView({{block: 'nearest', inline: 'nearest'}});
            const rect = button.getBoundingClientRect();
            return [rect.x + rect.width / 2, rect.y + rect.height / 2];
        }})())""",
    )
    assert raw and raw != "null", f"Missing click target {selector}"
    x, y = raw.strip("[]").split(",")
    zoom = view.zoomFactor()
    pos = QPoint(round(float(x) * zoom), round(float(y) * zoom))
    QTest.mouseClick(view.focusProxy() or view, Qt.MouseButton.LeftButton, pos=pos)


def wait_for_aspect(view):
    wait_for(
        lambda: js(
            view,
            """(() => {
                const rect = document.querySelector('#stage').getBoundingClientRect();
                const okWidth = Math.abs(rect.width - innerWidth) <= 1.5;
                const okHeight = Math.abs(rect.height - innerHeight) <= 1.5;
                const proj = window.Proj;
                const ratioOk = proj && Math.abs(proj.w / proj.h - innerWidth / innerHeight) <= 0.02;
                return okWidth && okHeight && ratioOk;
            })()""",
        ),
        "Canvas did not adapt to the resized window",
    )
    QTest.qWait(120)


def save(name: str, widget):
    if output := os.environ.get("THANOS_RUN_TEST_ARTIFACTS"):
        folder = Path(output)
        folder.mkdir(parents=True, exist_ok=True)
        assert widget.grab().save(str(folder / f"qt-{GPU_MODE}-{name}.png"))


def test(app: QApplication, window: GameWindow):
    view = window.view
    wait_for(
        lambda: js(view, "Boolean(window.__THANOS_RUN && document.querySelectorAll('.char-card').length === 2)"),
        "Game did not boot in desktop shell",
    )
    assert view.url().path() == "/game"
    assert js(view, "document.querySelector('#screenMenu').classList.contains('is-open')")
    assert js(view, "!document.querySelector('#btnGod')")
    assert js(view, "!document.querySelector('#statusPanel') && !document.querySelector('#desktopPausePanel')")
    assert js(view, "!window.__thanosRunDesktopBridge && !window.open.toString().includes('desktop-panel')")
    visible_top_levels = [widget for widget in app.topLevelWidgets() if widget.isVisible() and widget.isWindow()]
    assert visible_top_levels == [window], [type(widget).__name__ for widget in visible_top_levels]
    save("start", window)

    window.resize(QSize(520, 820))
    wait_for_aspect(view)
    window.resize(QSize(960, 430))
    wait_for_aspect(view)
    bounds = js(
        view,
        """(() => {
            const box = (selector) => document.querySelector(selector).getBoundingClientRect();
            const pause = box('#btnPause');
            const danger = box('.danger-wrap');
            const swap = box('#abilitySwap');
            return pause.right <= innerWidth + 1 && pause.top >= -1 &&
                danger.left >= -1 && danger.bottom <= innerHeight + 1 &&
                swap.right <= innerWidth + 1 && swap.bottom <= innerHeight + 1;
        })()""",
    )
    assert bounds, "HUD escaped the short landscape window"
    window.resize(QSize(1100, 760))
    wait_for_aspect(view)

    click(view, "#btnStart")
    wait_for(lambda: js(view, "window.__THANOS_RUN.game.mode === 'playing'"), "Start button did not begin the run")
    assert not js(view, "document.querySelector('#screenMenu').classList.contains('is-open')")
    assert js(view, "document.querySelector('#score').getBoundingClientRect().width > 0")

    before_char = js(view, "window.__THANOS_RUN.game.player.charId")
    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_Q)
    wait_for(
        lambda: js(view, "window.__THANOS_RUN.game.player.charId") != before_char,
        "Q key did not switch character",
    )

    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_P)
    wait_for(
        lambda: js(view, "window.__THANOS_RUN.game.mode === 'paused' && getComputedStyle(document.querySelector('#screenPause')).display !== 'none'"),
        "P key did not open the original pause screen",
    )
    frozen = js(view, "JSON.stringify([window.__THANOS_RUN.game.dist, window.__THANOS_RUN.game.score, window.__THANOS_RUN.game.chaser.danger])")
    QTest.qWait(260)
    assert js(view, "JSON.stringify([window.__THANOS_RUN.game.dist, window.__THANOS_RUN.game.score, window.__THANOS_RUN.game.chaser.danger])") == frozen
    save("pause", window)
    click(view, "#btnResume")
    wait_for(lambda: js(view, "window.__THANOS_RUN.game.mode === 'playing'"), "Resume did not continue the run")

    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_G)
    wait_for(lambda: js(view, "window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()"), "G key did not enable integrated cheat mode")
    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_G)
    QTest.qWait(180)
    assert js(view, "window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()"), "cheat mode was disabled mid-run"

    click(view, "#btnPause")
    wait_for(lambda: js(view, "window.__THANOS_RUN.game.mode === 'paused'"), "Pause button did not pause")
    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_G)
    QTest.qWait(150)
    assert js(view, "window.__THANOS_RUN.game.cheat === true && window.__THANOS_RUN.game.isInvincible()"), "cheat mode was disabled while paused"
    click(view, "#btnMenu2")
    wait_for(
        lambda: js(view, "window.__THANOS_RUN.game.mode === 'menu' && document.querySelector('#screenMenu').classList.contains('is-open')"),
        "Return to menu failed",
    )
    QTest.keyClick(view.focusProxy() or view, Qt.Key.Key_G)
    wait_for(lambda: js(view, "window.__THANOS_RUN.game.cheat === false && !window.__THANOS_RUN.game.isInvincible()"), "cheat mode did not unlock after returning to menu")

    assert window.close() and window.closing
    print(f"Single-window desktop start, resize, input, pause, menu and invariants passed ({GPU_MODE}).")


if __name__ == "__main__":
    QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts, True)
    app = QApplication([sys.argv[0], *sys.argv[1:]])
    server = AssetServer(APP_ROOT)
    server.start()
    window = GameWindow(server)
    window.show()
    try:
        test(app, window)
    finally:
        window.close()
        app.processEvents()
        server.stop()
