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
APP_VERSION = "20261218-2"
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
from PySide6.QtGui import QBrush, QColor, QIcon, QLinearGradient, QPainter, QPainterPath, QPen, QPixmap, QPolygonF  # noqa: E402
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
    painter.setBrush(QColor("#0d0b20"))
    painter.drawRoundedRect(0, 0, 64, 64, 15, 15)
    background = QLinearGradient(3, 3, 61, 61)
    background.setColorAt(0.0, QColor("#17133b"))
    background.setColorAt(0.58, QColor("#3c2378"))
    background.setColorAt(1.0, QColor("#8f3c86"))
    painter.setBrush(QBrush(background))
    painter.drawRoundedRect(2, 2, 60, 60, 13, 13)

    painter.setBrush(QColor(126, 240, 255, 46))
    painter.drawEllipse(QPointF(51, 12), 7, 7)
    painter.setPen(QPen(QColor("#39e6ff"), 2.4, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.setOpacity(0.7)
    painter.drawLine(QPointF(4, 44), QPointF(16, 44))
    painter.drawLine(QPointF(48, 44), QPointF(60, 44))
    painter.setPen(QPen(QColor("#ff4fa3"), 2.4, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.setOpacity(0.85)
    painter.drawLine(QPointF(7, 51), QPointF(16, 51))
    painter.drawLine(QPointF(48, 51), QPointF(57, 51))
    painter.setOpacity(1.0)

    armor = QLinearGradient(5, 41, 59, 62)
    armor.setColorAt(0.0, QColor("#6d49b8"))
    armor.setColorAt(1.0, QColor("#34215f"))
    painter.setPen(QPen(QColor("#e3b54a"), 1.8, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
    painter.setBrush(QBrush(armor))
    painter.drawPolygon(QPolygonF([
        QPointF(4, 62), QPointF(7, 50), QPointF(14, 44),
        QPointF(27, 41), QPointF(30, 49), QPointF(23, 62),
    ]))
    painter.drawPolygon(QPolygonF([
        QPointF(60, 62), QPointF(57, 50), QPointF(50, 44),
        QPointF(37, 41), QPointF(34, 49), QPointF(41, 62),
    ]))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#2d2055"))
    painter.drawRoundedRect(25, 49, 14, 11, 3, 3)

    skin = QLinearGradient(32, 14, 32, 52)
    skin.setColorAt(0.0, QColor("#d7c8ff"))
    skin.setColorAt(0.58, QColor("#9f86e6"))
    skin.setColorAt(1.0, QColor("#6d47c2"))
    painter.setPen(QPen(QColor("#2b1b55"), 2, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
    painter.setBrush(QBrush(skin))
    painter.drawPolygon(QPolygonF([
        QPointF(20, 17), QPointF(27, 14), QPointF(37, 14), QPointF(44, 17),
        QPointF(48, 28), QPointF(47, 36), QPointF(43, 44),
        QPointF(38, 52), QPointF(26, 52), QPointF(21, 44),
        QPointF(17, 36), QPointF(16, 28),
    ]))
    painter.setPen(QPen(QColor("#2b1b55"), 2.7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawLine(QPointF(21, 27), QPointF(29, 29))
    painter.drawLine(QPointF(43, 27), QPointF(35, 29))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#ffffff"))
    painter.drawEllipse(QPointF(27, 31.5), 3.2, 4.2)
    painter.drawEllipse(QPointF(37, 31.5), 3.2, 4.2)
    painter.setBrush(QColor("#25143f"))
    painter.drawEllipse(QPointF(27.8, 32), 1.6, 1.75)
    painter.drawEllipse(QPointF(37.8, 32), 1.6, 1.75)

    mouth = QPainterPath()
    mouth.moveTo(26, 40)
    mouth.quadTo(32, 43, 38, 40)
    painter.setBrush(Qt.BrushStyle.NoBrush)
    painter.setPen(QPen(QColor("#4b2d78"), 1.8, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawPath(mouth)
    painter.setPen(QPen(QColor(87, 54, 138, 184), 1.2, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawLine(QPointF(28.5, 41), QPointF(28.5, 50))
    painter.drawLine(QPointF(32, 41.5), QPointF(32, 51))
    painter.drawLine(QPointF(35.5, 41), QPointF(35.5, 50))

    gold = QLinearGradient(15, 54, 49, 63)
    gold.setColorAt(0.0, QColor("#fff4b8"))
    gold.setColorAt(0.52, QColor("#ffd45e"))
    gold.setColorAt(1.0, QColor("#f08a2d"))
    painter.setBrush(QBrush(gold))
    painter.setPen(QPen(QColor("#fff1b1"), 1.3))
    painter.drawRoundedRect(15, 54, 34, 9, 4.2, 4.2)
    painter.setPen(Qt.PenStyle.NoPen)
    for i, color in enumerate(("#ff4d4d", "#39e6ff", "#7cff4d", "#ffd400", "#ff7ad9", "#b48cff", "#ff8a3d")):
        painter.setBrush(QColor(color))
        painter.drawEllipse(QPointF(19 + i * 4.2, 58.5), 1.55, 1.55)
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
