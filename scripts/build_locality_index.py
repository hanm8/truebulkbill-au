"""Build a SQLite locality database and web postcode indexes from open G-NAF.

Usage from repository root (Python 3.10+)
python3 -B scripts/build_locality_index.py --archive /path/to/GNAF.zip --database /path/to/new.sqlite

Only locality references, points and grouped counts are retained. For the
November 2026 release see docs/LOCALITY_DATA.md for attribution and scope.
"""
import argparse
import csv
import io
import json
import pathlib
import sqlite3
import zipfile
from collections import Counter, defaultdict

from sync_and_build import ROOT, smart_title

STATES = ("ACT", "NSW", "NT", "OT", "QLD", "SA", "TAS", "VIC", "WA")
LINK = "https://data.gov.au/data/dataset/geocoded-national-address-file-g-naf"
EULA = LINK + "/resource/09f74802-08b1-4214-a6ea-3591b2753d30"
CREDIT = ("Incorporates or developed using G-NAF © Geoscape Australia licensed by "
          "the Commonwealth of Australia under the Open Geo-coded National Address "
          "File (G-NAF) End User Licence Agreement.")


def counts_from_rows(file):
    """Use principal, non-retired addresses with at least one contributor."""
    counts = defaultdict(Counter)
    header = file.readline().decode("utf-8-sig").strip().split("|")
    keys = ("LOCALITY_PID", "POSTCODE", "DATE_RETIRED", "CONFIDENCE", "ALIAS_PRINCIPAL")
    loc, pc, end, conf, alias = [header.index(key) for key in keys]
    for line in file:
        row = line.rstrip(b"\r\n").split(b"|")
        if row[end] or row[conf] == b"-1" or row[alias] == b"A" or not row[loc]:
            continue
        if len(row[pc]) == 4 and row[pc].isdigit():
            counts[row[loc].decode("ascii")][row[pc].decode("ascii")] += 1
    return counts


def read_release(archive, folder):
    members = {pathlib.Path(m).name: m for m in archive.namelist()} if archive else {}
    def source(name):
        return archive.open(members[name]) if archive else (folder / name).open("rb")

    def active_rows(name):
        with source(name) as raw, io.TextIOWrapper(raw, encoding="utf-8-sig") as file:
            for row in csv.DictReader(file, delimiter="|"):
                if not row["DATE_RETIRED"]:
                    yield row

    for state in STATES:
        locs = {r["LOCALITY_PID"]: r for r in active_rows(state+"_LOCALITY_psv.psv")}
        points = {r["LOCALITY_PID"]: r for r in active_rows(state+"_LOCALITY_POINT_psv.psv")}
        if archive:
            with source(state+"_ADDRESS_DETAIL_psv.psv") as stream:
                counts = counts_from_rows(stream)
        else:
            counts = json.loads((folder / (state+".area-counts.json")).read_text())
        for pid, counts_by_pc in sorted(counts.items()):
            locality = locs[pid]
            lat, lng = (round(float(points[pid][k]), 6) for k in ("LATITUDE","LONGITUDE"))
            if not (-90 <= lat <= 0 and 90 <= lng <= 180):
                raise ValueError(f"Invalid locality point for {pid}")
            primary = max(counts_by_pc, key=lambda pc: (counts_by_pc[pc], pc))
            for postcode, count in sorted(counts_by_pc.items()):
                yield (pid, state, smart_title(locality["LOCALITY_NAME"]), postcode,
                       lat, lng, count, int(postcode == primary))


def build(rows, path, release):
    index = defaultdict(list)
    for pid, state, name, pc, lat, lng, count, primary in rows:
        index[pc].append([name, state, lat, lng] + ([] if primary else [False]))
    for places in index.values():
        places.sort(key=lambda area: (area[0], area[1]))
    if [area[0] for area in index.get("3163", [])] != ["Carnegie", "Glen Huntly", "Murrumbeena"]:
        raise ValueError("Review 3163 coverage before rebuilding")
    if path.exists():
        raise FileExistsError("Choose a new database filename")
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    with db:
        db.executescript("""
          CREATE TABLE localities(
            locality_id TEXT NOT NULL, state TEXT NOT NULL, suburb TEXT COLLATE NOCASE NOT NULL,
            postcode TEXT NOT NULL CHECK (length(postcode)=4),
            latitude REAL NOT NULL, longitude REAL NOT NULL, address_count INTEGER NOT NULL,
            primary_for_search INTEGER NOT NULL, PRIMARY KEY(locality_id,postcode)
          );
          CREATE INDEX by_postcode ON localities(postcode, suburb);
          CREATE INDEX by_name ON localities(suburb, state);
          CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
        """)
        db.executemany("INSERT INTO localities VALUES (?,?,?,?,?,?,?,?)", rows)
        db.executemany("INSERT INTO metadata VALUES (?,?)", [
            ("credit", CREDIT), ("source", LINK), ("licence", EULA), ("release", release),
            ("changes", "Grouped active principal addresses by locality and postcode. Joined locality points, formatted names and rounded coordinates."),
            ("usage", "For locality search. No warranty. Do not use for sending mail without secondary address verification."),
        ])
    assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
    db.close()
    payload = json.dumps(index, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    for folder in (ROOT / "data", ROOT / "web/src/data"):
        (folder / "postcodes_index.json").write_text(payload, encoding="utf-8")
    print(f"{len(rows)} postcode-locality pairs across {len(index)} postcodes, {len(payload)} characters")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--archive", type=pathlib.Path, help="All-state GDA2020 PSV ZIP")
    group.add_argument("--extract", type=pathlib.Path, help="CRC-checked extracts with per-state grouped counts")
    parser.add_argument("--release", default="November 2026 GDA2020")
    parser.add_argument("--database", required=True, type=pathlib.Path)
    args = parser.parse_args()
    if args.archive:
        with zipfile.ZipFile(args.archive) as src:
            rows = list(read_release(src, None))
    else:
        rows = list(read_release(None, args.extract))
    build(rows, args.database, args.release)
