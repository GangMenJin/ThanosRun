"""Single-window PySide6 desktop shell for Thanos Run."""

from __future__ import annotations

import os
import subprocess
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


FROZEN = bool(getattr(sys, "frozen", False))
if FROZEN:
    APP_ROOT = Path(getattr(sys, "_MEIPASS", Path(sys.executable).resolve().parent)).resolve()
    SCRIPT_ROOT = Path(sys.executable).resolve().parent
else:
    SCRIPT_ROOT = Path(__file__).resolve().parent
    APP_ROOT = SCRIPT_ROOT.parent

GAME_ROOT = APP_ROOT / "docs" / "play"
GAME_PAGE = "docs/game.html"
APP_TITLE = "灭霸快跑"
APP_VERSION = "20261218"
DEBUG = os.environ.get("THANOS_RUN_DEBUG") == "1" or "--debug" in sys.argv
SELF_TEST = "--self-test" in sys.argv

GPU_FLAGS = "--enable-gpu-rasterization"
SOFTWARE_FLAGS = "--disable-gpu --disable-gpu-compositing"


def configure_webengine() -> str:
    """Choose renderer flags before importing Qt WebEngine modules."""
    extra = os.environ.get("QTWEBENGINE_CHROMIUM_FLAGS", "")
    if (
        "--software" in sys.argv
        or "--disable-gpu" in sys.argv
        or os.environ.get("THANOS_RUN_SOFTWARE") == "1"
        or "--disable-gpu" in extra.split()
    ):
        mode, flags = "software", SOFTWARE_FLAGS
    elif "--enable-gpu" in sys.argv or os.environ.get("THANOS_RUN_FORCE_GPU") == "1":
        mode, flags = "forced", f"{GPU_FLAGS} --ignore-gpu-blocklist"
    else:
        mode, flags = "auto", GPU_FLAGS
    os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = f"{extra} {flags}".strip()
    return mode


GPU_MODE = configure_webengine()

from PySide6.QtCore import QEvent, QPointF, QRect, Qt, QTimer, QUrl  # noqa: E402
from PySide6.QtGui import QBrush, QColor, QIcon, QLinearGradient, QPainter, QPen, QPixmap, QPolygonF  # noqa: E402
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineSettings  # noqa: E402
from PySide6.QtWebEngineWidgets import QWebEngineView  # noqa: E402
from PySide6.QtWidgets import QApplication, QMainWindow, QVBoxLayout, QWidget  # noqa: E402


PUBLIC_ASSETS = {
    "/": GAME_PAGE,
    "/game": GAME_PAGE,
    "/game.html": GAME_PAGE,
    **{
        f"/play/{path.relative_to(GAME_ROOT).as_posix()}": f"docs/play/{path.relative_to(GAME_ROOT).as_posix()}"
        for path in GAME_ROOT.rglob("*")
        if path.is_file()
    },
}


def app_icon() -> QIcon:
    """Load the SVG mark, with a painted fallback when Qt's SVG plugin is unavailable."""
    icon = QIcon(str(GAME_ROOT / "mark.svg"))
    if not icon.isNull():
        return icon
    pixmap = QPixmap(64, 64)
    pixmap.fill(Qt.GlobalColor.transparent)
    painter = QPainter(pixmap)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#111028"))
    painter.drawRoundedRect(0, 0, 64, 64, 15, 15)
    gradient = QLinearGradient(8, 8, 56, 56)
    gradient.setColorAt(0.0, QColor("#fff4b8"))
    gradient.setColorAt(0.55, QColor("#ffd45e"))
    gradient.setColorAt(1.0, QColor("#ff7f3f"))
    painter.setBrush(QBrush(gradient))
    painter.setPen(QPen(QColor("#fff6d5"), 1.5))
    painter.drawPolygon(QPolygonF([
        QPointF(32, 7), QPointF(40, 27), QPointF(57, 37), QPointF(39, 36),
        QPointF(32, 57), QPointF(25, 36), QPointF(7, 37), QPointF(24, 27),
    ]))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#6fe9ff"))
    painter.drawEllipse(QPointF(32, 28), 3, 3)
    painter.end()
    return QIcon(pixmap)


class LocalAssetHandler(SimpleHTTPRequestHandler):
    def log_message(self, format_string: str, *args: object) -> None:
        if DEBUG:
            super().log_message(format_string, *args)

    def send_head(self):
        asset = PUBLIC_ASSETS.get(urlsplit(self.path).path)
        if asset is None:
            self.send_error(404)
            return None
        self.path = "/" + asset
        return super().send_head()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class AssetServer:
    def __init__(self, root: Path) -> None:
        handler = partial(LocalAssetHandler, directory=str(root))
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(
            target=self.httpd.serve_forever,
            kwargs={"poll_interval": 0.1},
            daemon=True,
            name="thanos-run-assets",
        )

    def start(self) -> None:
        self.thread.start()

    def stop(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()


class GameWindow(QMainWindow):
    """A single resizable WebEngine window; resizing supports any aspect ratio."""

    def __init__(self, server: AssetServer) -> None:
        super().__init__()
        self.base_url = f"http://127.0.0.1:{server.port}"
        self.software_fallback = False
        self.verified_frame = False
        self.empty_frames = 0
        self.closing = False
        self._initial_sized = False
        self.page_loaded = False

        self.setWindowTitle(APP_TITLE)
        self.setWindowIcon(app_icon())
        self.setMinimumSize(320, 360)
        self.resize(1100, 760)

        surface = QWidget(self)
        surface.setStyleSheet("background: #07081a;")
        layout = QVBoxLayout(surface)
        layout.setContentsMargins(0, 0, 0, 0)
        self.view = QWebEngineView(surface)
        layout.addWidget(self.view)
        self.setCentralWidget(surface)

        page = self.view.page()
        page.setBackgroundColor(QColor("#07081a"))
        settings = page.settings()
        settings.setAttribute(QWebEngineSettings.WebAttribute.Accelerated2dCanvasEnabled, GPU_MODE != "software")
        settings.setAttribute(QWebEngineSettings.WebAttribute.WebGLEnabled, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.JavascriptCanOpenWindows, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.ShowScrollBars, False)
        page.renderProcessTerminated.connect(self._renderer_terminated)
        page.loadFinished.connect(self._page_loaded)

        self.visual_timer = QTimer(self, singleShot=True, interval=1100)
        self.visual_timer.timeout.connect(self._check_rendered_frame)
        self.view.load(QUrl(f"{self.base_url}/game" + ("?debug=1" if DEBUG else "")))
        QTimer.singleShot(0, self._size_initial_window)

    def _size_initial_window(self) -> None:
        if self._initial_sized or self.screen() is None:
            return
        self._initial_sized = True
        area = self.screen().availableGeometry().adjusted(24, 24, -24, -24)
        width = min(1100, max(320, area.width()))
        height = min(760, max(360, area.height()))
        frame = QRect(0, 0, width, height)
        frame.moveCenter(area.center())
        self.setGeometry(frame)

    def _page_loaded(self, ok: bool) -> None:
        self.page_loaded = ok
        if ok and GPU_MODE != "software" and not self.verified_frame:
            self.visual_timer.start()

    def _check_rendered_frame(self) -> None:
        if not self.view.isVisible() or self.isMinimized():
            self.visual_timer.start()
            return
        image = self.view.grab().toImage()
        if image.isNull():
            return
        colors = {
            image.pixel(x * image.width() // 11, y * image.height() // 9)
            for x in range(1, 11)
            for y in range(1, 9)
        }
        if len(colors) > 8:
            self.verified_frame = True
        elif self.empty_frames == 0:
            self.empty_frames += 1
            self.visual_timer.start()
        else:
            self._fallback("the WebEngine surface rendered two empty startup frames")

    def _renderer_terminated(self, status, exit_code: int) -> None:
        if status != QWebEnginePage.RenderProcessTerminationStatus.NormalTerminationStatus:
            self._fallback(f"WebEngine renderer stopped ({status}, {exit_code})")

    def _fallback(self, reason: str) -> None:
        if GPU_MODE == "software" or self.software_fallback or self.closing:
            return
        if sys.stderr is not None:
            print(f"Switching to software rendering: {reason}.", file=sys.stderr, flush=True)
        self.software_fallback = True
        self.close()

    def changeEvent(self, event) -> None:
        super().changeEvent(event)
        if event.type() == QEvent.Type.WindowStateChange and self.isMinimized():
            self.visual_timer.stop()

    def closeEvent(self, event) -> None:
        self.closing = True
        self.visual_timer.stop()
        super().closeEvent(event)
        app = QApplication.instance()
        if app is not None:
            app.quit()


def relaunch_software() -> None:
    forwarded = [
        arg
        for arg in sys.argv[1:]
        if arg not in ("--software", "--enable-gpu", "--self-test")
    ]
    if FROZEN:
        command = [sys.executable, "--software", *forwarded]
        cwd = SCRIPT_ROOT
    else:
        command = [sys.executable, str(SCRIPT_ROOT / "desktop_app.py"), "--software", *forwarded]
        cwd = SCRIPT_ROOT
    subprocess.Popen(command, cwd=cwd)


def start_self_test(app: QApplication, window: GameWindow) -> None:
    started = time.monotonic()
    attempts = 0

    def poll() -> None:
        if time.monotonic() - started > 20:
            app.exit(2)
            return
        if not window.page_loaded or not window.view.isVisible():
            QTimer.singleShot(150, poll)
            return

        def checked(ok: bool) -> None:
            if ok:
                window.close()
            elif attempts < 20:
                QTimer.singleShot(150, poll)
            else:
                app.exit(3)

        nonlocal attempts
        attempts += 1
        window.view.page().runJavaScript(
            "Boolean(window.__THANOS_RUN && document.querySelector('#stage') && "
            "document.querySelector('#screenMenu') && document.querySelectorAll('.char-card').length === 2)",
            0,
            checked,
        )

    QTimer.singleShot(180, poll)


def main() -> int:
    QApplication.setApplicationName("Thanos Run Desktop")
    QApplication.setApplicationVersion(APP_VERSION)
    QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts, True)
    app = QApplication(sys.argv)
    app.setOrganizationName("GangMenJin")

    server = AssetServer(APP_ROOT)
    server.start()
    try:
        window = GameWindow(server)
        window.show()
        if SELF_TEST:
            start_self_test(app, window)
        result = app.exec()
        if window.software_fallback:
            relaunch_software()
        return result
    finally:
        server.stop()


if __name__ == "__main__":
    raise SystemExit(main())
