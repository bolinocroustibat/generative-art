import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Quasiperiodic rhombus tiling built with de Bruijn's multigrid method. n families of
// parallel lines (directions k·π/n), each family shifted by its own offset γ, cross the
// plane; every crossing of two lines becomes a rhombus whose sides are the two families'
// unit vectors, placed at the sum of the line indices of all families at that point. With
// five families and offsets summing to zero this is Penrose's tiling; equal offsets give a
// rosette with n-fold symmetry around the origin. Each seed picks n, the offsets, the zoom
// (a few big tiles to a dense field), the spot of the tiling on screen, a smooth warp of
// the plane, a colour scheme (rhombus type, rings around the centre, a noise field, the
// number of tiles at the corners, or the ribbons of tiles along chosen line families) and
// a rendering: flat tiles with joints, nested insets, Truchet arcs that join into closed
// curves across tiles, outlines, or tiles shaded as the faces of a stepped surface.

type Tile = {
	// Corners in tiling units, counterclockwise from the corner where both indices are lowest
	v: number[]
	// Corners on screen
	s: number[]
	r: number
	q: number
	kr: number
	kq: number
	type: number
	cx: number
	cy: number
	keys: number[]
}

type Render = "flat" | "inset" | "truchet" | "outline" | "cubes"
type Scheme = "type" | "rings" | "noise" | "vertex" | "ribbons"
type Warp = "none" | "noise" | "swirl" | "pinch"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, k = 1): string =>
		`rgb(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	// Vertex position as a map key, rounded to a thousandth of a tile side
	const keyOf = (x: number, y: number): number =>
		(Math.round(x * 1000) + 5e6) * 1e7 + Math.round(y * 1000) + 5e6

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		context.canvas.dataset.done = "false"
		const ctx = context
		const W = p.width
		const H = p.height
		const u = H / 960

		// --- Grid families and offsets
		const n: number = p.random([5, 5, 5, 6, 7, 7, 8, 9, 10, 11, 12, 13])
		const ex: number[] = []
		const ey: number[] = []
		for (let j = 0; j < n; j++) {
			ex.push(Math.cos((Math.PI * j) / n))
			ey.push(Math.sin((Math.PI * j) / n))
		}
		const offsetMode = p.random(["penrose", "symmetric", "symmetric", "random"])
		const gamma: number[] = []
		if (offsetMode === "symmetric") {
			const c = p.random(0.08, 0.45)
			// A tiny jitter keeps three lines from ever meeting at one point
			for (let j = 0; j < n; j++) gamma.push(c + p.random(-1e-5, 1e-5))
		} else {
			for (let j = 0; j < n; j++) gamma.push(p.random(1))
			if (offsetMode === "penrose") {
				const mean = gamma.reduce((a, b) => a + b, 0) / n
				for (let j = 0; j < n; j++) gamma[j] -= mean
			}
		}

		// --- Zoom, centre and orientation
		const zoom = p.random(["rosette", "medium", "medium", "dense", "dense"])
		const scale =
			zoom === "rosette"
				? p.random(55, 150) * u
				: zoom === "medium"
					? p.random(22, 48) * u
					: p.random(8, 18) * u
		// Spot of the tiling at the anchor: the centre of symmetry, or a point far away
		const far =
			offsetMode === "symmetric" && p.random(1) < 0.75 ? 0 : p.random(0, 1500)
		const farAngle = p.random(p.TWO_PI)
		const cX = far * Math.cos(farAngle)
		const cY = far * Math.sin(farAngle)
		const anchorX = W * p.random(0.2, 0.8)
		const anchorY = H * p.random(0.2, 0.8)
		const rot = p.random(p.TWO_PI)
		const cosR = Math.cos(rot)
		const sinR = Math.sin(rot)

		// --- Smooth warp of the screen plane
		const warp: Warp =
			p.random(1) < 0.55 ? "none" : p.random(["noise", "swirl", "pinch"])
		const warpDet = p.random(0.0012, 0.0028) / u
		const warpAmp =
			(p.random(0.06, 0.12) / warpDet) * (warp === "noise" ? 1 : 0)
		const swirlX = W * p.random(0.25, 0.75)
		const swirlY = H * p.random(0.25, 0.75)
		const swirlR = H * p.random(0.25, 0.6)
		const swirlK = p.random([-1, 1]) * p.random(0.6, 2.2)
		const pinchK = p.random([-1, 1]) * p.random(0.25, 0.5)
		const toScreen = (tx: number, ty: number): [number, number] => {
			const dx = (tx - cX) * scale
			const dy = (ty - cY) * scale
			let x = anchorX + dx * cosR - dy * sinR
			let y = anchorY + dx * sinR + dy * cosR
			if (warp === "noise") {
				const a = x * warpDet
				const b = y * warpDet
				x += warpAmp * (p.noise(a, b) - 0.5) * 2
				y += warpAmp * (p.noise(a + 40, b + 40) - 0.5) * 2
			} else if (warp === "swirl") {
				const ox = x - swirlX
				const oy = y - swirlY
				const d2 = (ox * ox + oy * oy) / (swirlR * swirlR)
				const a = swirlK * Math.exp(-d2)
				x = swirlX + ox * Math.cos(a) - oy * Math.sin(a)
				y = swirlY + ox * Math.sin(a) + oy * Math.cos(a)
			} else if (warp === "pinch") {
				const ox = x - swirlX
				const oy = y - swirlY
				const d2 = (ox * ox + oy * oy) / (swirlR * swirlR)
				const k = 1 + pinchK * Math.exp(-d2)
				x = swirlX + ox * k
				y = swirlY + oy * k
			}
			return [x, y]
		}

		// --- Tiles: one rhombus per crossing of two grid lines
		const corners = [
			[0, 0],
			[W, 0],
			[0, H],
			[W, H],
		]
		const reach =
			Math.max(
				...corners.map(([x, y]) => Math.hypot(x - anchorX, y - anchorY)),
			) * (warp === "none" ? 1.05 : 1.6)
		const reachT = reach / scale + 2
		// Offset of the tiling from n/2 times the grid point
		let gx = 0
		let gy = 0
		for (let j = 0; j < n; j++) {
			gx += gamma[j] * ex[j]
			gy += gamma[j] * ey[j]
		}
		const zcx = (2 / n) * (cX - gx)
		const zcy = (2 / n) * (cY - gy)
		const zR = (2 / n) * reachT + 2.2
		const tiles: Tile[] = []
		const margin = scale * 1.5
		for (let r = 0; r < n; r++) {
			for (let q = r + 1; q < n; q++) {
				const det = ex[r] * ey[q] - ey[r] * ex[q]
				const ar = zcx * ex[r] + zcy * ey[r] + gamma[r]
				const aq = zcx * ex[q] + zcy * ey[q] + gamma[q]
				const d = q - r
				const type = Math.min(d, n - d) - 1
				for (let kr = Math.floor(ar - zR); kr <= Math.ceil(ar + zR); kr++) {
					for (let kq = Math.floor(aq - zR); kq <= Math.ceil(aq + zR); kq++) {
						const a = kr - gamma[r]
						const b = kq - gamma[q]
						const zx = (a * ey[q] - b * ey[r]) / det
						const zy = (b * ex[r] - a * ex[q]) / det
						if ((zx - zcx) ** 2 + (zy - zcy) ** 2 > zR * zR) continue
						let px = 0
						let py = 0
						for (let j = 0; j < n; j++) {
							if (j === r || j === q) continue
							const k = Math.floor(zx * ex[j] + zy * ey[j] + gamma[j])
							px += k * ex[j]
							py += k * ey[j]
						}
						const ox = px + (kr - 1) * ex[r] + (kq - 1) * ex[q]
						const oy = py + (kr - 1) * ey[r] + (kq - 1) * ey[q]
						const cx = ox + 0.5 * (ex[r] + ex[q])
						const cy = oy + 0.5 * (ey[r] + ey[q])
						if ((cx - cX) ** 2 + (cy - cY) ** 2 > reachT * reachT) continue
						const v = [
							ox,
							oy,
							ox + ex[r],
							oy + ey[r],
							ox + ex[r] + ex[q],
							oy + ey[r] + ey[q],
							ox + ex[q],
							oy + ey[q],
						]
						const s: number[] = []
						let minX = Number.POSITIVE_INFINITY
						let maxX = Number.NEGATIVE_INFINITY
						let minY = Number.POSITIVE_INFINITY
						let maxY = Number.NEGATIVE_INFINITY
						for (let i = 0; i < 4; i++) {
							const [x, y] = toScreen(v[i * 2], v[i * 2 + 1])
							s.push(x, y)
							minX = Math.min(minX, x)
							maxX = Math.max(maxX, x)
							minY = Math.min(minY, y)
							maxY = Math.max(maxY, y)
						}
						if (maxX < -margin || minX > W + margin) continue
						if (maxY < -margin || minY > H + margin) continue
						const keys = [0, 1, 2, 3].map((i) => keyOf(v[i * 2], v[i * 2 + 1]))
						tiles.push({ v, s, r, q, kr, kq, type, cx, cy, keys })
					}
				}
			}
		}

		// Tiles meeting at each vertex
		const degree = new Map<number, number>()
		for (const t of tiles) {
			for (const k of t.keys) degree.set(k, (degree.get(k) ?? 0) + 1)
		}

		// --- Colour roles
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkGround = p.random(1) < 0.6
		const ground = darkGround ? sorted[0] : sorted[sorted.length - 1]
		let inks = p.shuffle(darkGround ? sorted.slice(1) : sorted.slice(0, -1))
		if (inks.length === 0) inks = [mix(ground, [255, 255, 255], 0.5)]
		const types = Math.floor(n / 2)

		let render: Render = p.random([
			"flat",
			"flat",
			"inset",
			"truchet",
			"truchet",
			"outline",
			"cubes",
		])
		if (render === "truchet" && scale < 22 * u) render = "flat"
		if (render === "outline" && scale < 12 * u) render = "inset"
		if (render === "cubes" && scale < 14 * u) render = "inset"
		// Dense fields read best with large-scale structure: rings or ribbons
		const scheme: Scheme = p.random(
			zoom === "dense"
				? ["rings", "rings", "noise", "ribbons", "ribbons"]
				: ["type", "type", "rings", "noise", "vertex", "ribbons"],
		)
		const ringWidth = p.random(1.2, 5) * (zoom === "dense" ? 2 : 1)
		const noiseDet = p.random(0.02, 0.08) * (zoom === "dense" ? 0.5 : 1)
		const ribbonFamilies = p
			.shuffle([...Array(n).keys()])
			.slice(0, p.random([1, 2, 2, 3]))
		const neutral = mix(ground, inks[0], darkGround ? 0.25 : 0.2)
		const continuous = zoom !== "dense" && p.random(1) < 0.35
		// Centre of the rings: the anchor
		const colorOf = (t: Tile): Rgb => {
			const m = inks.length
			if (scheme === "type") {
				if (types <= m) return inks[t.type % m]
				return gradientColor(inks, (t.type / types) * m, 1)
			}
			if (scheme === "rings") {
				const d = Math.hypot(t.cx - cX, t.cy - cY) / ringWidth
				return continuous
					? gradientColor(inks, d * 0.5, 1.6)
					: inks[Math.floor(d) % m]
			}
			if (scheme === "noise") {
				const v = p.noise(t.cx * noiseDet + 7, t.cy * noiseDet + 7) * m * 2.2
				return continuous
					? gradientColor(inks, v, 1.4)
					: inks[Math.floor(v) % m]
			}
			if (scheme === "vertex") {
				let hi = 0
				let lo = 99
				for (const k of t.keys) {
					const g = degree.get(k) ?? 0
					hi = Math.max(hi, g)
					lo = Math.min(lo, g)
				}
				return inks[(hi * 2 + lo) % m]
			}
			const inR = ribbonFamilies.indexOf(t.r)
			const inQ = ribbonFamilies.indexOf(t.q)
			if (inR >= 0 && inQ >= 0) return inks[(((t.kr + t.kq + 1) % m) + m) % m]
			if (inR >= 0) return inks[(((t.kr + inR * 3) % m) + m) % m]
			if (inQ >= 0) return inks[(((t.kq + inQ * 3) % m) + m) % m]
			return neutral
		}

		ctx.save()
		ctx.fillStyle = css(ground)
		ctx.fillRect(0, 0, W, H)
		ctx.lineJoin = "round"

		const quad = (s: number[]): void => {
			ctx.beginPath()
			ctx.moveTo(s[0], s[1])
			for (let i = 1; i < 4; i++) ctx.lineTo(s[i * 2], s[i * 2 + 1])
			ctx.closePath()
		}

		// Quad moved inward by g pixels: each side shifted along its normal, corners where
		// neighbouring shifted sides cross
		const inset = (s: number[], g: number): number[] | null => {
			const lines: number[][] = []
			for (let i = 0; i < 4; i++) {
				const x1 = s[i * 2]
				const y1 = s[i * 2 + 1]
				const x2 = s[((i + 1) % 4) * 2]
				const y2 = s[((i + 1) % 4) * 2 + 1]
				const len = Math.hypot(x2 - x1, y2 - y1) || 1
				// Inward normal of a counterclockwise quad (y down: clockwise on screen)
				const nx = -(y2 - y1) / len
				const ny = (x2 - x1) / len
				lines.push([x1 + nx * g, y1 + ny * g, x2 - x1, y2 - y1])
			}
			const out: number[] = []
			for (let i = 0; i < 4; i++) {
				const [ax, ay, adx, ady] = lines[(i + 3) % 4]
				const [bx, by, bdx, bdy] = lines[i]
				const den = adx * bdy - ady * bdx
				if (Math.abs(den) < 1e-9) return null
				const t = ((bx - ax) * bdy - (by - ay) * bdx) / den
				out.push(ax + adx * t, ay + ady * t)
			}
			// A side flipped direction: the inset is gone
			for (let i = 0; i < 4; i++) {
				const dx1 = s[((i + 1) % 4) * 2] - s[i * 2]
				const dy1 = s[((i + 1) % 4) * 2 + 1] - s[i * 2 + 1]
				const dx2 = out[((i + 1) % 4) * 2] - out[i * 2]
				const dy2 = out[((i + 1) % 4) * 2 + 1] - out[i * 2 + 1]
				if (dx1 * dx2 + dy1 * dy2 <= 0) return null
			}
			return out
		}

		// Orientation of the quads on screen, for the inward normal
		const orient = (s: number[]): number =>
			(s[2] - s[0]) * (s[7] - s[1]) - (s[3] - s[1]) * (s[6] - s[0]) > 0 ? 1 : -1

		if (render === "flat" || render === "cubes") {
			// No joints only when neighbouring tiles differ in colour anyway
			const bare = scheme === "type" && render === "cubes" && p.random(1) < 0.5
			const joint = bare
				? 0
				: p.random([0.6, 1.2, 2.2]) * u * Math.min(1, scale / (20 * u))
			// Faces of a surface stepping through n dimensions: each family gets a height
			const lift = p.random([1, 2, 3])
			const phase = p.random(p.TWO_PI)
			const hz: number[] = []
			for (let j = 0; j < n; j++) {
				hz.push(
					Math.cos((p.TWO_PI * j * lift) / n + phase) * p.random(0.8, 1.6),
				)
			}
			const la = p.random(p.TWO_PI)
			const lx = Math.cos(la) * 0.6
			const ly = Math.sin(la) * 0.6
			const lz = 0.8
			const strength = render === "cubes" ? 1 : p.random(1) < 0.3 ? 0.35 : 0
			for (const t of tiles) {
				let c = colorOf(t)
				if (strength > 0) {
					// Normal of the face spanned by the two lifted unit vectors
					const ax = ex[t.r]
					const ay = ey[t.r]
					const az = hz[t.r]
					const bx = ex[t.q]
					const by = ey[t.q]
					const bz = hz[t.q]
					let nx = ay * bz - az * by
					let ny = az * bx - ax * bz
					let nz = ax * by - ay * bx
					const len = Math.hypot(nx, ny, nz) || 1
					nx /= len
					ny /= len
					nz /= len
					if (nz < 0) {
						nx = -nx
						ny = -ny
						nz = -nz
					}
					const lit = Math.max(0, nx * lx + ny * ly + nz * lz)
					const k = 1 - strength + strength * (0.45 + lit * 0.75)
					c = [c[0] * k, c[1] * k, c[2] * k]
				}
				quad(t.s)
				ctx.fillStyle = css(c)
				ctx.fill()
				if (joint > 0) {
					ctx.strokeStyle = css(ground)
					ctx.lineWidth = joint
					ctx.stroke()
				} else {
					// Hairline in the tile's own colour hides the seams between tiles
					ctx.strokeStyle = css(c)
					ctx.lineWidth = 0.6
					ctx.stroke()
				}
			}
		} else if (render === "inset") {
			const gap = Math.max(0.6 * u, scale * p.random(0.03, 0.08))
			const levels: number = p.random([1, 2, 2, 3])
			const step = scale * p.random(0.07, 0.14)
			const alternate = p.random(1) < 0.5
			for (const t of tiles) {
				const c = colorOf(t)
				const o = orient(t.s)
				for (let l = 0; l < levels; l++) {
					const g = (gap / 2 + l * step) * o
					const s = inset(t.s, g)
					if (!s) break
					quad(s)
					const odd = l % 2 === 1
					ctx.fillStyle = css(
						odd
							? alternate
								? ground
								: mix(c, ground, 0.45)
							: l > 0
								? mix(c, [255, 255, 255], 0.12)
								: c,
					)
					ctx.fill()
				}
			}
		} else if (render === "outline") {
			const weight = p.random(0.8, 2.6) * u * Math.min(1.5, scale / (30 * u))
			const dots = p.random(1) < 0.5
			const fillFaint = p.random(1) < 0.4
			for (const t of tiles) {
				const c = colorOf(t)
				const s = inset(t.s, (weight * 0.5 + 0.5 * u) * orient(t.s))
				if (!s) continue
				quad(s)
				if (fillFaint) {
					ctx.fillStyle = css(mix(ground, c, 0.18))
					ctx.fill()
				}
				ctx.strokeStyle = css(c)
				ctx.lineWidth = weight
				ctx.stroke()
			}
			if (dots) {
				const accent = inks[inks.length - 1]
				ctx.fillStyle = css(accent)
				const drawn = new Set<number>()
				let best = 0
				for (const g of degree.values()) best = Math.max(best, g)
				for (const t of tiles) {
					for (let i = 0; i < 4; i++) {
						const k = t.keys[i]
						const g = degree.get(k) ?? 0
						if (drawn.has(k) || g < Math.max(4, best - 2)) continue
						drawn.add(k)
						ctx.beginPath()
						ctx.arc(
							t.s[i * 2],
							t.s[i * 2 + 1],
							weight * 1.6 + (g - 3) * 0.4 * u,
							0,
							p.TWO_PI,
						)
						ctx.fill()
					}
				}
			}
		} else {
			drawTruchet(ctx, tiles, toScreen, colorOf, ground, inks, scale, u, n)
		}
		ctx.restore()

		// Fine grain over the picture
		ctx.save()
		ctx.globalAlpha = 0.05
		for (let i = 0; i < (W * H) / 60; i++) {
			ctx.fillStyle = Math.random() < 0.5 ? "#000" : "#fff"
			ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1)
		}
		ctx.restore()
		context.canvas.dataset.done = "true"
	}

	// Truchet arcs: in every rhombus, two arcs around its acute corners (or, for squares,
	// either pair of corners) link the midpoints of the sides. Radii pair up around half a
	// side, so an arc ends where the neighbouring tile's arc starts and the arcs join into
	// closed curves. Union-find over the sides gives each curve its own colour.
	const drawTruchet = (
		ctx: CanvasRenderingContext2D,
		tiles: Tile[],
		toScreen: (x: number, y: number) => [number, number],
		colorOf: (t: Tile) => Rgb,
		ground: Rgb,
		inks: Rgb[],
		scale: number,
		u: number,
		n: number,
	): void => {
		const sideIds = new Map<string, number>()
		const parent: number[] = []
		const sideId = (a: number, b: number): number => {
			const k = a < b ? `${a}_${b}` : `${b}_${a}`
			let id = sideIds.get(k)
			if (id === undefined) {
				id = parent.length
				parent.push(id)
				sideIds.set(k, id)
			}
			return id
		}
		const find = (i: number): number => {
			while (parent[i] !== i) {
				parent[i] = parent[parent[i]]
				i = parent[i]
			}
			return i
		}
		// Corner pair of each tile: 0 = corners 0 and 2, 1 = corners 1 and 3
		const pairs = tiles.map((t) => {
			const d = t.q - t.r
			if (2 * d === n) return p.random(1) < 0.5 ? 0 : 1
			return 2 * d < n ? 0 : 1
		})
		tiles.forEach((t, i) => {
			const c0 = pairs[i]
			for (const c of [c0, c0 + 2]) {
				const a = sideId(t.keys[c], t.keys[(c + 1) % 4])
				const b = sideId(t.keys[c], t.keys[(c + 3) % 4])
				parent[find(a)] = find(b)
			}
		})

		const style = p.random(["band", "band", "lines", "groove"])
		const bandW = p.random(0.16, 0.42)
		const lineCount: number = p.random([2, 3, 4])
		const lineGap = p.random(0.06, 0.1)
		// Coloured tiles under the curves only when the tiles are big enough to stay calm
		const tileFill =
			scale > 35 * u ? p.random(["ground", "ground", "scheme"]) : "ground"
		const perCurve = tileFill === "ground" && p.random(1) < 0.75
		const single = tileFill === "ground" ? inks[0] : ground
		const curveColor = (root: number): Rgb => {
			if (!perCurve) return single
			const h = Math.imul(root ^ 0x5bd1e995, 0x27d4eb2d) >>> 0
			return inks[h % inks.length]
		}
		// Stroke list: [radius offset from half a side, width in tile units, colour role]
		const strokes: [number, number, "ink" | "groove"][] = []
		if (style === "band") strokes.push([0, bandW, "ink"])
		else if (style === "groove") {
			strokes.push([0, bandW, "ink"], [0, bandW * 0.28, "groove"])
		} else {
			for (let k = 0; k < lineCount; k++) {
				const off = (k - (lineCount - 1) / 2) * lineGap * 1.6
				strokes.push([off, lineGap * 0.55, "ink"])
				if (off !== 0) strokes.push([-off, lineGap * 0.55, "ink"])
			}
		}
		const grooveColor = tileFill === "ground" ? ground : inks[0]

		// Tiles first
		for (const t of tiles) {
			const base =
				tileFill === "ground" ? ground : mix(colorOf(t), ground, 0.15)
			ctx.beginPath()
			ctx.moveTo(t.s[0], t.s[1])
			for (let k = 1; k < 4; k++) ctx.lineTo(t.s[k * 2], t.s[k * 2 + 1])
			ctx.closePath()
			ctx.fillStyle = css(base)
			ctx.fill()
			ctx.strokeStyle = css(base)
			ctx.lineWidth = 0.6
			ctx.stroke()
		}

		// Then the arcs, one stroke layer at a time over every tile. Each arc runs a little
		// past the sides so that neighbouring arcs overlap instead of leaving a seam.
		type Arc = { ax: number; ay: number; a1: number; a2: number; ink: Rgb }
		const arcs: Arc[] = []
		tiles.forEach((t, i) => {
			const c0 = pairs[i]
			for (const c of [c0, c0 + 2]) {
				const ax = t.v[c * 2]
				const ay = t.v[c * 2 + 1]
				const bx = t.v[((c + 1) % 4) * 2]
				const by = t.v[((c + 1) % 4) * 2 + 1]
				const dx = t.v[((c + 3) % 4) * 2]
				const dy = t.v[((c + 3) % 4) * 2 + 1]
				const a1 = Math.atan2(by - ay, bx - ax)
				let a2 = Math.atan2(dy - ay, dx - ax)
				while (a2 - a1 > Math.PI) a2 -= p.TWO_PI
				while (a2 - a1 < -Math.PI) a2 += p.TWO_PI
				const root = find(sideId(t.keys[c], t.keys[(c + 1) % 4]))
				arcs.push({ ax, ay, a1, a2, ink: curveColor(root) })
			}
		})
		const seg = 14
		ctx.lineCap = "butt"
		for (const [off, w, role] of strokes) {
			const rad = 0.5 + off
			// Overlap of about a pixel past each side
			const extra = 1.2 / (scale * rad)
			ctx.lineWidth = Math.max(0.7 * u, w * scale)
			for (const arc of arcs) {
				const dir = arc.a2 > arc.a1 ? 1 : -1
				const a1 = arc.a1 - dir * extra
				const a2 = arc.a2 + dir * extra
				ctx.beginPath()
				for (let k = 0; k <= seg; k++) {
					const a = a1 + ((a2 - a1) * k) / seg
					const [x, y] = toScreen(
						arc.ax + rad * Math.cos(a),
						arc.ay + rad * Math.sin(a),
					)
					if (k === 0) ctx.moveTo(x, y)
					else ctx.lineTo(x, y)
				}
				ctx.strokeStyle = css(role === "ink" ? arc.ink : grooveColor)
				ctx.stroke()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_quasicrystal",
	})
}

new p5(sketch)
