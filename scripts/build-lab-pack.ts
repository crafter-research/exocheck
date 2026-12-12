#!/usr/bin/env bun
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLASSROOM_SERVER_PY = `#!/usr/bin/env python3
"""Zero-dependency offline LAN server for ExoCheck classroom workshops."""
import http.server
import socket
import socketserver
import sys
from pathlib import Path

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
WEB_DIR = Path(__file__).resolve().parent / "site"


class OfflineHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".mjs": "application/javascript",
        ".js": "application/javascript",
        ".json": "application/json",
    }


def detect_lan_ip() -> str:
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80))
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except Exception:
        return "127.0.0.1"


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("0.0.0.0", PORT), OfflineHandler) as httpd:
        lan_ip = detect_lan_ip()
        print(f"ExoCheck Classroom LAN Server running on:")
        print(f"  Local: http://127.0.0.1:{PORT}/")
        print(f"  LAN:   http://{lan_ip}:{PORT}/")
        print("Zero external CDN requests. Press Ctrl+C to stop.")
        httpd.serve_forever()
`;

const CLASSROOM_README = `ExoCheck Offline Classroom Pack (Lab 01: The Frozen Oracle)
===========================================================

Run on an instructor laptop with Python 3 (no internet required):

  python3 serve-classroom.py 8080

Then ask students on the same Wi-Fi/LAN to open:

  http://<instructor-lan-ip>:8080/

Notes on LAN vs. HTTPS/localhost offline behavior:
- Over plain HTTP on a classroom LAN (http://<lan-ip>:8080/), no internet is
  needed, and ExoCheck uses its built-in pure-TypeScript SHA-256 evaluator so
  verify works on every student machine. Students should stay connected to the
  instructor LAN while working because browsers restrict Service Workers to
  HTTPS and localhost.
- Over HTTPS (e.g. exocheck.crafter.ing / GitHub Pages) or localhost, the
  integrity-verified Service Worker precaches Pyodide 314.0.8, pytest,
  Hypothesis, and Lab 01 so students can disconnect completely after load.
`;

function main() {
  const repoRoot = resolve(import.meta.dir, "..");
  const webDist = join(repoRoot, "web", "dist");
  if (!existsSync(webDist)) {
    throw new Error("web/dist not found. Run `bun run web:build` first.");
  }

  const outDir = join(repoRoot, "dist");
  mkdirSync(outDir, { recursive: true });
  const zipPath = join(outDir, "exocheck-lab01-pack.zip");
  rmSync(zipPath, { force: true });

  const stage = mkdtempSync(join(tmpdir(), "exocheck-lab-pack-"));
  try {
    const packRoot = join(stage, "exocheck-lab01-pack");
    mkdirSync(packRoot, { recursive: true });
    cpSync(webDist, join(packRoot, "site"), { recursive: true });
    writeFileSync(join(packRoot, "serve-classroom.py"), CLASSROOM_SERVER_PY, {
      encoding: "utf8",
      mode: 0o755,
    });
    writeFileSync(
      join(packRoot, "README-CLASSROOM.txt"),
      CLASSROOM_README,
      "utf8",
    );

    const proc = Bun.spawnSync(
      ["zip", "-r", "-q", zipPath, "exocheck-lab01-pack"],
      {
        cwd: stage,
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    if (proc.exitCode !== 0) {
      throw new Error(`zip failed: ${proc.stderr.toString()}`);
    }

    const mb = (statSync(zipPath).size / (1024 * 1024)).toFixed(2);
    console.log(`Built offline classroom pack: ${zipPath} (${mb} MB)`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

main();
