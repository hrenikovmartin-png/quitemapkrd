"""Bundle the project's web files for the Windows launcher."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
dist = here.parent / "dist"
with ZipFile(here / "quietmap-assets.zip", "w", ZIP_DEFLATED) as archive:
    archive.write(here / "desktop-map.mjs", "desktop-map.mjs")
    archive.write(here / "quietmap.ico", "quietmap.ico")
    for file in sorted(dist.rglob("*")):
        path = file.relative_to(dist)
        if not file.is_file() or path.parts[0] == "server" or file.suffix in {".zip", ".sqlite"}:
            continue
        if path.as_posix() == "app.js":
            script = file.read_text(encoding="utf-8").replace(
                "makeRouteLink(location.href,",
                "makeRouteLink('https://hrenikovmartin-png.github.io/quitemapkrd/dist/',",
            )
            script = "import {showLocalRoads} from './desktop-map.mjs';\n" + script
            script = script.replace(
                "let tileWarning = false;",
                "showLocalRoads(map).catch(console.warn);\nlet tileWarning = false;",
            ).replace(
                "Часть карты не загрузилась. Список мест по-прежнему доступен.",
                "Подложка недоступна. Ниже — встроенная схема крупных дорог.",
            )
            archive.writestr(path.as_posix(), script)
        elif path.as_posix() == "index.html":
            html = file.read_text(encoding="utf-8").replace(
                "</head>", '<link rel="icon" href="quietmap.ico" sizes="any">\n</head>'
            )
            archive.writestr(path.as_posix(), html)
        else:
            archive.write(file, path.as_posix())
