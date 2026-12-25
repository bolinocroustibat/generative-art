// Renders the site's Open Graph image, public/og-image.jpg (1200 x 630): six algorithm
// thumbnails from output/_smoke/ in a 3 x 2 grid over a black band with the site's name, yellow
// in TeX Gyre Heros like the daily story.
// Usage: bun scripts/og-image.ts [<name> x 6]. Smoke-test the algorithms first, for their
// thumbnails.

import { readFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "playwright"
import { root } from "./render.ts"

const DEFAULT = [
	"nu_sandturing",
	"nu_halftone",
	"nu_spiralquads",
	"nu_trimap",
	"nu_pelospack",
	"florchi",
]
const names = process.argv.length > 2 ? process.argv.slice(2) : DEFAULT
if (names.length !== 6) throw new Error("Give six algorithm names, or none")

const dataUrl = (file: string, type: string): string =>
	`data:${type};base64,${readFileSync(file).toString("base64")}`
const thumbnail = (name: string): string =>
	dataUrl(
		path.join(root, "output", "_smoke", `${name.replaceAll("/", "__")}.png`),
		"image/png",
	)
const font = (file: string): string =>
	dataUrl(path.join(root, "scripts", "fonts", file), "font/otf")

const html = `<!doctype html>
<html><head><style>
	@font-face { font-family: "Heros"; font-weight: 400; src: url(${font("texgyreheros-regular.otf")}); }
	@font-face { font-family: "Heros"; font-weight: 700; src: url(${font("texgyreheros-bold.otf")}); }
	* { margin: 0; box-sizing: border-box; }
	body { width: 1200px; height: 630px; background: #000; font-family: "Heros", sans-serif;
		color: #ffe600; display: flex; flex-direction: column; }
	.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; height: 516px; }
	.grid img { width: 100%; height: 256px; object-fit: cover; display: block; }
	.band { flex: 1; display: flex; align-items: baseline; justify-content: space-between;
		padding: 28px 36px 0; }
	.title { font-size: 56px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
	.sub { font-size: 26px; font-weight: 400; }
</style></head><body>
	<div class="grid">${names.map((n) => `<img src="${thumbnail(n)}">`).join("")}</div>
	<div class="band"><div class="title">Generative Art</div><div class="sub">A new picture at every seed</div></div>
</body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(html, { waitUntil: "load" })
await page.evaluate(() => document.fonts.ready)
const file = path.join(root, "public", "og-image.jpg")
await page.screenshot({ path: file, type: "jpeg", quality: 88 })
await browser.close()
console.log(file)
