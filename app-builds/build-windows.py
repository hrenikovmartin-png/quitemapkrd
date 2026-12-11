"""Bundle the project's web files for the Windows launcher."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
dist = here.parent / "dist"
with ZipFile(here / "quietmap-assets.zip", "w", ZIP_DEFLATED) as archive:
    for file in sorted(dist.rglob("*")):
        path = file.relative_to(dist)
        if not file.is_file() or path.parts[0] == "server" or file.suffix in {".zip", ".sqlite"}:
            continue
        if path.as_posix() == "app.js":
            script = file.read_text(encoding="utf-8").replace(
                "makeRouteLink(location.href,",
                "makeRouteLink('https://hrenikovmartin-png.github.io/quitemapkrd/dist/',",
            )
            archive.writestr(path.as_posix(), script)
        else:
            archive.write(file, path.as_posix())
