"""Build a portable skill from the same guide published on the site."""
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
with ZipFile(sys.argv[1], "x", compression=ZIP_DEFLATED) as archive:
    archive.write(root.parents[1] / "public/AGENTS.md", "truebulkbill-clinic-search/SKILL.md")
    archive.write(root / "scripts/search.py", "truebulkbill-clinic-search/scripts/search.py")
