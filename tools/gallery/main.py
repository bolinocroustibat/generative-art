"""Build docs/gallery: every algorithm, sorted by name, as 6-column contact sheets.

Thumbnails come from output/_smoke, written by `bun scripts/smoke.ts <name> ...`.
Render every algorithm first, then run from the repository root:

    uv run --project tools tools/gallery/main.py
"""

import os
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
THUMBS = ROOT / "output" / "_smoke"
OUT = ROOT / "docs" / "gallery"
CELL_W, CELL_H, COLS, PER_SHEET = 420, 269, 6, 36


def algorithm_names() -> list[str]:
    """Every runnable sketch: a folder's index.ts, or a variant file in that folder."""
    names = []
    for file in (ROOT / "algorithms").glob("*/*.ts"):
        if "new p5(sketch)" not in file.read_text():
            continue
        folder = file.parent.name
        if file.stem == "index":
            names.append(folder)
        elif file.stem == f"{folder}_motion":
            # A moving version's id is its still's id followed by _motion
            names.append(file.stem)
        else:
            names.append(f"{folder}/{file.stem}")
    return sorted(names, key=str.lower)


def cell(name: str) -> Image.Image:
    """The thumbnail cropped to the cell's aspect ratio, then resized."""
    img = Image.open(THUMBS / (name.replace("/", "__") + ".png")).convert("RGB")
    width, height = img.size
    if width / height > CELL_W / CELL_H:
        new_width = int(height * CELL_W / CELL_H)
        left = (width - new_width) // 2
        img = img.crop((left, 0, left + new_width, height))
    else:
        new_height = int(width * CELL_H / CELL_W)
        top = (height - new_height) // 2
        img = img.crop((0, top, width, top + new_height))
    return img.resize((CELL_W, CELL_H), Image.Resampling.LANCZOS)


def main() -> None:
    names = algorithm_names()
    missing = [n for n in names if not (THUMBS / (n.replace("/", "__") + ".png")).exists()]
    if missing:
        sys.exit(f"No thumbnail for {len(missing)} algorithms: {' '.join(missing)}")
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("sheet-*.jpg"):
        os.remove(old)
    lines = [
        "# Gallery",
        "",
        (
            f"Thumbnails of all {len(names)} algorithms, sorted by name. Each sheet is a 6-column"
            " grid, read left to right, top to bottom; the list under it gives the name of each"
            " thumbnail. Set `CURRENT_ALGORITHM` in `settings.ts` to a name, or open the dev"
            " server's `/dev.html?algorithm=<name>`, to run that algorithm with its own palette."
        ),
        "",
    ]
    for start in range(0, len(names), PER_SHEET):
        chunk = names[start : start + PER_SHEET]
        number = start // PER_SHEET + 1
        rows = (len(chunk) + COLS - 1) // COLS
        sheet = Image.new("RGB", (CELL_W * COLS, CELL_H * rows), (246, 245, 242))
        for i, name in enumerate(chunk):
            sheet.paste(cell(name), ((i % COLS) * CELL_W, (i // COLS) * CELL_H))
        sheet.save(OUT / f"sheet-{number}.jpg", quality=82, optimize=True)
        first, last = chunk[0], chunk[-1]
        lines += [f"## {first} – {last}", "", f"![{first} to {last}](sheet-{number}.jpg)", ""]
        for row in range(rows):
            row_names = chunk[row * COLS : (row + 1) * COLS]
            lines.append(f"{row + 1}. " + ", ".join(f"`{n}`" for n in row_names))
        lines.append("")
    (OUT / "README.md").write_text("\n".join(lines))
    print(f"{len(names)} algorithms on {(len(names) + PER_SHEET - 1) // PER_SHEET} sheets")


if __name__ == "__main__":
    main()
