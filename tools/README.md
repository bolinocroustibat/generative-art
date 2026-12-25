# Tools

Python scripts that prepare material for the algorithms. They use [uv](https://docs.astral.sh/uv/) and read and write under `data/pictures` and `data/videos` at the repository root (both gitignored).

- `extract-dominant-colors`: prints the dominant colors of an image as hex codes, to build a palette.
- `extract-still-image`: saves one frame of each video in a folder as a picture.
- `gallery`: builds `docs/gallery` from the thumbnails that `scripts/smoke.ts` writes to `output/_smoke`. Smoke-test every algorithm first.

Set the paths and options at the top of each `main.py`, then run it from the repository root:

```bash
uv run --project tools tools/extract-dominant-colors/main.py
uv run --project tools tools/extract-still-image/main.py
uv run --project tools tools/gallery/main.py
```
