"""Launch the packaged single-file EXE and run its built-in self-test."""

from pathlib import Path
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
EXE = ROOT / "dist" / "ThanosRun.exe"


def main() -> int:
    if not EXE.is_file():
        print(f"Missing {EXE}. Run: python desktop/build_exe.py", file=sys.stderr)
        return 1
    result = subprocess.run(
        [str(EXE), "--software", "--self-test"],
        cwd=EXE.parent,
        timeout=120,
        check=False,
    )
    if result.returncode != 0:
        print(f"Packaged EXE self-test failed with exit code {result.returncode}.", file=sys.stderr)
        return result.returncode or 1
    size_mib = EXE.stat().st_size / (1024 * 1024)
    print(f"Single-file EXE self-test passed: {EXE.name} ({size_mib:.1f} MiB).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
