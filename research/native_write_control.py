"""Measure ordinary writes to isolated Linux fixtures as a non-root user."""
import os
import tempfile
from pathlib import Path

if os.geteuid() == 0:
    raise SystemExit("Run as a non-root user")
with tempfile.TemporaryDirectory() as directory:
    for mode, expected in [(0o600, b"after"), (0o400, b"before")]:
        target = Path(directory) / str(mode)
        target.write_bytes(b"before")
        target.chmod(mode)
        try:
            target.write_bytes(b"after")
            denied = False
        except PermissionError:
            denied = True
        data = target.read_bytes()
        print(oct(mode), denied, data)
        if data != expected or denied != (mode == 0o400):
            raise SystemExit(1)
