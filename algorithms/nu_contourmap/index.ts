import p5 from "p5"
import { HeightField } from "../../helpers/heightField.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	mixRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// A topographic map of nowhere, filling the canvas edge to edge. A noise field whose
// character is drawn anew each time (scale, stretch, warp, smooth, ridged, billowed or
// terraced, how much of it lies under the sea) is printed in the language of a map:
// hypsometric tints, smooth or banded and sometimes cycling, hill shading from a random
// light, contour lines at a random interval with or without index contours, hachures on
// the steep slopes in any amount from none to dense, dashed soundings under the sea, water
// lines rippling off the coast, and sometimes lakes and rivers. Then the paper ages:
// fibers, foxing, stains, folds and a darkened edge. Drawn in a space 960 units high, over
// several frames.

// Grid cell of the height field, in units
const CELL = 3
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Task = () => void

// Marching-squares edges for each corner case: pairs of edges (0 top, 1 right, 2 bottom,
// 3 left) joined by a segment
const CASES: number[][] = [
	[],
	[3, 2],
	[2, 1],
	[3, 1],
	[0, 1],
	[3, 0, 2, 1],
	[0, 2],
	[3, 0],
	[3, 0],
	[0, 2],
	[0, 1, 3, 2],
	[0, 1],
	[3, 1],
	[2, 1],
	[3, 2],
	[],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let unit = 1
	let tasks: Task[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const blueness = (c: Rgb): number => c[2] - (c[0] + c[1]) * 0.5

	// Segments of the level line of a grid field, as x1, y1, x2, y2 in units
	const march = (
		field: Float32Array,
		cols: number,
		rows: number,
		level: number,
	): number[] => {
		const out: number[] = []
		const edge = (
			e: number,
			i: number,
			j: number,
			a: number,
			b: number,
			c: number,
			d: number,
		): void => {
			if (e === 0) out.push((i + (level - a) / (b - a)) * CELL, j * CELL)
			else if (e === 1)
				out.push((i + 1) * CELL, (j + (level - b) / (c - b)) * CELL)
			else if (e === 2)
				out.push((i + (level - d) / (c - d)) * CELL, (j + 1) * CELL)
			else out.push(i * CELL, (j + (level - a) / (d - a)) * CELL)
		}
		for (let j = 0; j < rows - 1; j++) {
			for (let i = 0; i < cols - 1; i++) {
				const a = field[j * cols + i]
				const b = field[j * cols + i + 1]
				const c = field[(j + 1) * cols + i + 1]
				const d = field[(j + 1) * cols + i]
				const idx =
					(a > level ? 8 : 0) |
					(b > level ? 4 : 0) |
					(c > level ? 2 : 0) |
					(d > level ? 1 : 0)
				const list = CASES[idx]
				for (const e of list) edge(e, i, j, a, b, c, d)
			}
		}
		return out
	}

	const strokeSegments = (segs: number[]): void => {
		context.beginPath()
		for (let k = 0; k < segs.length; k += 4) {
			context.moveTo(segs[k], segs[k + 1])
			context.lineTo(segs[k + 2], segs[k + 3])
		}
		context.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 960
		const w = p.width / unit
		const h = 960
		tasks = []

		// Roles: paper the lightest, ink the darkest, sea the bluest of the rest
		const rgb = toRgb(p, colors).sort((a, b) => luminance(b) - luminance(a))
		const paperBase = rgb[0]
		const ink = mixRgb(rgb[rgb.length - 1], [30, 20, 12], 0.2)
		const rest = rgb.slice(1, -1)
		let sea: Rgb = [120, 160, 175]
		if (rest.length > 0) {
			const bluest = [...rest].sort((a, b) => blueness(b) - blueness(a))[0]
			sea = bluest
			rest.splice(rest.indexOf(bluest), 1)
		}
		const lands = rest.length >= 2 ? rest : [[190, 200, 150] as Rgb, ...rest]
		// The paper yellows a little differently each time
		const paper = mixRgb(paperBase, [214, 190, 140], p.random(0.05, 0.3))

		// Tint ramp: a shuffled pick of the land colors, faded toward the paper by a random
		// amount (nearly blank paper at one end); smooth or banded on the contours, and
		// sometimes running up and down several times between the sea and the summits
		const pool = p.shuffle([...lands]) as Rgb[]
		const stopCount = Math.max(
			1,
			Math.min(pool.length, p.floor(p.random(1, pool.length + 1))),
		)
		const fade = p.random(1) < 0.15 ? p.random(0.7, 0.9) : p.random(0.1, 0.45)
		const landStops = pool
			.slice(0, stopCount)
			.map((c) => mixRgb(c, paper, fade))
		if (p.random(1) < 0.6) landStops.push(mixRgb(paper, [255, 255, 255], 0.3))
		if (landStops.length < 2) landStops.unshift(mixRgb(paper, ink, 0.08))
		const cycles = p.random(1) < 0.25 ? p.floor(p.random(2, 5)) : 1
		const banded = p.random(1) < 0.4
		const landColor = (t: number): Rgb => {
			let u = Math.max(0, Math.min(1, t)) * cycles
			const n = Math.floor(u)
			u -= n
			if (n % 2 === 1) u = 1 - u
			const v = Math.min(0.9999, u) * (landStops.length - 1)
			const k = Math.floor(v)
			return mixRgb(landStops[k], landStops[k + 1], v - k)
		}
		const seaNear = mixRgb(sea, paper, p.random(0.3, 0.65))
		const seaFar = mixRgb(sea, ink, p.random(0, 0.2))

		const cols = Math.ceil(w / CELL) + 2
		const rows = Math.ceil(h / CELL) + 2
		const field = new Float32Array(cols * rows)
		let seaLevel = 0
		let hasSea = false
		let hf: HeightField | null = null
		const distance = new Float32Array(cols * rows)
		const filled = new Float32Array(cols * rows)
		const lakeDepth = new Float32Array(cols * rows)
		const lakeLevel = 0.02
		// Lakes and rivers come together, about half the time
		const water = p.random(1) < 0.5

		// Terrain: fractal noise, stretched along a random direction, warped, mixed with a
		// ridged or billowed layer, maybe tilted or domed, maybe terraced, then curved
		const ox = p.random(1000)
		const oy = p.random(1000)
		const scale = 0.0035 * 2 ** p.random(-2.2, 0.8)
		const octaves = p.floor(p.random(3, 8))
		const gain = p.random(0.38, 0.62)
		const stretch = p.random(1) < 0.45 ? p.random(1.5, 4.5) : 1
		const stretchAngle = p.random(p.TWO_PI)
		const sa = Math.cos(stretchAngle)
		const sb = Math.sin(stretchAngle)
		const warp =
			p.random(1) < 0.2
				? p.random(0, 20)
				: p.random(30, 380) * (0.0035 / scale) ** 0.5
		const warpScale = p.random(0.5, 1.6)
		const layer = p.floor(p.random(3)) // 0 smooth, 1 ridged, 2 billowed
		const layerMix = layer === 0 ? 0 : p.random(0.35, 1)
		const shape = p.floor(p.random(4))
		const shapeAngle = p.random(p.TWO_PI)
		const shapeAmount = p.random(0.3, 1)
		const cx = w * p.random(0.2, 0.8)
		const cy = h * p.random(0.2, 0.8)
		const terraces = p.random(1) < 0.25 ? p.floor(p.random(4, 12)) : 0
		const terraceSharpness = p.random(2, 6)
		const gamma = 2 ** p.random(-0.8, 1)
		const fbm = (
			x: number,
			y: number,
			oct: number,
			z: number,
			f0: number,
		): number => {
			let v = 0
			let a = 1
			let f = f0
			let norm = 0
			for (let o = 0; o < oct; o++) {
				v += simplexNoise(ox + x * f, oy + y * f, z + o * 3.1) * a
				norm += a
				a *= gain
				f *= 2.03
			}
			return v / norm
		}
		for (let j0 = 0; j0 < rows; j0 += 24) {
			tasks.push(() => {
				for (let j = j0; j < Math.min(rows, j0 + 24); j++) {
					for (let i = 0; i < cols; i++) {
						const x0 = i * CELL
						const y0 = j * CELL
						// Squeezed across the stretch direction
						const along = x0 * sa + y0 * sb
						const across = -x0 * sb + y0 * sa
						const x = along / stretch
						const y = across
						const qx = fbm(x, y, 3, 11, scale * warpScale)
						const qy = fbm(x, y, 3, 23, scale * warpScale)
						const wx = x + qx * warp
						const wy = y + qy * warp
						let v = fbm(wx, wy, octaves, 0, scale)
						if (layer === 1) {
							const r =
								1 - Math.abs(fbm(wx * 1.3, wy * 1.3, octaves, 40, scale))
							v = v * (1 - layerMix) + (r * r - 0.5) * layerMix
						} else if (layer === 2) {
							const b = Math.abs(fbm(wx * 1.1, wy * 1.1, octaves, 40, scale))
							v = v * (1 - layerMix) + (b - 0.25) * 2 * layerMix
						}
						if (shape === 1) {
							const d = Math.hypot((x0 - cx) / w, (y0 - cy) / h)
							v -= d * shapeAmount * 1.2
						} else if (shape === 2) {
							const t =
								((x0 - w / 2) * Math.cos(shapeAngle) +
									(y0 - h / 2) * Math.sin(shapeAngle)) /
								w
							v += t * shapeAmount
						}
						field[j * cols + i] = v
					}
				}
			})
		}
		tasks.push(() => {
			let lo = Number.POSITIVE_INFINITY
			let hi = Number.NEGATIVE_INFINITY
			for (const v of field) {
				lo = Math.min(lo, v)
				hi = Math.max(hi, v)
			}
			for (let k = 0; k < field.length; k++) {
				let v = (field[k] - lo) / (hi - lo)
				if (terraces > 0) {
					const s = v * terraces
					const n = Math.floor(s)
					const f = s - n
					// A steep riser between flat treads
					const e =
						f ** terraceSharpness /
						(f ** terraceSharpness + (1 - f) ** terraceSharpness)
					v = (n + e) / terraces
				}
				field[k] = v ** gamma
			}
			// The sea covers anything from nothing to most of the field
			hasSea = p.random(1) < 0.8
			if (hasSea) {
				const sorted = Float32Array.from(field).sort()
				seaLevel = sorted[Math.floor(sorted.length * p.random(0.05, 0.75))]
			}
			hf = new HeightField(
				w,
				h,
				CELL,
				(x, y) => field[Math.round(y / CELL) * cols + Math.round(x / CELL)],
			)
			// Depressions filled up to their spill point (priority flood from the sea and the
			// edges), so that water can always run down to the sea; what is filled is a lake
			{
				const total = cols * rows
				const heapIdx = new Int32Array(total)
				const heapVal = new Float32Array(total)
				let size = 0
				const done = new Uint8Array(total)
				const push = (i: number, v: number): void => {
					let k = size++
					while (k > 0) {
						const parent = (k - 1) >> 1
						if (heapVal[parent] <= v) break
						heapIdx[k] = heapIdx[parent]
						heapVal[k] = heapVal[parent]
						k = parent
					}
					heapIdx[k] = i
					heapVal[k] = v
				}
				const pop = (): number => {
					const top = heapIdx[0]
					size--
					const li = heapIdx[size]
					const lv = heapVal[size]
					let k = 0
					for (;;) {
						let c = 2 * k + 1
						if (c >= size) break
						if (c + 1 < size && heapVal[c + 1] < heapVal[c]) c++
						if (heapVal[c] >= lv) break
						heapIdx[k] = heapIdx[c]
						heapVal[k] = heapVal[c]
						k = c
					}
					heapIdx[k] = li
					heapVal[k] = lv
					return top
				}
				for (let j = 0; j < rows; j++) {
					for (let i = 0; i < cols; i++) {
						const k = j * cols + i
						if (
							(hasSea && field[k] < seaLevel) ||
							i === 0 ||
							j === 0 ||
							i === cols - 1 ||
							j === rows - 1
						) {
							filled[k] = field[k]
							done[k] = 1
							push(k, field[k])
						}
					}
				}
				while (size > 0) {
					const k = pop()
					const i = k % cols
					const j = (k - i) / cols
					for (let dj = -1; dj <= 1; dj++) {
						for (let di = -1; di <= 1; di++) {
							const ni = i + di
							const nj = j + dj
							if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue
							const nk = nj * cols + ni
							if (done[nk]) continue
							done[nk] = 1
							filled[nk] = Math.max(field[nk], filled[k] + 1e-6)
							push(nk, filled[nk])
						}
					}
				}
				for (let k = 0; k < total; k++) {
					lakeDepth[k] =
						water && field[k] >= seaLevel ? filled[k] - field[k] : 0
				}
			}
			if (!hasSea) return
			// Distance to land in cells: two chamfer passes, then a blur
			for (let k = 0; k < field.length; k++)
				distance[k] = field[k] >= seaLevel ? 0 : 1e9
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const k = j * cols + i
					let d = distance[k]
					if (i > 0) d = Math.min(d, distance[k - 1] + 1)
					if (j > 0) d = Math.min(d, distance[k - cols] + 1)
					if (i > 0 && j > 0)
						d = Math.min(d, distance[k - cols - 1] + Math.SQRT2)
					if (i < cols - 1 && j > 0)
						d = Math.min(d, distance[k - cols + 1] + Math.SQRT2)
					distance[k] = d
				}
			}
			for (let j = rows - 1; j >= 0; j--) {
				for (let i = cols - 1; i >= 0; i--) {
					const k = j * cols + i
					let d = distance[k]
					if (i < cols - 1) d = Math.min(d, distance[k + 1] + 1)
					if (j < rows - 1) d = Math.min(d, distance[k + cols] + 1)
					if (i < cols - 1 && j < rows - 1)
						d = Math.min(d, distance[k + cols + 1] + Math.SQRT2)
					if (i > 0 && j < rows - 1)
						d = Math.min(d, distance[k + cols - 1] + Math.SQRT2)
					distance[k] = d
				}
			}
			const tmp = new Float32Array(distance.length)
			for (let pass = 0; pass < 2; pass++) {
				for (let j = 1; j < rows - 1; j++) {
					for (let i = 1; i < cols - 1; i++) {
						const k = j * cols + i
						if (distance[k] === 0) {
							tmp[k] = 0
							continue
						}
						tmp[k] =
							(distance[k] * 4 +
								distance[k - 1] +
								distance[k + 1] +
								distance[k - cols] +
								distance[k + cols]) /
							8
					}
				}
				for (let j = 1; j < rows - 1; j++) {
					for (let i = 1; i < cols - 1; i++) {
						const k = j * cols + i
						distance[k] = tmp[k]
					}
				}
			}
		})

		// Contour interval, shared by the banded tints and the contour lines
		const steps = p.floor(8 * 2 ** p.random(0, 3))
		const indexEvery = p.random([0, 4, 5, 5, 10]) as number
		const lineWeight = p.random(0.6, 1.5)

		// Paper, tints and hill shading
		tasks.push(() => {
			context.fillStyle = rgbaString(paper)
			context.fillRect(0, 0, w, h)
			const img = document.createElement("canvas")
			img.width = cols
			img.height = rows
			const ictx = img.getContext("2d")
			if (!ictx) return
			const data = ictx.createImageData(cols, rows)
			const relief =
				p.random(1) < 0.15 ? 0 : p.random(40, 240) * (scale / 0.0035) ** -0.3
			const light = p.random(p.TWO_PI)
			const lx = Math.cos(light)
			const ly = Math.sin(light)
			const seaDepth = p.random(15, 80)
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const k = j * cols + i
					const v = field[k]
					const gx =
						(field[j * cols + Math.min(cols - 1, i + 1)] -
							field[j * cols + Math.max(0, i - 1)]) /
						(2 * CELL)
					const gy =
						(field[Math.min(rows - 1, j + 1) * cols + i] -
							field[Math.max(0, j - 1) * cols + i]) /
						(2 * CELL)
					let c: Rgb
					if (lakeDepth[k] > lakeLevel) {
						c = mixRgb(seaNear, seaFar, Math.min(0.5, lakeDepth[k] * 8))
					} else if (!hasSea || v >= seaLevel) {
						let t = (v - seaLevel) / (1 - seaLevel)
						if (banded) t = Math.floor(t * steps) / (steps - 1)
						c = landColor(t)
						const shade = Math.max(
							-1,
							Math.min(1, -(gx * lx + gy * ly) * relief),
						)
						c =
							shade < 0
								? mixRgb(c, ink, -shade * 0.35)
								: mixRgb(c, paper, shade * 0.5)
					} else {
						const t = Math.min(1, distance[k] / seaDepth)
						c = mixRgb(seaNear, seaFar, t ** 0.7 * 0.6)
					}
					data.data[k * 4] = c[0]
					data.data[k * 4 + 1] = c[1]
					data.data[k * 4 + 2] = c[2]
					data.data[k * 4 + 3] = 255
				}
			}
			ictx.putImageData(data, 0, 0)
			context.imageSmoothingEnabled = true
			context.drawImage(img, -CELL / 2, -CELL / 2, cols * CELL, rows * CELL)
			// A faint mottling of the printed color
			for (let k = 0; k < (w * h) / 60; k++) {
				context.fillStyle = rgbaString(
					p.random(1) < 0.5 ? paper : ink,
					p.random(6, 18),
				)
				context.fillRect(
					p.random(w),
					p.random(h),
					p.random(0.5, 2),
					p.random(0.5, 2),
				)
			}
		})

		// Soundings: depth contours under the sea, dashed
		if (p.random(1) < 0.4) {
			tasks.push(() => {
				if (!hasSea || seaLevel <= 0) return
				const count = p.floor(p.random(3, 12))
				context.strokeStyle = rgbaString(mixRgb(sea, ink, 0.6), 90)
				context.lineWidth = 0.45 * lineWeight
				context.setLineDash([p.random(1, 5), p.random(1.5, 4)])
				for (let k = 1; k <= count; k++)
					strokeSegments(march(field, cols, rows, (seaLevel * k) / (count + 1)))
				context.setLineDash([])
			})
		}

		// Water lines around the coast
		const ripples = p.random(1) < 0.2 ? 0 : p.floor(p.random(3, 20))
		tasks.push(() => {
			if (!hasSea) return
			context.lineCap = "round"
			const gap = p.random(0.7, 1.8)
			const growth = p.random(0, 0.25)
			for (let k = 0; k < ripples; k++) {
				const d = 1.1 + k * gap + k * k * growth
				context.strokeStyle = rgbaString(
					mixRgb(sea, ink, 0.5),
					p.lerp(150, 25, k / ripples),
				)
				context.lineWidth = p.lerp(0.7, 0.4, k / ripples)
				strokeSegments(march(distance, cols, rows, d))
			}
		})

		// Hachures on the steep slopes, darker on the shaded sides: none, a few or many
		const hachure = p.random(1) < 0.3 ? 0 : p.random(0.2, 1)
		tasks.push(() => {
			const field2 = hf
			if (!field2 || hachure === 0) return
			const cand: number[] = []
			const slopes: number[] = []
			const step = p.random(2.6, 4.5)
			const lenScale = p.random(0.6, 1.8)
			for (let y = 0; y < h; y += step) {
				for (let x = 0; x < w; x += step) {
					const xx = x + p.random(-0.4, 0.4) * step
					const yy = y + p.random(-0.4, 0.4) * step
					const [v, dx, dy] = field2.sample(xx, yy)
					if (hasSea && v < seaLevel) continue
					const s = Math.hypot(dx, dy) / CELL
					cand.push(xx, yy, dx, dy, s)
					slopes.push(s)
				}
			}
			if (slopes.length === 0) return
			slopes.sort((a, b) => a - b)
			const q = slopes[Math.floor(slopes.length * (1 - hachure * 0.75))]
			const buckets: number[][] = [[], [], [], []]
			for (let k = 0; k < cand.length; k += 5) {
				const s = cand[k + 4]
				if (s < q) continue
				const n = Math.hypot(cand[k + 2], cand[k + 3]) || 1
				const ux = -cand[k + 2] / n
				const uy = -cand[k + 3] / n
				const strength = Math.min(1, (s - q) / (q * 1.5))
				const len = (1.5 + strength * 4.5) * lenScale
				const facing = (ux + uy) * Math.SQRT1_2
				const b = Math.min(
					3,
					Math.max(0, Math.floor((facing * 0.5 + 0.5) * 2 + strength * 2)),
				)
				const x = cand[k]
				const y = cand[k + 1]
				buckets[b].push(x - ux * len * 0.5, y - uy * len * 0.5)
				buckets[b].push(x + ux * len * 0.5, y + uy * len * 0.5)
			}
			context.lineCap = "round"
			for (let b = 0; b < 4; b++) {
				context.strokeStyle = rgbaString(ink, 40 + b * 35)
				context.lineWidth = 0.35 + b * 0.12
				strokeSegments(buckets[b])
			}
		})

		// Contour lines, in bands of levels
		const contourInk = mixRgb(ink, lands[lands.length - 1], p.random(0.1, 0.5))
		const contourAlpha = p.random(90, 160)
		for (let k0 = 1; k0 < steps; k0 += 8) {
			tasks.push(() => {
				context.lineCap = "round"
				for (let k = k0; k < Math.min(steps, k0 + 8); k++) {
					const level = seaLevel + ((1 - seaLevel) * k) / steps
					const index = indexEvery > 0 && k % indexEvery === 0
					context.strokeStyle = rgbaString(
						contourInk,
						index ? 210 : contourAlpha,
					)
					context.lineWidth = (index ? 1.05 : 0.5) * lineWeight
					strokeSegments(march(filled, cols, rows, level))
				}
			})
		}

		// Rivers: from high sources, from cell to lowest neighbor over the filled terrain,
		// down to a lake or the sea; a river ends where it meets another
		tasks.push(() => {
			if (!water) return
			const occ = new Uint8Array(cols * rows)
			const sources: number[] = []
			const wanted = Math.floor((w / 960) * p.random(10, 120))
			for (let tries = 0; tries < 20000 && sources.length < wanted; tries++) {
				const i = p.floor(p.random(2, cols - 2))
				const j = p.floor(p.random(2, rows - 2))
				const k = j * cols + i
				if (field[k] < seaLevel + (1 - seaLevel) * p.random(0.12, 0.5)) continue
				if (
					sources.some(
						(o) =>
							Math.hypot((o % cols) - i, Math.floor(o / cols) - j) < 28 / CELL,
					)
				)
					continue
				sources.push(k)
			}
			const river = mixRgb(sea, ink, 0.55)
			context.lineCap = "round"
			context.lineJoin = "round"
			context.strokeStyle = rgbaString(river, 225)
			const lengths = new Uint16Array(cols * rows)
			for (const src of sources) {
				const cells: number[] = [src]
				let k = src
				for (let step = 0; step < 4000; step++) {
					if (hasSea && field[k] < seaLevel) break
					const i = k % cols
					const j = (k - i) / cols
					let best = -1
					let bestV = filled[k]
					for (let dj = -1; dj <= 1; dj++) {
						for (let di = -1; di <= 1; di++) {
							const ni = i + di
							const nj = j + dj
							if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue
							const nk = nj * cols + ni
							if (filled[nk] < bestV) {
								bestV = filled[nk]
								best = nk
							}
						}
					}
					if (best < 0) break
					k = best
					cells.push(k)
					// A river ends at a lake shore, where the filled terrain turns flat
					if (occ[k] || lakeDepth[k] > lakeLevel) break
				}
				if (cells.length < 8) continue
				const start = lengths[src]
				cells.forEach((c, n) => {
					occ[c] = 1
					lengths[c] = Math.max(lengths[c], start + n)
				})
				// Cell centers, jittered and smoothed twice
				let pts: number[] = []
				for (const c of cells) {
					const i = c % cols
					const j = (c - i) / cols
					pts.push(
						i * CELL + simplexNoise(i * 0.3, j * 0.3, 7) * CELL * 0.6,
						j * CELL + simplexNoise(i * 0.3, j * 0.3, 9) * CELL * 0.6,
					)
				}
				for (let pass = 0; pass < 3; pass++) {
					const next: number[] = [pts[0], pts[1]]
					for (let q = 0; q < pts.length - 2; q += 2) {
						next.push(
							pts[q] * 0.75 + pts[q + 2] * 0.25,
							pts[q + 1] * 0.75 + pts[q + 3] * 0.25,
							pts[q] * 0.25 + pts[q + 2] * 0.75,
							pts[q + 1] * 0.25 + pts[q + 3] * 0.75,
						)
					}
					next.push(pts[pts.length - 2], pts[pts.length - 1])
					pts = next
				}
				// Wider downstream, in short runs of one width
				const chunk = 12
				const perCell = (cells.length - 1) / (pts.length / 2 - 1)
				for (let q = 0; q < pts.length - 2; q += chunk) {
					const along = start + (q / 2) * perCell
					context.lineWidth = Math.min(2.6, 0.7 + along * 0.03)
					context.beginPath()
					context.moveTo(pts[q], pts[q + 1])
					for (let m = q + 2; m <= Math.min(pts.length - 2, q + chunk); m += 2)
						context.lineTo(pts[m], pts[m + 1])
					context.stroke()
				}
			}
			// Lake shores
			context.lineWidth = 0.9
			context.strokeStyle = rgbaString(ink, 200)
			strokeSegments(march(lakeDepth, cols, rows, lakeLevel))
		})

		// Coastline
		tasks.push(() => {
			if (!hasSea) return
			const segs = march(field, cols, rows, seaLevel)
			context.lineCap = "round"
			context.strokeStyle = rgbaString(mixRgb(sea, paper, 0.2), 120)
			context.lineWidth = 4
			strokeSegments(segs)
			context.strokeStyle = rgbaString(ink, 235)
			context.lineWidth = 1.3 * lineWeight
			strokeSegments(segs)
		})

		// Aging: fibers, foxing, stains, folds and a darker edge
		tasks.push(() => {
			const brown: Rgb = mixRgb([120, 80, 35], ink, 0.2)
			for (let k = 0; k < (w * h) / 40; k++) {
				const x = p.random(w)
				const y = p.random(h)
				const a = p.random(p.TWO_PI)
				const l = p.random(1, 4)
				context.strokeStyle = rgbaString(
					p.random(1) < 0.6 ? brown : [255, 250, 235],
					p.random(5, 20),
				)
				context.lineWidth = p.random(0.3, 0.7)
				context.beginPath()
				context.moveTo(x, y)
				context.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
				context.stroke()
			}
			context.globalCompositeOperation = "multiply"
			const stains = p.floor(p.random(0, 7))
			for (let k = 0; k < stains; k++) {
				const x = p.random(w)
				const y = p.random(h)
				const r = p.random(60, 320)
				const grad = context.createRadialGradient(x, y, r * 0.2, x, y, r)
				const a = p.random(10, 35)
				grad.addColorStop(0, rgbaString(mixRgb(brown, paper, 0.6), a * 0.4))
				grad.addColorStop(0.85, rgbaString(mixRgb(brown, paper, 0.5), a))
				grad.addColorStop(1, rgbaString(brown, 0))
				context.fillStyle = grad
				context.fillRect(x - r, y - r, r * 2, r * 2)
			}
			const foxing = p.floor(p.random(10, 90))
			for (let k = 0; k < foxing; k++) {
				const x = p.random(w)
				const y = p.random(h)
				const r = p.random(1, 6) * p.random(0.5, 1)
				const grad = context.createRadialGradient(x, y, 0, x, y, r)
				grad.addColorStop(0, rgbaString(brown, p.random(40, 110)))
				grad.addColorStop(1, rgbaString(brown, 0))
				context.fillStyle = grad
				context.fillRect(x - r, y - r, r * 2, r * 2)
			}
			const vignette = context.createRadialGradient(
				w / 2,
				h / 2,
				Math.min(w, h) * 0.35,
				w / 2,
				h / 2,
				Math.hypot(w, h) * 0.6,
			)
			vignette.addColorStop(0, rgbaString(brown, 0))
			vignette.addColorStop(1, rgbaString(brown, p.random(30, 120)))
			context.fillStyle = vignette
			context.fillRect(0, 0, w, h)
			context.globalCompositeOperation = "source-over"
			// Folds: a dark crease with a light ridge beside it
			const foldsX = p.random(1) < 0.5 ? 0 : p.floor(p.random(1, 3))
			const foldsY = p.random(1) < 0.6 ? 0 : 1
			const fold = (x0: number, y0: number, x1: number, y1: number): void => {
				const vertical = x0 === x1
				const g = vertical
					? context.createLinearGradient(x0 - 6, 0, x0 + 6, 0)
					: context.createLinearGradient(0, y0 - 6, 0, y0 + 6)
				g.addColorStop(0, rgbaString(brown, 0))
				g.addColorStop(0.45, rgbaString(brown, 40))
				g.addColorStop(0.55, rgbaString([255, 252, 240], 60))
				g.addColorStop(1, rgbaString([255, 252, 240], 0))
				context.fillStyle = g
				if (vertical) context.fillRect(x0 - 6, y0, 12, y1 - y0)
				else context.fillRect(x0, y0 - 6, x1 - x0, 12)
			}
			for (let k = 1; k <= foldsX; k++) {
				const x = (w * k) / (foldsX + 1)
				fold(x, 0, x, h)
			}
			for (let k = 1; k <= foldsY; k++) {
				const y = (h * k) / (foldsY + 1)
				fold(0, y, w, y)
			}
		})

		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (tasks.length === 0) return
		const start = performance.now()
		while (tasks.length > 0 && performance.now() - start < FRAME_BUDGET) {
			const task = tasks.shift()
			if (!task) break
			context.save()
			context.scale(unit, unit)
			task()
			context.restore()
		}
		if (tasks.length === 0) {
			context.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_contourmap",
	})
}

new p5(sketch)
