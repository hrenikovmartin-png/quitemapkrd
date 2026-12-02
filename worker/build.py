"""Bundle the dependency-free Worker and static assets for Sites."""
from base64 import b64encode
import json
from pathlib import Path
from mimetypes import guess_type

project = Path(__file__).resolve().parents[1]
dist = project / "dist"
server = dist / "server"
server.mkdir(exist_ok=True)
assets = {}
for path in sorted(dist.rglob("*")):
    if path.is_file() and server not in path.parents:
        mime = guess_type(path)[0] or "application/octet-stream"
        if path.suffix in {".html", ".js", ".css", ".json", ".txt"}:
            mime += "; charset=utf-8"
        assets["/" + path.relative_to(dist).as_posix()] = [mime, b64encode(path.read_bytes()).decode()]
(server / "index.js").write_text("const assets = " + json.dumps(assets) + ";\n" + (project / "worker/entry.mjs").read_text())
