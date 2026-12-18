"""Build the single-file Windows executable with PyInstaller."""

from __future__ import annotations

import os
from pathlib import Path
import struct
import sys


ROOT = Path(__file__).resolve().parents[1]
BUILD_ROOT = ROOT / "build"
DIST_ROOT = ROOT / "dist"
ICON_PATH = BUILD_ROOT / "ThanosRun.ico"
EXE_PATH = DIST_ROOT / "ThanosRun.exe"


def make_icon(path: Path) -> None:
    """Paint the Thanos Run emblem and wrap its 256px PNG in a Windows ICO."""
    from PySide6.QtCore import QBuffer, QByteArray, QIODevice, QPointF, Qt
    from PySide6.QtGui import QBrush, QColor, QImage, QLinearGradient, QPainter, QPainterPath, QPen, QPolygonF

    size = 256
    image = QImage(size, size, QImage.Format.Format_ARGB32)
    image.fill(QColor(0, 0, 0, 0))
    painter = QPainter(image)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)

    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#0d0b20"))
    painter.drawRoundedRect(0, 0, size, size, 60, 60)
    background = QLinearGradient(12, 12, 244, 244)
    background.setColorAt(0.0, QColor("#17133b"))
    background.setColorAt(0.58, QColor("#3c2378"))
    background.setColorAt(1.0, QColor("#8f3c86"))
    painter.setBrush(QBrush(background))
    painter.drawRoundedRect(8, 8, size - 16, size - 16, 52, 52)

    painter.setBrush(QColor(126, 240, 255, 46))
    painter.drawEllipse(QPointF(204, 48), 28, 28)
    for color, alpha, y, inset in (("#39e6ff", 180, 176, 16), ("#ff4fa3", 215, 204, 28)):
        pen = QPen(QColor(color), 9, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap)
        pen.setColor(QColor(color))
        painter.setOpacity(alpha / 255)
        painter.setPen(pen)
        painter.drawLine(QPointF(inset, y), QPointF(inset + 48, y))
        painter.drawLine(QPointF(size - inset - 48, y), QPointF(size - inset, y))
    painter.setOpacity(1.0)

    armor = QLinearGradient(20, 160, 236, 248)
    armor.setColorAt(0.0, QColor("#6d49b8"))
    armor.setColorAt(1.0, QColor("#34215f"))
    painter.setPen(QPen(QColor("#e3b54a"), 7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
    painter.setBrush(QBrush(armor))
    painter.drawPolygon(QPolygonF([
        QPointF(16, 248), QPointF(28, 200), QPointF(56, 176),
        QPointF(108, 164), QPointF(120, 196), QPointF(92, 248),
    ]))
    painter.drawPolygon(QPolygonF([
        QPointF(240, 248), QPointF(228, 200), QPointF(200, 176),
        QPointF(148, 164), QPointF(136, 196), QPointF(164, 248),
    ]))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#2d2055"))
    painter.drawRoundedRect(100, 194, 56, 44, 12, 12)

    skin = QLinearGradient(128, 56, 128, 208)
    skin.setColorAt(0.0, QColor("#d7c8ff"))
    skin.setColorAt(0.58, QColor("#9f86e6"))
    skin.setColorAt(1.0, QColor("#6d47c2"))
    painter.setPen(QPen(QColor("#2b1b55"), 8, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
    painter.setBrush(QBrush(skin))
    painter.drawPolygon(QPolygonF([
        QPointF(80, 68), QPointF(108, 56), QPointF(148, 56), QPointF(176, 68),
        QPointF(192, 112), QPointF(188, 144), QPointF(172, 176),
        QPointF(152, 208), QPointF(104, 208), QPointF(84, 176),
        QPointF(68, 144), QPointF(64, 112),
    ]))

    painter.setPen(QPen(QColor("#2b1b55"), 11, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawLine(QPointF(84, 108), QPointF(116, 116))
    painter.drawLine(QPointF(172, 108), QPointF(140, 116))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#ffffff"))
    painter.drawEllipse(QPointF(108, 126), 13, 17)
    painter.drawEllipse(QPointF(148, 126), 13, 17)
    painter.setBrush(QColor("#25143f"))
    painter.drawEllipse(QPointF(111, 128), 6.5, 7)
    painter.drawEllipse(QPointF(151, 128), 6.5, 7)

    mouth = QPainterPath()
    mouth.moveTo(104, 160)
    mouth.quadTo(128, 172, 152, 160)
    painter.setBrush(Qt.BrushStyle.NoBrush)
    painter.setPen(QPen(QColor("#4b2d78"), 7, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawPath(mouth)
    chin_pen = QPen(QColor(87, 54, 138, 184), 4.5, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap)
    painter.setPen(chin_pen)
    painter.drawLine(QPointF(114, 164), QPointF(114, 200))
    painter.drawLine(QPointF(128, 166), QPointF(128, 204))
    painter.drawLine(QPointF(142, 164), QPointF(142, 200))

    gold = QLinearGradient(60, 216, 196, 252)
    gold.setColorAt(0.0, QColor("#fff4b8"))
    gold.setColorAt(0.52, QColor("#ffd45e"))
    gold.setColorAt(1.0, QColor("#f08a2d"))
    painter.setBrush(QBrush(gold))
    painter.setPen(QPen(QColor("#fff1b1"), 5))
    painter.drawRoundedRect(60, 216, 136, 36, 17, 17)
    painter.setPen(Qt.PenStyle.NoPen)
    gems = ("#ff4d4d", "#39e6ff", "#7cff4d", "#ffd400", "#ff7ad9", "#b48cff", "#ff8a3d")
    for i, color in enumerate(gems):
        painter.setBrush(QColor(color))
        painter.drawEllipse(QPointF(76 + i * 16.8, 234), 6.2, 6.2)
    painter.end()

    encoded = QByteArray()
    buffer = QBuffer(encoded)
    buffer.open(QIODevice.OpenModeFlag.WriteOnly)
    image.save(buffer, "PNG")
    buffer.close()
    png = bytes(encoded)
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png), 22)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(header + entry + png)


def main() -> int:
    try:
        import PyInstaller.__main__ as pyinstaller
    except ImportError:
        print(
            "PyInstaller is required. Install it with: python -m pip install -r desktop/build-requirements.txt",
            file=sys.stderr,
        )
        return 1

    make_icon(ICON_PATH)
    separator = os.pathsep
    arguments = [
        str(ROOT / "desktop" / "desktop_app.py"),
        "--name=ThanosRun",
        "--onefile",
        "--windowed",
        "--noconfirm",
        "--clean",
        f"--icon={ICON_PATH}",
        f"--distpath={DIST_ROOT}",
        f"--workpath={BUILD_ROOT / 'work'}",
        f"--specpath={BUILD_ROOT}",
        f"--paths={ROOT / 'desktop'}",
        "--hidden-import=PySide6.QtWebEngineCore",
        "--hidden-import=PySide6.QtWebEngineWidgets",
        f"--add-data={ROOT / 'docs' / 'game.html'}{separator}docs",
        f"--add-data={ROOT / 'docs' / 'play'}{separator}docs/play",
    ]
    pyinstaller.run(arguments)
    if not EXE_PATH.is_file():
        print(f"Build finished without producing {EXE_PATH}", file=sys.stderr)
        return 1
    print(EXE_PATH.relative_to(ROOT))
    print(f"{EXE_PATH.stat().st_size / (1024 * 1024):.1f} MiB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
