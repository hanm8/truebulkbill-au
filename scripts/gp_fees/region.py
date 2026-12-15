"""ABS Greater Melbourne point membership and source downloads."""

import argparse
import json
import math
import subprocess
from collections import defaultdict
from pathlib import Path

ABS_QUERY = "https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/GCCSA/MapServer/0/query"
GA_URL = "https://d28rz98at9flks.cloudfront.net/149331/149331_01_1.csv"


def coordinate(value):
    try:
        n = float(value)
        return n if math.isfinite(n) else None
    except (ValueError, TypeError):
        return None


class Region:
    """Ray casting with latitude buckets for the full ABS boundary."""

    def __init__(self, path):
        data = json.loads(Path(path).read_text())
        feature = next(f for f in data["features"] if f["properties"].get("gccsa_code_2021") == "2GMEL")
        geom = feature["geometry"]
        polygons = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        self.edges = defaultdict(list)
        for polygon in polygons:
            for ring in polygon:
                for a, b in zip(ring, ring[1:]):
                    x1, y1 = a[:2]
                    x2, y2 = b[:2]
                    for bucket in range(math.floor(min(y1, y2) * 100), math.floor(max(y1, y2) * 100) + 1):
                        self.edges[bucket].append((x1, y1, x2, y2))

    def contains(self, lng, lat):
        x, y = coordinate(lng), coordinate(lat)
        if x is None or y is None:
            return False
        inside = False
        for x1, y1, x2, y2 in self.edges.get(math.floor(y * 100), ()):
            cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)
            if cross == 0 and min(x1, x2) <= x <= max(x1, x2) and min(y1, y2) <= y <= max(y1, y2):
                return True
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                inside = not inside
        return inside


def download(cache_dir):
    cache_dir = Path(cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    boundary = cache_dir / "greater-melbourne.geojson"
    subprocess.run(
        [
            "curl",
            "-fsSLG",
            ABS_QUERY,
            "--data-urlencode",
            "where=gccsa_code_2021='2GMEL'",
            "--data-urlencode",
            "outFields=gccsa_code_2021,gccsa_name_2021",
            "--data-urlencode",
            "outSR=4326",
            "--data-urlencode",
            "f=geojson",
            "-o",
            str(boundary),
        ],
        check=True,
    )
    subprocess.run(["curl", "-fsSL", GA_URL, "-o", str(cache_dir / "ga-149331.csv")], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache-dir", required=True, type=Path)
    download(parser.parse_args().cache_dir)
