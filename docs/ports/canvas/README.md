# Portages Processing canvas

Versioned copy of the "Portages Processing" design canvas on Claude, with one page a year. Each page shows the contact sheets of that year's ported Generativos sketches.

- `project/canvas.json`: the canvas index (pages, boards, title notes).
- `project/*.dc.html`: one board per sheet. `Main` and `Planche2` to `Planche9` are 2018; `G<year>_<n>` are the other years.
- Each board shows `docs/ports/<year>/sheet-<n>.jpg`, scaled down, through the relative path `../../<year>/sheet-<n>.jpg`.
- `blobs.json` maps each sheet to the id of its upload on the canvas. On the canvas, the boards use `/_blob/<id>` in place of the relative path.
