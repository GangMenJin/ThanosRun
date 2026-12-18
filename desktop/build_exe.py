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
    from PySide6.QtGui import QBrush, QColor, QImage, QLinearGradient, QPainter, QPen, QPolygonF

    size = 256
    image = QImage(size, size, QImage.Format.Format_ARGB32)
    image.fill(QColor(0, 0, 0, 0))
    painter = QPainter(image)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#111028"))
    painter.drawRoundedRect(0, 0, size, size, 60, 60)
    painter.setBrush(QColor("#2a246b"))
    painter.drawRoundedRect(12, 12, size - 24, size - 24, 50, 50)

    gradient = QLinearGradient(28, 28, 228, 228)
    gradient.setColorAt(0.0, QColor("#fff4b8"))
    gradient.setColorAt(0.55, QColor("#ffd45e"))
    gradient.setColorAt(1.0, QColor("#ff7f3f"))
    painter.setBrush(QBrush(gradient))
    painter.setPen(QPen(QColor("#fff6d5"), 6))
    painter.drawPolygon(QPolygonF([
        QPointF(128, 34), QPointF(158, 104), QPointF(222, 142), QPointF(160, 140),
        QPointF(128, 222), QPointF(96, 140), QPointF(34, 142), QPointF(98, 104),
    ]))
    painter.setPen(Qt.PenStyle.NoPen)
    painter.setBrush(QColor("#7c54da"))
    painter.drawPolygon(QPolygonF([
        QPointF(128, 76), QPointF(144, 122), QPointF(128, 158), QPointF(112, 122),
    ]))
    painter.setBrush(QColor("#6fe9ff"))
    painter.drawEllipse(QPointF(128, 120), 10, 10)
    painter.setPen(QPen(QColor("#ff4fa3"), 9, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
    painter.drawLine(QPointF(48, 214), QPointF(98, 202))
    painter.drawLine(QPointF(158, 202), QPointF(208, 214))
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
