import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Nested circles of a Schottky group, knitted in colorwork. A necklace of nearly kissing
// circles, often bent by a Möbius map (sometimes so close to one circle that it swells over
// the others), pairs opposite circles with maps that send the outside of one into the other
// and its kissing points onto its partner's, the third point slid along the rim to wrinkle
// the lace or twisted to fray it. Every reduced word maps a circle into a smaller one nested
// in its parent, enumerated depth first down to the smallest circle a few stitches can show.
// The picture frames the whole lace, closes up on part of it, or sets two necklaces side by
// side. It is charted on a grid of stockinette stitches, wider than tall, 60 to 140 across:
// each stitch takes one of two to five yarns, discs knitted solid with a ring of background
// yarn around each, the same outlined in duplicate stitch in the strongest yarn, or rings. Every stitch is a V of two plied,
// shaded loops stamped from a few sprites per yarn, jittered along wavy rows whose tension
// changes from row to row; a soft swell of light rolls over the fabric and a halo of loose
// fibres covers it. The fabric fills the frame or lies as a swatch on a table, and may have
// garter or k2p2 ribbing bands at its ends.
type Mat = Float64Array
type Circle = { x: number; y: number; r: number }

// 2 x 2 complex matrices as [a.re, a.im, b.re, b.im, c.re, c.im, d.re, d.im]
const mat = (
	ar: number,
	ai: number,
	br: number,
	bi: number,
	cr: number,
	ci: number,
	dr: number,
	di: number,
): Mat => Float64Array.of(ar, ai, br, bi, cr, ci, dr, di)
const IDENTITY = mat(1, 0, 0, 0, 0, 0, 1, 0)

const mulMat = (x: Mat, y: Mat): Mat => {
	const m = (i: number, j: number, k: number, l: number): [number, number] => [
		x[i] * y[j] - x[i + 1] * y[j + 1] + x[k] * y[l] - x[k + 1] * y[l + 1],
		x[i] * y[j + 1] + x[i + 1] * y[j] + x[k] * y[l + 1] + x[k + 1] * y[l],
	]
	const a = m(0, 0, 2, 4)
	const b = m(0, 2, 2, 6)
	const c = m(4, 0, 6, 4)
	const d = m(4, 2, 6, 6)
	return mat(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1])
}
const invMat = (x: Mat): Mat =>
	mat(x[6], x[7], -x[2], -x[3], -x[4], -x[5], x[0], x[1])

type C = [number, number]
const cMul = (a: C, b: C): C => [
	a[0] * b[0] - a[1] * b[1],
	a[0] * b[1] + a[1] * b[0],
]
const cSub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]]
const cScale = (a: C, s: number): C => [a[0] * s, a[1] * s]

// Möbius map z -> (az + b) / (cz + d)
const apply = (m: Mat, x: number, y: number): C => {
	const nr = m[0] * x - m[1] * y + m[2]
	const ni = m[0] * y + m[1] * x + m[3]
	const dr = m[4] * x - m[5] * y + m[6]
	const di = m[4] * y + m[5] * x + m[7]
	const q = dr * dr + di * di
	return [(nr * dr + ni * di) / q, (ni * dr - nr * di) / q]
}

// Image of a circle under a Möbius map: the point mapped to the new center is the
// inverse of the pole in the circle
const mapCircle = (m: Mat, c: Circle): Circle | null => {
	const cr = m[4]
	const ci = m[5]
	if (cr * cr + ci * ci < 1e-18) {
		const [x, y] = apply(m, c.x, c.y)
		const s = Math.hypot(m[0], m[1]) / Math.hypot(m[6], m[7])
		return { x, y, r: c.r * s }
	}
	const q = cr * cr + ci * ci
	const wr = (m[6] * cr + m[7] * ci) / q + c.x
	const wi = (m[7] * cr - m[6] * ci) / q + c.y
	const w2 = wr * wr + wi * wi
	if (w2 < 1e-18) return null
	const k = (c.r * c.r) / w2
	const [x, y] = apply(m, c.x - k * wr, c.y - k * wi)
	const [ex, ey] = apply(m, c.x + c.r, c.y)
	const r = Math.hypot(ex - x, ey - y)
	if (!Number.isFinite(r)) return null
	return { x, y, r }
}

// Möbius map sending z1, z2, z3 to 0, 1 and infinity
const toStandard = (z1: C, z2: C, z3: C): Mat => {
	const a = cSub(z2, z3)
	const c = cSub(z2, z1)
	const b = cScale(cMul(z1, a), -1)
	const d = cScale(cMul(z3, c), -1)
	return mat(a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1])
}

// Orientation of three points: positive when counterclockwise
const turn = (a: C, b: C, c: C): number =>
	(b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

// For circles strung on a loop: the map sending circle i onto circle j, the outside of i
// into j, that takes the points where i nearly kisses its neighbours to those of j and the
// outermost point of i to the outermost point of j, slid along the outer arc of j by
// slide (a fraction of the arc): sliding keeps the kisses matched but bends the limit set
const kissingMap = (
	circles: Circle[],
	i: number,
	j: number,
	slide = 0,
): Mat => {
	const n = circles.length
	let cx = 0
	let cy = 0
	for (const c of circles) {
		cx += c.x / n
		cy += c.y / n
	}
	const towards = (c: Circle, o: { x: number; y: number }, away = false): C => {
		const dx = o.x - c.x
		const dy = o.y - c.y
		const l = Math.hypot(dx, dy) * (away ? -1 : 1)
		return [c.x + (dx / l) * c.r, c.y + (dy / l) * c.r]
	}
	const a = circles[i]
	const b = circles[j]
	const center = { x: cx, y: cy }
	const src: [C, C, C] = [
		towards(a, circles[(i + n - 1) % n]),
		towards(a, circles[(i + 1) % n]),
		towards(a, center, true),
	]
	const p1 = towards(b, circles[(j + n - 1) % n])
	const p2 = towards(b, circles[(j + 1) % n])
	const out = towards(b, center, true)
	const tau = Math.PI * 2
	const angle = (q: C): number => Math.atan2(q[1] - b.y, q[0] - b.x)
	const a1 = angle(p1)
	const d12 = (((angle(p2) - a1) % tau) + tau) % tau
	const d13 = (((angle(out) - a1) % tau) + tau) % tau
	// Arc from p1 to p2 through the outermost point, counterclockwise or not
	const ccw = d13 < d12
	const span = ccw ? d12 : d12 - tau
	const t = Math.min(0.92, Math.max(0.08, Math.abs(d13 / span) + slide))
	const p3: C = [
		b.x + Math.cos(a1 + span * t) * b.r,
		b.y + Math.sin(a1 + span * t) * b.r,
	]
	// Outside into inside: the image triple must turn the other way
	const dst: [C, C, C] =
		Math.sign(turn(src[0], src[1], src[2])) === Math.sign(turn(p1, p2, p3))
			? [p2, p1, p3]
			: [p1, p2, p3]
	return mulMat(invMat(toStandard(...dst)), toStandard(...src))
}

type Group = { gens: Mat[]; targets: Circle[]; inverse: number[] }
type Disc = Circle & { depth: number; first: number; group: number }

const css = (c: Rgb, a = 1): string =>
	`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Circles strung evenly around a ring of radius 1, nearly kissing their neighbours
	const necklace = (count: number): Circle[] => {
		const gap =
			p.random(1) < 0.75 ? p.random(0.001, 0.015) : p.random(0.03, 0.1)
		const r = Math.sin(Math.PI / count) * (1 - gap)
		const out: Circle[] = []
		for (let i = 0; i < count; i++) {
			const a = (i / count) * Math.PI * 2
			out.push({ x: Math.cos(a), y: Math.sin(a), r })
		}
		return out
	}

	// A Möbius map z -> 1 / (z - q) that bends the necklace, its pole q in the hole, outside
	// the ring, or just beside one circle, which then swells over the others (never inside a
	// circle); then a turn and a scale that fit the circles to the canvas, a swollen circle
	// counted no larger than a few of the others
	const warp = (circles: Circle[]): Mat => {
		let m = IDENTITY
		const kind = p.random(["flat", "hole", "outside", "outside", "beside"])
		const r = circles[0].r
		for (let tries = 0; kind !== "flat" && tries < 50; tries++) {
			let qx: number
			let qy: number
			const a = p.random(Math.PI * 2)
			if (kind === "beside") {
				const c = circles[p.floor(p.random(circles.length))]
				const d = r * p.random(1.04, 1.5)
				qx = c.x + Math.cos(a) * d
				qy = c.y + Math.sin(a) * d
			} else {
				const rho =
					kind === "hole"
						? p.random(0, 0.92) * (1 - r)
						: p.random(1 + r * 1.1, 1 + r + p.random(0.3, 2))
				qx = Math.cos(a) * rho
				qy = Math.sin(a) * rho
			}
			if (circles.every((c) => Math.hypot(c.x - qx, c.y - qy) > c.r * 1.03)) {
				m = mat(0, 0, 1, 0, 1, 0, -qx, -qy)
				break
			}
		}
		const mapped = circles.map((c) => mapCircle(m, c) ?? c)
		const radii = mapped.map((c) => c.r).sort((a, b) => a - b)
		const cap = radii[Math.floor(radii.length / 2)] * 3
		let minX = Infinity
		let maxX = -Infinity
		let minY = Infinity
		let maxY = -Infinity
		for (const c of mapped) {
			const cr = Math.min(c.r, cap)
			minX = Math.min(minX, c.x - cr)
			maxX = Math.max(maxX, c.x + cr)
			minY = Math.min(minY, c.y - cr)
			maxY = Math.max(maxY, c.y + cr)
		}
		const angle = p.random(Math.PI * 2)
		const span = Math.max(maxX - minX, maxY - minY)
		const k = (Math.min(p.width, p.height) / span) * 0.9
		const kr = k * Math.cos(angle)
		const ki = k * Math.sin(angle)
		const mx = (minX + maxX) / 2
		const my = (minY + maxY) / 2
		// z -> k e^(i angle) (z - m) + center
		const fit = mat(
			kr,
			ki,
			p.width / 2 - (kr * mx - ki * my),
			p.height / 2 - (kr * my + ki * mx),
			0,
			0,
			1,
			0,
		)
		return mulMat(fit, m)
	}

	// Schottky group: opposite circles of a necklace are paired, their kissing points
	// matched. Sliding the third point bends the limit set into a wrinkled curve; a twist on
	// some pairs breaks the matching and the necklace frays into loose beads
	const makeGroup = (): Group => {
		const pairs = p.random([2, 3, 3, 4, 4, 5, 6, 7, 9])
		const unitCircles = necklace(pairs * 2)
		const bend = p.random(1) < 0.85 ? p.random(0.1, 0.45) : 0
		const fray = p.random(1) < 0.15 ? p.random(0.05, 0.5) : 0
		const s = warp(unitCircles)
		const sInv = invMat(s)
		const gens: Mat[] = []
		for (let i = 0; i < pairs; i++) {
			let g = kissingMap(unitCircles, i, i + pairs, p.random(-bend, bend))
			if (fray > 0) {
				// Turn the target circle about its center before landing
				const b = unitCircles[i + pairs]
				const t = p.random(-fray, fray)
				const cr = Math.cos(t)
				const ci = Math.sin(t)
				const turnAbout = mat(
					cr,
					ci,
					b.x - (cr * b.x - ci * b.y),
					b.y - (cr * b.y + ci * b.x),
					0,
					0,
					1,
					0,
				)
				g = mulMat(turnAbout, g)
			}
			gens.push(mulMat(mulMat(s, g), sInv))
		}
		// Generator g maps the outside of the circle paired with targets[g] into targets[g]
		const circles = unitCircles.map((c) => mapCircle(s, c) ?? c)
		const targets: Circle[] = []
		for (let i = 0; i < pairs; i++) targets.push(circles[i + pairs])
		for (let i = 0; i < pairs; i++) {
			gens.push(invMat(gens[i]))
			targets.push(circles[i])
		}
		const inverse: number[] = []
		for (let i = 0; i < pairs * 2; i++) inverse.push((i + pairs) % (pairs * 2))
		return { gens, targets, inverse }
	}

	// Every reduced word maps a circle into a smaller one nested in its parent. Depth first,
	// a disc off the canvas holds only discs off the canvas and a disc smaller than smallest
	// could not be cut in a block, so its branch stops there
	const enumerate = (
		group: Group,
		smallest: number,
		limit: number,
		index = 0,
	): Disc[] => {
		const { gens, targets, inverse } = group
		const w = p.width
		const h = p.height
		const out: Disc[] = []
		const walk = (m: Mat, g: number, depth: number, first: number): void => {
			if (out.length >= limit) return
			const c = mapCircle(m, targets[g])
			if (!c || c.r < smallest) return
			if (c.x + c.r < 0 || c.x - c.r > w || c.y + c.r < 0 || c.y - c.r > h)
				return
			out.push({ ...c, depth, first, group: index })
			if (depth > 40) return
			const next = mulMat(m, gens[g])
			for (let k = 0; k < gens.length; k++)
				if (k !== inverse[g]) walk(next, k, depth + 1, first)
		}
		for (let g = 0; g < gens.length; g++) walk(IDENTITY, g, 0, g)
		return out
	}

	// Moves and scales a group so that its lace (the discs at least `deep` letters deep)
	// is centered on (cx, cy) and `size` times as large as the canvas allows
	const place = (
		group: Group,
		cx: number,
		cy: number,
		size: number,
		deep: number,
	): void => {
		const probe = enumerate(group, 3, 40000)
		let minX = Infinity
		let maxX = -Infinity
		let minY = Infinity
		let maxY = -Infinity
		for (const d of probe) {
			if (d.depth < deep) continue
			minX = Math.min(minX, d.x - d.r)
			maxX = Math.max(maxX, d.x + d.r)
			minY = Math.min(minY, d.y - d.r)
			maxY = Math.max(maxY, d.y + d.r)
		}
		if (!(maxX > minX && maxY > minY)) return
		// A close-up centers a disc of the lace rather than the whole of it
		let mx = (minX + maxX) / 2
		let my = (minY + maxY) / 2
		if (size > 1.4) {
			const lace = probe.filter((d) => d.depth >= 2 && d.depth <= 4)
			if (lace.length > 0) {
				const d = lace[p.floor(p.random(lace.length))]
				mx = d.x
				my = d.y
			}
		}
		const fit = Math.min(p.width / (maxX - minX), p.height / (maxY - minY))
		const k = Math.min(fit * size, 80)
		const zoom = mat(k, 0, cx - k * mx, cy - k * my, 0, 0, 1, 0)
		const zoomInv = invMat(zoom)
		for (let g = 0; g < group.gens.length; g++) {
			group.gens[g] = mulMat(mulMat(zoom, group.gens[g]), zoomInv)
			group.targets[g] = mapCircle(zoom, group.targets[g]) ?? group.targets[g]
		}
	}

	// A knit stitch (a V of two loops) or a purl bump, in one yarn, drawn once on its own
	// canvas at the device resolution; anchor at the canvas center is the stitch's center
	const stitchSprite = (
		yarn: Rgb,
		purl: boolean,
		sw: number,
		sh: number,
		density: number,
		fuzz: number,
	): HTMLCanvasElement => {
		const spW = sw * 1.8
		const spH = sh * 2.8
		const canvas = document.createElement("canvas")
		canvas.width = Math.ceil(spW * density)
		canvas.height = Math.ceil(spH * density)
		const ctx = canvas.getContext("2d") as CanvasRenderingContext2D
		ctx.scale(density, density)
		ctx.translate(spW / 2, spH / 2)
		const dark = mix(yarn, BLACK, 0.55)
		const light = mix(yarn, WHITE, 0.45)
		const px = 1 / density

		// One loop: an egg along its own vertical axis, wider at the top
		const loop = (rx: number, ry: number, bulge: number): void => {
			ctx.beginPath()
			for (let k = 0; k <= 40; k++) {
				const t = (k / 40) * Math.PI * 2
				const s = Math.sin(t)
				const x = rx * Math.cos(t) * (1 + bulge * s)
				const y = -ry * s
				if (k === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.closePath()
		}
		const shade = (rx: number, ry: number, twist: number): void => {
			ctx.fillStyle = css(yarn)
			ctx.fill()
			ctx.save()
			ctx.clip()
			// Round across: dark at the edges, a highlight beside the middle
			const across = ctx.createLinearGradient(-rx, 0, rx, 0)
			across.addColorStop(0, css(dark, 0.72))
			across.addColorStop(0.28, css(yarn, 0))
			across.addColorStop(0.42, css(light, 0.55))
			across.addColorStop(0.56, css(yarn, 0))
			across.addColorStop(1, css(dark, 0.85))
			ctx.fillStyle = across
			ctx.fillRect(-rx * 2, -ry * 2, rx * 4, ry * 4)
			// Both ends dive behind the neighbouring loops
			const along = ctx.createLinearGradient(0, -ry, 0, ry)
			along.addColorStop(0, css(dark, 0.6))
			along.addColorStop(0.22, css(dark, 0))
			along.addColorStop(0.7, css(dark, 0))
			along.addColorStop(1, css(dark, 0.9))
			ctx.fillStyle = along
			ctx.fillRect(-rx * 2, -ry * 2, rx * 4, ry * 4)
			// Plies: slanted grooves with a lit edge
			const step = Math.max(rx * 0.62, 1.4 * px)
			ctx.lineCap = "round"
			for (let k = -ry * 1.6; k < ry * 1.6; k += step) {
				ctx.strokeStyle = css(dark, 0.45)
				ctx.lineWidth = step * 0.32
				ctx.beginPath()
				ctx.moveTo(-rx * 1.2, k - rx * twist)
				ctx.lineTo(rx * 1.2, k + rx * twist)
				ctx.stroke()
				ctx.strokeStyle = css(light, 0.22)
				ctx.lineWidth = step * 0.2
				ctx.beginPath()
				ctx.moveTo(-rx * 1.2, k - rx * twist + step * 0.38)
				ctx.lineTo(rx * 1.2, k + rx * twist + step * 0.38)
				ctx.stroke()
			}
			ctx.restore()
			ctx.strokeStyle = css(mix(yarn, BLACK, 0.7), 0.55)
			ctx.lineWidth = Math.max(px, sw * 0.03)
			ctx.stroke()
		}
		const hairs = (rx: number, ry: number, count: number): void => {
			ctx.lineCap = "round"
			for (let k = 0; k < count; k++) {
				const t = p.random(Math.PI * 2)
				const x = Math.cos(t) * rx * 0.9
				const y = Math.sin(t) * ry * 0.9
				const a = t + p.random(-0.9, 0.9)
				const len = sw * p.random(0.12, 0.4)
				ctx.strokeStyle = css(mix(yarn, WHITE, 0.3), p.random(0.15, 0.4))
				ctx.lineWidth = Math.max(px * 0.8, sw * 0.018)
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.quadraticCurveTo(
					x + Math.cos(a) * len * 0.6 + p.random(-1, 1) * len * 0.3,
					y + Math.sin(a) * len * 0.6 + p.random(-1, 1) * len * 0.3,
					x + Math.cos(a) * len,
					y + Math.sin(a) * len,
				)
				ctx.stroke()
			}
		}

		if (purl) {
			// A purl bump: a loop lying across the stitch, the legs of the next one behind it
			for (const s of [-1, 1]) {
				ctx.save()
				ctx.translate(s * sw * 0.24, sh * 0.3)
				ctx.rotate(s * 0.35)
				loop(sw * 0.16, sh * 0.32, 0)
				shade(sw * 0.16, sh * 0.32, 0.6)
				ctx.restore()
			}
			ctx.save()
			ctx.translate(p.random(-0.03, 0.03) * sw, -sh * 0.05)
			ctx.rotate(Math.PI / 2 + p.random(-0.08, 0.08))
			const rx = sh * p.random(0.42, 0.48)
			const ry = sw * p.random(0.58, 0.64)
			loop(rx, ry, 0.08)
			shade(rx, ry, -0.9)
			hairs(rx, ry, Math.round(fuzz * 6))
			ctx.restore()
			return canvas
		}
		const tilt = p.random(0.36, 0.48)
		const rx = sw * p.random(0.2, 0.23)
		const ry = (sh * p.random(0.72, 0.8)) / Math.cos(tilt)
		for (const s of [-1, 1]) {
			ctx.save()
			ctx.translate(s * sw * p.random(0.22, 0.25), sh * p.random(-0.12, -0.05))
			ctx.rotate(s * (tilt + p.random(-0.05, 0.05)))
			loop(rx, ry, 0.16)
			shade(rx, ry, s * 0.7)
			hairs(rx, ry, Math.round(fuzz * 4))
			ctx.restore()
		}
		return canvas
	}

	const generate = (): void => {
		p.randomSeed(seed)
		context.canvas.dataset.done = "false"
		const w = p.width
		const h = p.height
		const unit = Math.min(w, h) / 960
		const cw = context.canvas.width
		const density = cw / w
		context.setTransform(density, 0, 0, density, 0, 0)

		// Yarns: a background yarn (light, dark, or one from the middle of the palette) and one
		// to four pattern yarns that stand apart from it and from each other
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const bgPick = p.random(["light", "light", "light", "dark", "dark", "mid"])
		let background =
			bgPick === "light"
				? sorted[sorted.length - 1]
				: bgPick === "dark"
					? sorted[0]
					: sorted[1 + p.floor(p.random(Math.max(1, sorted.length - 2)))]
		if (bgPick === "dark") background = mix(background, BLACK, p.random(0, 0.3))
		const distance = (a: Rgb, b: Rgb): number =>
			Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
		const contrast = (c: Rgb): number =>
			Math.abs(luminance(c) - luminance(background))
		let candidates = p.shuffle(
			sorted.filter((c) => distance(c, background) > 120 || contrast(c) > 70),
		)
		if (candidates.length < 2)
			candidates = [
				...candidates,
				luminance(background) > 128
					? mix(sorted[0], BLACK, 0.4)
					: mix(sorted[sorted.length - 1], WHITE, 0.5),
				luminance(background) > 128 ? mix(background, BLACK, 0.55) : WHITE,
			]
		const yarnCount = Math.min(candidates.length, p.random([1, 2, 2, 3, 3, 4]))
		const motif = [candidates[0]]
		for (const c of candidates.slice(1))
			if (motif.length < yarnCount && motif.every((m) => distance(m, c) > 70))
				motif.push(c)
		// The strongest yarn, for outlines worked over the colors
		const key = motif.reduce((a, b) => (contrast(b) > contrast(a) ? b : a))
		// Yarn 0 is the background
		const yarns: Rgb[] = [background, ...motif]

		// The fabric fills the frame, or lies as a swatch on a table
		const swatch = p.random(1) < 0.4
		const margin = swatch ? Math.min(w, h) * p.random(0.06, 0.11) : 0
		const fx0 = swatch ? margin * p.random(0.8, 1.2) : 0
		const fy0 = swatch ? margin * p.random(0.8, 1.2) : 0
		const fx1 = swatch ? w - margin * p.random(0.8, 1.2) : w
		const fy1 = swatch ? h - margin * p.random(0.8, 1.2) : h
		const across = p.floor(p.random(50, 120) * ((fx1 - fx0) / w))
		const sw = (fx1 - fx0) / across
		const sh = sw * p.random(0.7, 0.82)
		// Rows, each knitted at its own tension
		const rowY: number[] = []
		const rowH: number[] = []
		const rowTone: number[] = []
		{
			let y = swatch ? fy0 : -sh * 0.5
			while (y < fy1 - (swatch ? sh * 0.5 : -sh)) {
				const rh = sh * (1 + p.random(-0.05, 0.05))
				rowY.push(y + rh / 2)
				rowH.push(rh)
				rowTone.push(p.random(-1, 1))
				y += rh
			}
		}
		const cols = swatch ? across : across + 1
		const rows = rowY.length
		const colX = (i: number): number => fx0 + (i + 0.5) * sw

		// One necklace, a close-up on part of one, or two side by side; a frame where a
		// few large discs hide the lace is drawn again. Circles under a couple of stitches
		// cannot be knitted
		const smallest = sw * p.random(1.2, 1.9)
		const compose = (): Disc[] => {
			const layout = p.random(["whole", "whole", "close", "close", "two"])
			const groups: Group[] = []
			if (layout === "two") {
				const sideBySide = w >= h
				const first = p.random(0.28, 0.36)
				const second = p.random(0.62, 0.74)
				const spots: [number, number, number][] = [
					[first, p.random(0.3, 0.7), p.random(0.5, 0.7)],
					[second, p.random(0.3, 0.7), p.random(0.3, 0.55)],
				]
				for (const [u, v, size] of spots) {
					const group = makeGroup()
					place(
						group,
						sideBySide ? u * w : v * w,
						sideBySide ? v * h : u * h,
						size,
						p.random([1, 2]),
					)
					groups.push(group)
				}
			} else {
				const group = makeGroup()
				const size =
					layout === "whole" ? p.random(0.75, 1.1) : p.random(1.6, 3.6)
				place(
					group,
					w * p.random(0.4, 0.6),
					h * p.random(0.4, 0.6),
					size,
					p.random([1, 1, 2, 2, 3]),
				)
				groups.push(group)
			}
			const out: Disc[] = []
			for (let i = 0; i < groups.length; i++)
				out.push(...enumerate(groups[i], smallest, 60000, i))
			return out
		}
		const visible = (list: Disc[]): number =>
			list.filter((d) => d.r < Math.min(w, h) * 0.2).length
		let discs = compose()
		for (let tries = 0; visible(discs) < 40 && tries < 6; tries++)
			discs = compose()
		discs.sort((a, b) => a.depth - b.depth)

		// Chart: the yarn of every stitch
		const chart = new Uint8Array(cols * rows)
		const style = p.random(["layers", "layers", "outlined", "rings"])
		const colorBy = p.random(["depth", "first", "first", "mixed"])
		const n = motif.length
		const yarnOf = (d: Disc): number => {
			const shift = d.group * 2
			if (colorBy === "depth") return 1 + ((d.depth + shift) % n)
			if (colorBy === "first") return 1 + ((d.first + shift) % n)
			return 1 + ((d.first + d.depth + shift) % n)
		}
		const keyYarn = 1 + motif.indexOf(key)
		const gap =
			style === "rings" || (n > 1 && p.random(1) < 0.25)
				? 0
				: sw * p.random(0.6, 1.1)
		const line = Math.max(sw, sh) * p.random(0.9, 1.3)
		for (const d of discs) {
			const reach = d.r + gap
			const i0 = Math.max(0, Math.floor((d.x - reach - fx0) / sw) - 1)
			const i1 = Math.min(cols - 1, Math.ceil((d.x + reach - fx0) / sw) + 1)
			const j0 = Math.max(0, Math.floor((d.y - reach - rowY[0]) / sh) - 3)
			const solid = style !== "rings"
			const own = yarnOf(d)
			for (let j = j0; j < rows; j++) {
				const y = rowY[j]
				if (y > d.y + reach) break
				for (let i = i0; i <= i1; i++) {
					const dist = Math.hypot(colX(i) - d.x, y - d.y)
					const o = j * cols + i
					if (dist < d.r) {
						const rim = dist > d.r - line
						if (style === "outlined" && rim)
							chart[o] = keyYarn === own ? 0 : keyYarn
						else if (solid || rim) chart[o] = own
					} else if (dist < reach && solid) chart[o] = 0
				}
			}
		}

		// Bands at the ends: garter ridges or k2p2 ribbing, in the background yarn or another
		const purl = new Uint8Array(cols * rows)
		const band = p.random(["none", "none", "garter", "rib", "rib"])
		if (band !== "none") {
			const bandYarn = p.random(1) < 0.6 ? 0 : 1 + p.floor(p.random(n))
			const deep = Math.max(3, Math.round(rows * p.random(0.05, 0.11)))
			const ends = p.random(1) < 0.5 || swatch ? [0, 1] : [1]
			const sides = band === "garter" && swatch ? Math.round(p.random(2, 5)) : 0
			for (let j = 0; j < rows; j++)
				for (let i = 0; i < cols; i++) {
					const inBand =
						(ends.includes(0) && j < deep) ||
						(ends.includes(1) && j >= rows - deep) ||
						i < sides ||
						i >= cols - sides
					if (!inBand) continue
					chart[j * cols + i] = bandYarn
					purl[j * cols + i] =
						band === "garter" ? (j % 2 === 0 ? 1 : 0) : i % 4 >= 2 ? 1 : 0
				}
		}

		// Sprites: a few variants per yarn and stitch, from shadowed to lit
		const variants = 7
		const fuzz = p.random(0.5, 2)
		const tones = (yarn: Rgb, v: number): Rgb => {
			const t = (v / (variants - 1)) * 2 - 1
			return t > 0 ? mix(yarn, WHITE, t * 0.12) : mix(yarn, BLACK, -t * 0.16)
		}
		const sprites = yarns.map((yarn) =>
			[false, true].map((isPurl) => {
				const list: HTMLCanvasElement[] = []
				for (let v = 0; v < variants; v++)
					list.push(
						stitchSprite(
							tones(isPurl ? mix(yarn, BLACK, 0.08) : yarn, v),
							isPurl,
							sw,
							sh,
							density,
							fuzz,
						),
					)
				return list
			}),
		)
		const spW = sw * 1.8
		const spH = sh * 2.8

		// Table, and the swatch's shadow on it
		const tableTint = sorted[p.floor(p.random(sorted.length))]
		const tableGray = luminance(tableTint)
		const tableBase =
			luminance(background) > 128
				? mix(
						mix(tableTint, [tableGray, tableGray, tableGray], 0.5),
						BLACK,
						p.random(0.45, 0.7),
					)
				: mix(sorted[sorted.length - 1], WHITE, 0.3)
		context.globalCompositeOperation = "source-over"
		context.fillStyle = css(swatch ? tableBase : mix(background, BLACK, 0.6))
		context.fillRect(0, 0, w, h)
		if (swatch) {
			context.save()
			context.shadowColor = "rgba(0,0,0,0.5)"
			context.shadowBlur = 28 * unit
			context.shadowOffsetX = 7 * unit
			context.shadowOffsetY = 12 * unit
			context.fillStyle = css(mix(background, BLACK, 0.6))
			context.fillRect(fx0 + sw * 0.2, fy0, fx1 - fx0 - sw * 0.4, fy1 - fy0)
			context.restore()
		}

		// Wavy rows and columns, and a slow swell of light over the fabric
		const ox = p.random(1000)
		const oy = p.random(1000)
		const wave = p.random(0.05, 0.2)
		const swell = p.random(0.3, 0.7)
		const at = (i: number, j: number): [number, number] => [
			colX(i) +
				simplexNoise(ox + i * 0.04, oy + j * 0.03) * sw * wave +
				p.random(-0.04, 0.04) * sw,
			rowY[j] +
				simplexNoise(oy + i * 0.03, ox + j * 0.05) * sh * wave * 1.4 +
				p.random(-0.04, 0.04) * sh,
		]

		// A swatch ends cleanly below its last row
		context.save()
		if (swatch) {
			const bottom = rowY[rows - 1] + rowH[rows - 1] * 0.5 + sh * 0.12
			context.beginPath()
			context.rect(fx0 - sw, 0, fx1 - fx0 + sw * 2, bottom)
			context.clip()
		}
		// The gaps between loops, in a deep shade of each stitch's yarn
		for (let j = 0; j < rows; j++)
			for (let i = 0; i < cols; i++) {
				const yarn = yarns[chart[j * cols + i]]
				context.fillStyle = css(mix(yarn, BLACK, 0.55))
				context.fillRect(
					colX(i) - sw * 0.55,
					rowY[j] - rowH[j] * 0.6,
					sw * 1.1,
					rowH[j] * 1.2,
				)
			}
		// Stitches, row by row from the top
		for (let j = 0; j < rows; j++)
			for (let i = 0; i < cols; i++) {
				const o = j * cols + i
				const [x, y] = at(i, j)
				const lit =
					simplexNoise(ox + i * 0.008 + 7, oy + j * 0.01) * swell +
					rowTone[j] * 0.2 +
					p.random(-0.45, 0.45)
				const v = Math.max(
					0,
					Math.min(
						variants - 1,
						Math.round(((lit + 1) / 2) * (variants - 1)) -
							(purl[o] && band === "rib" ? 2 : 0),
					),
				)
				context.drawImage(
					sprites[chart[o]][purl[o]][v],
					x - spW / 2,
					y - spH / 2,
					spW,
					spH,
				)
			}

		// A halo of loose fibres
		context.lineCap = "round"
		const loose = Math.round(cols * rows * fuzz * 0.5)
		for (let k = 0; k < loose; k++) {
			const i = p.floor(p.random(cols))
			const j = p.floor(p.random(rows))
			const [x, y] = at(i, j)
			const a = p.random(Math.PI * 2)
			const len = sw * p.random(0.3, 1.1)
			context.strokeStyle = css(
				mix(yarns[chart[j * cols + i]], WHITE, 0.25),
				p.random(0.1, 0.3),
			)
			context.lineWidth = p.random(0.25, 0.5) * unit
			context.beginPath()
			context.moveTo(x, y)
			context.quadraticCurveTo(
				x + Math.cos(a + 0.6) * len * 0.5,
				y + Math.sin(a + 0.6) * len * 0.5,
				x + Math.cos(a) * len,
				y + Math.sin(a) * len,
			)
			context.stroke()
		}

		context.restore()

		// Soft light from one side, darker away from it
		const la = p.random(Math.PI * 2)
		const reachLight = Math.hypot(w, h) * 0.6
		const glow = context.createRadialGradient(
			w / 2 + Math.cos(la) * w * 0.3,
			h / 2 + Math.sin(la) * h * 0.3,
			0,
			w / 2 + Math.cos(la) * w * 0.3,
			h / 2 + Math.sin(la) * h * 0.3,
			reachLight,
		)
		glow.addColorStop(0, "rgba(255,255,255,0.10)")
		glow.addColorStop(0.6, "rgba(0,0,0,0)")
		glow.addColorStop(1, "rgba(0,0,0,0.28)")
		context.fillStyle = glow
		context.fillRect(0, 0, w, h)
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_kleinian",
	})
}

new p5(sketch)
