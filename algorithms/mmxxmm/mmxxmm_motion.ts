import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	type Rgba,
	type SpinRenderer,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of mmxxmm: the same grid of diamond tiles, each with its gradient, shading,
// shadow and center square. The tiles sway about their centers in a slow diagonal wave, turning
// toward squares and back, and the small stars turn once per loop. The faint background grid and
// the zigzag border stay still. At time 0 it is the still's picture; it loops.

// Sides of the polygon a dot of the background grid is drawn as
const DOT_DETAIL = 16

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let renderer: SpinRenderer | null = null
	let under: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, a?: number): Rgba => [
		p.red(c),
		p.green(c),
		p.blue(c),
		a ?? p.alpha(c),
	]

	const css = (c: Rgba): string => `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`

	// The still's random calls, in the same order: the background grid and border go to a canvas
	// of their own, the tiles and stars to a mesh that turns
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const w = p.width
		const h = p.height
		under = document.createElement("canvas")
		under.width = w
		under.height = h
		const ctx = under.getContext("2d")
		if (!ctx) return
		ctx.fillStyle = css(rgba(rcol()))
		ctx.fillRect(0, 0, w, h)

		// Drawn in a space 3250 px wide
		const unit = p.min(w, h) / 3250

		const ss = p.random(40, 320) * unit
		const ccx = p.floor(w / ss) - 1
		const ccy = p.floor(h / ss) - 1
		const bbx = (w - ss * ccx) * 0.5
		const bby = (h - ss * ccy) * 0.5

		// Faint grid: shapes of one color never overlap, so one path per color
		const gc = (p.floor(p.min(w, h) / ss) + 1) * 4
		const gs = p.min(w, h) / gc
		const gcx = p.ceil(w / gs)
		const gcy = p.ceil(h / gs)
		const light = new Path2D()
		const dark = new Path2D()
		const hd = gs * 0.3 * Math.SQRT2
		const hr = gs * 0.125
		const dr = gs * 0.1
		for (let j = 0; j <= gcy; j++) {
			for (let i = 0; i <= gcx; i++) {
				const x = i * gs
				const y = j * gs
				light.moveTo(x, y - hd)
				light.lineTo(x + hd, y)
				light.lineTo(x, y + hd)
				light.lineTo(x - hd, y)
				light.closePath()
				dark.rect(x - hr, y - hr, hr * 2, hr * 2)
				const ex = x + gs * 0.5
				const ey = y + gs * 0.5
				dark.moveTo(ex + dr, ey)
				for (let k = 1; k < DOT_DETAIL; k++) {
					const a = (k / DOT_DETAIL) * p.TWO_PI
					dark.lineTo(ex + Math.cos(a) * dr, ey + Math.sin(a) * dr)
				}
				dark.closePath()
			}
		}
		ctx.fillStyle = "rgba(255,255,255,0.0314)"
		ctx.fill(light)
		ctx.fillStyle = "rgba(0,0,0,0.0235)"
		ctx.fill(dark)

		ctx.fillStyle = css(rgba(rcol()))
		const border = new Path2D()
		triLine(border, 0, 0, w, 0, gcx)
		triLine(border, w, 0, w, h, gcy)
		triLine(border, w, h, 0, h, gcx)
		triLine(border, 0, h, 0, 0, gcy)
		ctx.fill(border)

		const mesh = createSpinMesh()
		const units: { cx: number; cy: number; i: number; j: number }[] = []
		const tiles: (() => void)[] = []
		const ms = ss * 0.5
		const black = p.color(0)
		for (let j = 0; j < ccy; j++) {
			for (let i = 0; i < ccx; i++) {
				const cx = bbx + (i + 0.5) * ss
				const cy = bby + (j + 0.5) * ss
				const shadow = rcol()
				const top = rgba(rcol())
				const bottom = rgba(rcol())
				const center = rgba(rcol())
				units.push({ cx, cy, i, j })
				tiles.push(() => {
					// Local coordinates, turned an eighth of a turn like the still
					const c = Math.cos(p.QUARTER_PI)
					const s = Math.sin(p.QUARTER_PI)
					const at = (x: number, y: number): [number, number] => [
						cx + c * x - s * y,
						cy + s * x + c * y,
					]
					const quad = (
						x1: number,
						y1: number,
						c1: Rgba,
						x2: number,
						y2: number,
						c2: Rgba,
						x3: number,
						y3: number,
						c3: Rgba,
						x4: number,
						y4: number,
						c4: Rgba,
					): void => {
						const a = at(x1, y1)
						const b = at(x2, y2)
						const d = at(x3, y3)
						const e = at(x4, y4)
						mesh.triangle(a[0], a[1], c1, b[0], b[1], c2, d[0], d[1], c3)
						mesh.triangle(a[0], a[1], c1, d[0], d[1], c3, e[0], e[1], c4)
					}
					const rectShadow = (
						size: number,
						col: p5.Color,
						a1: number,
						a2: number,
					): void => {
						const r = size * 0.5 * Math.SQRT2
						const inner = rgba(col, a1)
						const outer = rgba(col, a2)
						const o = at(0, 0)
						for (let k = 0; k < 4; k++) {
							const ang = p.HALF_PI * (k + 0.5)
							const u = at(Math.cos(ang) * r, Math.sin(ang) * r)
							const v = at(
								Math.cos(ang + p.HALF_PI) * r,
								Math.sin(ang + p.HALF_PI) * r,
							)
							mesh.triangle(
								o[0],
								o[1],
								inner,
								u[0],
								u[1],
								outer,
								v[0],
								v[1],
								outer,
							)
						}
					}
					rectShadow(ss * 1.25, shadow, 140, 0)
					quad(-ms, -ms, top, ms, -ms, top, ms, ms, bottom, -ms, ms, bottom)
					const clear: Rgba = [0, 0, 0, 0]
					const shade: Rgba = [0, 0, 0, 80]
					quad(0, -ms, clear, 0, ms, clear, ms, ms, shade, ms, -ms, shade)
					rectShadow(ss * 0.25, black, 80, 0)
					const q = ss * 0.1
					quad(-q, -q, center, q, -q, center, q, q, center, -q, q, center)
				})
			}
		}

		const stars: (() => void)[] = []
		for (let i = 0; i < 100; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const s = p.random(6) * unit
			const ang = p.random(p.TWO_PI)
			const amp = p.random(0.2, 0.3)
			const col = rgba(rcol(), 120)
			stars.push(() => {
				mesh.group(x, y, 1, 0, 0)
				const da = p.TWO_PI / 10
				const r = s * 0.5
				const pts: [number, number][] = []
				for (let k = 0; k < 10; k++) {
					const a = da * k + ang
					pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r])
					pts.push([
						x + Math.cos(a + da * 0.5) * r * amp,
						y + Math.sin(a + da * 0.5) * r * amp,
					])
				}
				for (let k = 0; k < pts.length; k++) {
					const u = pts[k]
					const v = pts[(k + 1) % pts.length]
					mesh.triangle(x, y, col, u[0], u[1], col, v[0], v[1], col)
				}
			})
		}

		// Motion only, after all of the still's random calls: a wave along the diagonals, with a
		// little jitter, so neighbours sway almost together
		for (let k = 0; k < tiles.length; k++) {
			const { cx, cy, i, j } = units[k]
			const offset = -(i + j) * 0.35 + p.random(-0.3, 0.3)
			mesh.group(cx, cy, 0, 0.4, offset)
			tiles[k]()
		}
		for (const star of stars) star()

		if (!renderer) renderer = createSpinRenderer(w, h)
		renderer.upload(mesh)
	}

	const triLine = (
		path: Path2D,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		cc: number,
	): void => {
		const dist = p.dist(x1, y1, x2, y2)
		const ang1 = Math.atan2(y2 - y1, x2 - x1)
		const ang2 = ang1 + p.HALF_PI
		const dd = dist / cc
		for (let i = 0; i < cc; i++) {
			const d1 = i * dd
			const d2 = (i + 1) * dd
			const dm = (d1 + d2) * 0.5
			path.moveTo(x1 + Math.cos(ang1) * d1, y1 + Math.sin(ang1) * d1)
			path.lineTo(
				x1 + Math.cos(ang1) * dm + Math.cos(ang2) * dd * 0.5,
				y1 + Math.sin(ang1) * dm + Math.sin(ang2) * dd * 0.5,
			)
			path.lineTo(x1 + Math.cos(ang1) * d2, y1 + Math.sin(ang1) * d2)
			path.closePath()
		}
	}

	p.draw = (): void => {
		if (!renderer || !under) return
		renderer.draw(loopPhase(p), [0, 0, 0, 0])
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(under, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "mmxxmm_motion",
	})
}

new p5(sketch)
