import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { packDiscs } from "../../helpers/packedTree.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// A 2D soap foam. Bubbles are the cells of a power diagram (Voronoi cells weighted by the
// square of each bubble's radius) computed per pixel. The seeds start as packed discs whose
// size follows a field drawn per picture (noise, a linear or radial gradient, or froth around
// a few giant bubbles), then a few rounds on a coarse grid move each seed to the centroid of
// its cell and adjust its weight towards its target area, so the walls settle near 120
// degrees. A wetness field rounds the bubbles: the films are the cell cut by a disc and
// pulled back from its two nearest walls with a smooth minimum, so dry areas show thin
// walls with small concave Plateau borders at the junctions, and wet areas show round
// bubbles floating apart in the liquid. Each film has a thickness: a warped noise field,
// thinner at the top of the bubble where it drains and thicker at the rim. The thickness
// picks a color along the palette and an interference band brightness, with a black film
// where it is thinnest, screened over a dark background. Bright borders, a rim glow and a
// reflection of the light on each bubble finish it, with grain and a vignette.

type Mode = "noise" | "gradient" | "radial" | "giants"
type WetMode = "dry" | "drain" | "patches" | "raft" | "shore"
type Highlight = "spot" | "pane" | "crescent" | "arc"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let image: ImageData | null = null
	let step: (() => boolean) | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]
	const smin = (a: number, b: number, k: number): number => {
		const h = Math.max(k - Math.abs(a - b), 0) / k
		return Math.min(a, b) - h * h * k * 0.25
	}
	const smooth = (e0: number, e1: number, x: number): number => {
		const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
		return t * t * (3 - 2 * t)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const canvas = context.canvas
		canvas.dataset.done = "false"
		const W = canvas.width
		const H = canvas.height
		// Device pixels per unit of a 960-high picture
		const u = H / 960

		// Palette: a dark ground and the films' colors, brightened a little
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const groundDark = mix(darkest, BLACK, p.random(0.55, 0.85))
		const groundLit = mix(
			mix(darkest, sorted[Math.min(1, sorted.length - 1)], p.random(0.2, 0.6)),
			BLACK,
			p.random(0.2, 0.45),
		)
		const filmColors = p
			.shuffle(sorted.length > 2 ? sorted.slice(1) : sorted)
			.map((c: Rgb) => mix(c, WHITE, 0.12))
		const border = mix(lightest, WHITE, p.random(0.4, 0.8))
		const liquidTint = filmColors[p.floor(p.random(filmColors.length))]

		// Bubble size field
		const mode = p.random([
			"noise",
			"gradient",
			"radial",
			"giants",
			"noise",
			"gradient",
		] as Mode[])
		const rMin = p.random(5, 14) * u
		const rMax = Math.max(
			rMin * 2.5,
			p.random(40, mode === "giants" ? 60 : 150) * u,
		)
		const sx = p.random(1000)
		const sy = p.random(1000)
		const sizeDet = p.random(0.0006, 0.0022) / u
		const gAngle = p.random(Math.PI * 2)
		const gx = Math.cos(gAngle)
		const gy = Math.sin(gAngle)
		const cx0 = p.random(0.2, 0.8) * W
		const cy0 = p.random(0.2, 0.8) * H
		const radialIn = p.random(1) < 0.5
		const gamma = p.random(0.7, 2.6)
		const sizeAt = (x: number, y: number): number => {
			const n = simplexNoise(sx + x * sizeDet, sy + y * sizeDet) * 0.5 + 0.5
			let t = n
			if (mode === "gradient") {
				const proj = ((x - W / 2) * gx + (y - H / 2) * gy) / Math.hypot(W, H)
				t = Math.min(1, Math.max(0, proj * 1.6 + 0.5 + (n - 0.5) * 0.5))
			} else if (mode === "radial") {
				const d = Math.hypot(x - cx0, y - cy0) / (Math.hypot(W, H) * 0.6)
				t = Math.min(1, Math.max(0, (radialIn ? 1 - d : d) + (n - 0.5) * 0.4))
			} else if (mode === "giants") {
				t = n * 0.6
			}
			return rMin + (rMax - rMin) * t ** gamma
		}

		// Seeds: packed discs (diameter s), with a margin of foam outside the frame
		const margin = rMax * 1.5
		let tries = 0
		const giants = mode === "giants" ? p.floor(p.random(2, 7)) : 0
		const giantR = p.random(110, 230) * u
		const discs = packDiscs(70000, Math.max(rMax, giantR) * 2, () => {
			tries++
			if (tries <= giants * 40) {
				const r = giantR * p.random(0.55, 1)
				return {
					x: p.random(0.05, 0.95) * W,
					y: p.random(0.05, 0.95) * H,
					s: r * 2,
				}
			}
			const x = p.random(-margin, W + margin)
			const y = p.random(-margin, H + margin)
			return { x, y, s: sizeAt(x, y) * 2 }
		})
		const n = discs.length
		const sitesX = new Float64Array(n)
		const sitesY = new Float64Array(n)
		const weight = new Float64Array(n)
		const target = new Float64Array(n)
		const extent = new Float64Array(n)
		for (let i = 0; i < n; i++) {
			sitesX[i] = discs[i].x
			sitesY[i] = discs[i].y
			const r = discs[i].s * 0.5
			weight[i] = r * r
			target[i] = r * r
			extent[i] = r * 2.6
		}

		// Relaxation on a coarse grid: centroids and areas of the power cells
		const L = Math.max(2, Math.round(2 * u))
		const ox = -margin
		const oy = -margin
		const cw = Math.ceil((W + 2 * margin) / L)
		const ch = Math.ceil((H + 2 * margin) / L)
		const best = new Float64Array(cw * ch)
		const owner = new Int32Array(cw * ch)
		const area = new Float64Array(n)
		const sumX = new Float64Array(n)
		const sumY = new Float64Array(n)
		const far = new Float64Array(n)
		const rounds = p.floor(p.random(4, 8))
		const pass = (): void => {
			best.fill(Number.POSITIVE_INFINITY)
			owner.fill(-1)
			for (let i = 0; i < n; i++) {
				const e = extent[i]
				const x0 = Math.max(0, Math.floor((sitesX[i] - e - ox) / L))
				const x1 = Math.min(cw - 1, Math.ceil((sitesX[i] + e - ox) / L))
				const y0 = Math.max(0, Math.floor((sitesY[i] - e - oy) / L))
				const y1 = Math.min(ch - 1, Math.ceil((sitesY[i] + e - oy) / L))
				const w = weight[i]
				for (let gy2 = y0; gy2 <= y1; gy2++) {
					const dy = oy + (gy2 + 0.5) * L - sitesY[i]
					const row = gy2 * cw
					for (let gx2 = x0; gx2 <= x1; gx2++) {
						const dx = ox + (gx2 + 0.5) * L - sitesX[i]
						const pw = dx * dx + dy * dy - w
						if (pw < best[row + gx2]) {
							best[row + gx2] = pw
							owner[row + gx2] = i
						}
					}
				}
			}
			area.fill(0)
			sumX.fill(0)
			sumY.fill(0)
			far.fill(0)
			for (let gy2 = 0; gy2 < ch; gy2++) {
				const y = oy + (gy2 + 0.5) * L
				for (let gx2 = 0; gx2 < cw; gx2++) {
					const i = owner[gy2 * cw + gx2]
					if (i < 0) continue
					const x = ox + (gx2 + 0.5) * L
					area[i] += L * L
					sumX[i] += x
					sumY[i] += y
					const d2 = (x - sitesX[i]) ** 2 + (y - sitesY[i]) ** 2
					if (d2 > far[i]) far[i] = d2
				}
			}
			for (let i = 0; i < n; i++) {
				extent[i] = Math.max(Math.sqrt(far[i]) * 1.4 + 3 * L, rMin)
			}
		}
		const settle = p.random(0.4, 1)
		for (let r = 0; r < rounds; r++) {
			pass()
			let total = 0
			let totalTarget = 0
			for (let i = 0; i < n; i++) {
				total += area[i]
				totalTarget += target[i]
			}
			for (let i = 0; i < n; i++) {
				if (area[i] > 0) {
					sitesX[i] += (sumX[i] / (area[i] / (L * L)) - sitesX[i]) * settle
					sitesY[i] += (sumY[i] / (area[i] / (L * L)) - sitesY[i]) * settle
				}
				const want = (target[i] / totalTarget) * total
				weight[i] += ((want - area[i]) / Math.PI) * 0.7
			}
		}
		pass()
		const cellR = new Float64Array(n)
		for (let i = 0; i < n; i++) cellR[i] = Math.sqrt(area[i] / Math.PI)
		// Walls nearer than `cap` count in the shading. Each seed's box reaches that far into
		// its neighbours' cells, so the second and third nearest seeds are right there.
		const cap = new Float64Array(n)
		for (let i = 0; i < n; i++) cap[i] = cellR[i] * 0.4 + 6 * u
		const reach = (q: number, o: number): void => {
			if (q < 0 || o < 0 || q === o) return
			const e = Math.sqrt(far[q]) + cap[o] + 3 * L
			if (e > extent[q]) extent[q] = e
		}
		for (let gy2 = 0; gy2 < ch; gy2++) {
			for (let gx2 = 0; gx2 < cw; gx2++) {
				const k = gy2 * cw + gx2
				if (gx2 + 1 < cw) {
					reach(owner[k], owner[k + 1])
					reach(owner[k + 1], owner[k])
				}
				if (gy2 + 1 < ch) {
					reach(owner[k], owner[k + cw])
					reach(owner[k + cw], owner[k])
				}
			}
		}

		// Coarse fields: film thickness (warped noise) and wetness
		const F = 4
		const fw = Math.ceil(W / F) + 2
		const fh = Math.ceil(H / F) + 2
		const thick = new Float32Array(fw * fh)
		const wetF = new Float32Array(fw * fh)
		const tx = p.random(1000)
		const ty = p.random(1000)
		const thickDet = p.random(0.0008, 0.004) / u
		const warp = p.random(0, 3)
		// Films often settle in horizontal bands: the noise is stretched sideways
		const stretch = p.random(1) < 0.5 ? p.random(2, 5) : 1
		const wetMode = p.random([
			"dry",
			"drain",
			"patches",
			"raft",
			"shore",
			"drain",
			"dry",
		] as WetMode[])
		const wx = p.random(1000)
		const wy = p.random(1000)
		const wetDet = p.random(0.0008, 0.002) / u
		const dAngle =
			wetMode === "shore"
				? p.random(Math.PI * 2)
				: Math.PI / 2 + p.random(-0.6, 0.6)
		const dx0 = Math.cos(dAngle)
		const dy0 = Math.sin(dAngle)
		const wetBase = p.random(0, 0.25)
		for (let j = 0; j < fh; j++) {
			for (let i = 0; i < fw; i++) {
				const x = i * F
				const y = j * F
				const qx = simplexNoise(
					tx + (x * thickDet) / stretch,
					ty + y * thickDet,
				)
				const qy = simplexNoise(
					tx + 50 + (x * thickDet) / stretch,
					ty - 30 + y * thickDet,
				)
				const t =
					simplexNoise(
						tx + 200 + (x * thickDet) / stretch + qx * warp,
						ty + 100 + y * thickDet + qy * warp,
					) *
						0.7 +
					simplexNoise(
						tx + 400 + (x * thickDet * 3.1) / stretch,
						ty + y * thickDet * 3.1,
					) *
						0.3
				thick[j * fw + i] = t
				const nw = simplexNoise(wx + x * wetDet, wy + y * wetDet)
				let wet = wetBase
				if (wetMode === "drain") {
					const proj = ((x - W / 2) * dx0 + (y - H / 2) * dy0) / H
					wet = smooth(-0.1, 0.7, proj + nw * 0.25) * 1.25
				} else if (wetMode === "patches") {
					wet = smooth(0.0, 0.5, nw) * 1.3
				} else if (wetMode === "raft") {
					wet = 0.75 + nw * 0.35
				} else if (wetMode === "shore") {
					const proj = ((x - W / 2) * dx0 + (y - H / 2) * dy0) / H
					wet = smooth(-0.3, 0.5, proj + nw * 0.3) * 1.4
				} else {
					wet = wetBase * 0.5 + Math.max(0, nw) * 0.25
				}
				wetF[j * fw + i] = wet
			}
		}
		const sample = (field: Float32Array, x: number, y: number): number => {
			const fx = x / F
			const fy = y / F
			const i = Math.floor(fx)
			const j = Math.floor(fy)
			const a = fx - i
			const b = fy - j
			const k = j * fw + i
			return (
				(field[k] * (1 - a) + field[k + 1] * a) * (1 - b) +
				(field[k + fw] * (1 - a) + field[k + fw + 1] * a) * b
			)
		}

		// Film parameters
		const thickBase = p.random(0.15, 0.9)
		const thickAmp = p.random(0.3, 1.4)
		const drain = p.random(0.1, 0.7)
		const rimThick = p.random(0.2, 1)
		const bands = p.random(1, 3.2)
		const bandDepth = p.random(0.3, 0.75)
		const filmGain = p.random(0.65, 1)
		const span = filmColors.length * p.random(0.6, 1.5)
		const phase = new Float64Array(n)
		for (let i = 0; i < n; i++) phase[i] = p.random(-0.25, 0.25)
		const blackFilm = p.random(0.05, 0.25)
		const wallScale = p.random(0.5, 1.4)

		// Light
		const lAngle = -Math.PI / 2 + p.random(-1.3, 1.3)
		const lx = Math.cos(lAngle)
		const ly = Math.sin(lAngle)
		const lightX = W / 2 + lx * W * p.random(0.2, 0.6)
		const lightY = H / 2 + ly * H * p.random(0.3, 0.8)
		const lightR = Math.hypot(W, H) * p.random(0.5, 0.9)
		const highlight = p.random([
			"spot",
			"pane",
			"crescent",
			"arc",
		] as Highlight[])
		const highlightGain = p.random(0.5, 0.95)
		const secondary = p.random(1) < 0.6

		// Rows go in strips; each strip lists the seeds whose cells reach it
		const S = 64
		const strips = Math.ceil(H / S)
		const bySstrip: number[][] = Array.from({ length: strips }, () => [])
		for (let i = 0; i < n; i++) {
			if (area[i] <= 0) continue
			const e = extent[i]
			if (sitesX[i] + e < 0 || sitesX[i] - e > W) continue
			const s0 = Math.max(0, Math.floor((sitesY[i] - e) / S))
			const s1 = Math.min(strips - 1, Math.floor((sitesY[i] + e) / S))
			for (let s = s0; s <= s1; s++) bySstrip[s].push(i)
		}
		const p1 = new Float64Array(W * S)
		const i1 = new Int32Array(W * S)
		// Distances to the two nearest walls of each pixel's cell
		const a1 = new Float64Array(W * S)
		const a2 = new Float64Array(W * S)
		image = context.createImageData(W, H)
		const out = image.data
		let hash = (seed * 2654435761) >>> 0
		const grain = p.random(4, 10)
		const vignette = p.random(0.25, 0.5)

		const box = (
			i: number,
			y0: number,
			y1: number,
			visit: (k: number, pw: number) => void,
		): void => {
			const e = extent[i]
			const xa = Math.max(0, Math.floor(sitesX[i] - e))
			const xb = Math.min(W - 1, Math.ceil(sitesX[i] + e))
			const ya = Math.max(y0, Math.floor(sitesY[i] - e))
			const yb = Math.min(y1 - 1, Math.ceil(sitesY[i] + e))
			const w = weight[i]
			for (let y = ya; y <= yb; y++) {
				const dy = y + 0.5 - sitesY[i]
				const row = (y - y0) * W
				for (let x = xa; x <= xb; x++) {
					const dx = x + 0.5 - sitesX[i]
					visit(row + x, dx * dx + dy * dy - w)
				}
			}
		}

		const renderStrip = (s: number): void => {
			const y0 = s * S
			const y1 = Math.min(H, y0 + S)
			p1.fill(Number.POSITIVE_INFINITY)
			i1.fill(-1)
			a1.fill(Number.POSITIVE_INFINITY)
			a2.fill(Number.POSITIVE_INFINITY)
			// The cell of each pixel: the seed of least power distance
			for (const i of bySstrip[s]) {
				box(i, y0, y1, (k, pw) => {
					if (pw < p1[k]) {
						p1[k] = pw
						i1[k] = i
					}
				})
			}
			// The distance from a pixel to the boundary of its convex cell is the least
			// distance to the power bisectors with the other seeds
			for (const j of bySstrip[s]) {
				box(j, y0, y1, (k, pw) => {
					const i = i1[k]
					if (i === j || i < 0) return
					const d =
						(pw - p1[k]) /
						(2 * Math.hypot(sitesX[j] - sitesX[i], sitesY[j] - sitesY[i]))
					if (d < a2[k]) {
						if (d < a1[k]) {
							a2[k] = a1[k]
							a1[k] = d
						} else {
							a2[k] = d
						}
					}
				})
			}

			for (let y = y0; y < y1; y++) {
				const row = (y - y0) * W
				for (let x = 0; x < W; x++) {
					const k = row + x
					const px = x + 0.5
					const py = y + 0.5
					// Ground, lit from one side
					const lit = Math.exp(
						-((px - lightX) ** 2 + (py - lightY) ** 2) / (lightR * lightR),
					)
					let r = groundDark[0] + (groundLit[0] - groundDark[0]) * lit
					let g = groundDark[1] + (groundLit[1] - groundDark[1]) * lit
					let b = groundDark[2] + (groundLit[2] - groundDark[2]) * lit
					const wet = sample(wetF, px, py)
					const tn = sample(thick, px, py)
					const i = i1[k]
					let inside = -10 * u
					let ci = 0
					let dx = 0
					let dy = 0
					let dist = 1
					if (i >= 0) {
						ci = cellR[i]
						dx = px - sitesX[i]
						dy = py - sitesY[i]
						dist = Math.hypot(dx, dy) + 1e-6
						const halfWall = u * wallScale * (0.55 + 1.2 * wet)
						const k2 =
							u * 2.5 + Math.min(ci * (0.1 + 0.45 * wet), 28 * u * (0.3 + wet))
						const a = smin(
							Math.min(cap[i], a1[k]) - halfWall,
							Math.min(cap[i], a2[k]) - halfWall,
							k2,
						)
						const wc = Math.min(wet, 1.3)
						const disc =
							ci * (1.25 - 0.25 * Math.min(wc, 1)) -
							wc * Math.min(ci * 0.35, 22 * u) -
							dist
						inside = smin(a, disc, k2)
					}
					const cover = Math.min(1, Math.max(0, inside / 1.4 + 0.5))

					// Liquid and Plateau borders: bright at the films' edges
					let lr = r
					let lg = g
					let lb = b
					if (cover < 1) {
						const depth = Math.max(0, -inside)
						const body = 0.12 + 0.12 * tn
						lr += (liquidTint[0] - lr) * body
						lg += (liquidTint[1] - lg) * body
						lb += (liquidTint[2] - lb) * body
						const glow =
							Math.exp(-depth / (1.1 * u)) * 0.85 +
							Math.exp(-depth / (6 * u)) * 0.2
						const gl = Math.min(1, glow * (0.6 + 0.6 * lit))
						lr += (border[0] - lr) * gl
						lg += (border[1] - lg) * gl
						lb += (border[2] - lb) * gl
					}
					if (cover > 0 && i >= 0) {
						// Film thickness, in interference orders
						const ny = dy / (ci + 1)
						const rim = Math.exp(-Math.max(0, inside) / (ci * 0.14 + 2 * u))
						let t =
							thickBase +
							tn * thickAmp +
							phase[i] +
							ny * drain +
							rim * rimThick * 0.5
						if (t < 0) t = -t * 0.3
						const c = gradientColor(filmColors, t * span, 1)
						const band =
							1 - bandDepth * (0.5 + 0.5 * Math.cos(2 * Math.PI * t * bands))
						const black = smooth(0, blackFilm, t)
						const f = filmGain * band * black * (0.55 + 0.45 * lit)
						// Screen the film over the ground
						let fr = 255 - ((255 - r) * (255 - c[0] * f)) / 255
						let fg = 255 - ((255 - g) * (255 - c[1] * f)) / 255
						let fb = 255 - ((255 - b) * (255 - c[2] * f)) / 255
						// Rim glow
						const rg = rim * 0.3
						fr += (border[0] - fr) * rg
						fg += (border[1] - fg) * rg
						fb += (border[2] - fb) * rg
						// Reflection of the light
						let h = 0
						if (ci > 4 * u) {
							const fade = smooth(4 * u, 14 * u, ci)
							if (highlight === "crescent") {
								const facing = Math.max(0, (dx * lx + dy * ly) / dist)
								h =
									facing ** 6 *
									Math.exp(-Math.max(0, inside) / (ci * 0.07 + u)) *
									1.1
							} else if (highlight === "arc") {
								// A thin arc inside the rim, facing the light
								const facing = (dx * lx + dy * ly) / dist
								const ring = (dist / ci - 0.8) / 0.035
								h = Math.exp(-ring * ring) * smooth(0.55, 0.95, facing) * 0.9
							} else {
								const hx = px - (sitesX[i] + lx * ci * 0.5)
								const hy = py - (sitesY[i] + ly * ci * 0.5)
								// Long along the rim, short towards the center
								const along = (-hx * ly + hy * lx) / (ci * 0.22)
								const across = (hx * lx + hy * ly) / (ci * 0.1)
								if (highlight === "spot") {
									h = Math.exp(-(along * along + across * across) * 1.5)
								} else {
									// A soft rounded pane
									const q = Math.hypot(
										Math.max(0, Math.abs(along) - 0.5),
										Math.max(0, Math.abs(across) - 0.5),
									)
									h = (1 - smooth(0.1, 0.5, q)) * 0.7
								}
							}
							if (secondary) {
								const sx2 = px - (sitesX[i] - lx * ci * 0.62)
								const sy2 = py - (sitesY[i] - ly * ci * 0.62)
								h +=
									Math.exp(-(sx2 * sx2 + sy2 * sy2) / (ci * ci * 0.006)) * 0.45
							}
							h *= fade * highlightGain
						}
						fr += (255 - fr) * Math.min(1, h)
						fg += (255 - fg) * Math.min(1, h)
						fb += (255 - fb) * Math.min(1, h)
						r = lr + (fr - lr) * cover
						g = lg + (fg - lg) * cover
						b = lb + (fb - lb) * cover
					} else {
						r = lr
						g = lg
						b = lb
					}

					// Vignette and grain
					const vx = px / W - 0.5
					const vy = py / H - 0.5
					const v = 1 - vignette * smooth(0.12, 0.55, vx * vx + vy * vy)
					hash = (hash * 1664525 + 1013904223) >>> 0
					const gn = (hash / 4294967296 - 0.5) * grain
					const o = (y * W + x) * 4
					out[o] = r * v + gn
					out[o + 1] = g * v + gn
					out[o + 2] = b * v + gn
					out[o + 3] = 255
				}
			}
		}

		let next = 0
		step = (): boolean => {
			const start = performance.now()
			while (next < strips && performance.now() - start < 40) {
				renderStrip(next)
				next++
			}
			if (image) {
				context.save()
				context.setTransform(1, 0, 0, 1, 0, 0)
				context.putImageData(image, 0, 0)
				context.restore()
			}
			return next >= strips
		}
		p.loop()
	}

	p.draw = (): void => {
		if (!step) return
		if (step()) {
			step = null
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_foam",
	})
}

new p5(sketch)
