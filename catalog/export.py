"""Build the portable SQLite catalog and its static web snapshot."""
import json
from pathlib import Path
import sqlite3

PROJECT = Path(__file__).resolve().parents[1]
CATALOG = PROJECT / "catalog"
PUBLIC = PROJECT / "dist"
COLUMNS = ("id", "name", "address", "locality", "category", "lat", "lng", "description", "source_url")

with sqlite3.connect(":memory:") as database:
    database.executescript((CATALOG / "schema.sql").read_text())
    database.execute("PRAGMA foreign_keys = ON")
    places = json.loads((CATALOG / "places.json").read_text())
    places = [place for place in places if place["locality"] == "Краснодар"]
    placeholders = ", ".join("?" for _ in range(len(COLUMNS) + 1))
    database.executemany(
        f"INSERT INTO places ({', '.join(COLUMNS)},sort_order) VALUES ({placeholders})",
        [tuple(place[column] for column in COLUMNS) + (index,) for index, place in enumerate(places)],
    )
    database.commit()
    with sqlite3.connect(PUBLIC / "QuietMap-catalog.sqlite") as export:
        database.backup(export)
    database.row_factory = sqlite3.Row
    result = database.execute(
        """SELECT places.*, ROUND(AVG(observations.score), 1) AS score,
                  COUNT(observations.id) AS observation_count
           FROM places LEFT JOIN observations ON observations.place_id = places.id
                AND observations.verified = 1
           GROUP BY places.id ORDER BY places.sort_order, places.id"""
    )
    (PUBLIC / "catalog.json").write_text(json.dumps([dict(row) for row in result], ensure_ascii=False) + "\n")
