import type p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "./index.ts"

// 1: faces drawn right after each tile, 20 subdivisions
// 2: all tiles first, then the faces, 22 subdivisions, shaded tiles
// 3: faces only on black, 10 subdivisions, no grain
export type CaritasVersion = 1 | 2 | 3

type Rgb = [number, number, number]

type Rect = { x: number; y: number; w: number; h: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 250

export const createCaritas =
	(version: CaritasVersion, algorithmName: string) =>
	(p: p5): void => {
		let seed: number
		let rgbColors: Rgb[] = []
		let ctx: CanvasRenderingContext2D
		let rects: Rect[] = []
		// Queue of drawing steps, run over several frames
		let steps: (() => Generator<void>)[] = []
		let running: Generator<void> | null = null
		let transform: DOMMatrix | null = null
		let cursor = 0
		// Drawn in a 960 x 960 space, scaled to the canvas
		let unit = 1

		const back = version !== 3
		const grain = version !== 3

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			ctx = p.drawingContext as CanvasRenderingContext2D
			const colors = await getColorPalette()
			rgbColors = colors.map((hex): Rgb => {
				const c = p.color(hex)
				return [p.red(c), p.green(c), p.blue(c)]
			})
			seed = p.floor(p.random(999999))
			generate()
		}

		p.draw = (): void => {
			if (cursor >= steps.length) {
				if (p.isLooping()) {
					p.noLoop()
					ctx.canvas.dataset.done = "true"
				}
				return
			}
			const start = performance.now()
			while (
				cursor < steps.length &&
				performance.now() - start < FRAME_BUDGET
			) {
				// A step may pause and resume on a later frame with its own transform
				if (!running || !transform) {
					p.resetMatrix()
					p.translate(p.width * 0.5, p.height * 0.5)
					p.scale(unit)
					p.rectMode(p.CENTER)
					running = steps[cursor]()
				} else {
					ctx.setTransform(transform)
				}
				const result = running.next()
				transform = ctx.getTransform()
				if (result.done) {
					running = null
					transform = null
					cursor++
				}
			}
		}

		const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

		const getColor = (value?: number): Rgb => {
			let v = Math.abs(value ?? p.random(rgbColors.length))
			const n = rgbColors.length
			v = v % n
			const c1 = rgbColors[Math.floor(v % n)]
			const c2 = rgbColors[Math.floor((v + 1) % n)]
			const t = v % 1
			return [
				c1[0] + (c2[0] - c1[0]) * t,
				c1[1] + (c2[1] - c1[1]) * t,
				c1[2] + (c2[2] - c1[2]) * t,
			]
		}

		// Grain and hair are millions of tiny marks: they are blended straight into
		// the canvas pixels, one square dab per mark, instead of drawn as shapes
		let pixels: ImageData | null = null
		let matrix = new DOMMatrix()
		let pixelScale = 1

		const beginPixels = (): ImageData => {
			matrix = ctx.getTransform()
			pixelScale = Math.hypot(matrix.a, matrix.b)
			pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
			return pixels
		}

		const endPixels = (): void => {
			if (pixels) ctx.putImageData(pixels, 0, 0)
			pixels = null
		}

		// Square mark of side `size` (drawing units) centered on x, y; alpha in 0..255
		const dab = (
			x: number,
			y: number,
			size: number,
			r: number,
			g: number,
			b: number,
			alpha: number,
		): void => {
			const image = pixels ?? beginPixels()
			const data = image.data
			const width = image.width
			const height = image.height
			const s = size * pixelScale
			const side = Math.max(1, Math.round(s))
			let a = Math.max(0, Math.min(255, alpha)) / 255
			if (s < 1) a *= s * s
			if (a <= 0) return
			const cx = matrix.a * x + matrix.c * y + matrix.e
			const cy = matrix.b * x + matrix.d * y + matrix.f
			const x0 = Math.round(cx - side * 0.5)
			const y0 = Math.round(cy - side * 0.5)
			const ia = 1 - a
			for (let py = Math.max(0, y0); py < Math.min(height, y0 + side); py++) {
				for (let px = Math.max(0, x0); px < Math.min(width, x0 + side); px++) {
					const o = (py * width + px) * 4
					data[o] = data[o] * ia + r * a
					data[o + 1] = data[o + 1] * ia + g * a
					data[o + 2] = data[o + 2] * ia + b * a
					data[o + 3] = data[o + 3] * ia + 255 * a
				}
			}
		}

		const fill = (c: Rgb, a = 255): void => {
			p.fill(c[0], c[1], c[2], a)
		}

		const dot = (x: number, y: number, c: Rgb, alpha: number): void => {
			dab(x, y, 1, c[0], c[1], c[2], alpha)
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			unit = p.min(p.width, p.height) / 960
			const w = p.width / unit
			const h = p.height / unit
			p.background(0)
			rngState = p.floor(p.random(4294967296)) | 0

			rects = [{ x: 0, y: 0, w, h }]
			const sub = version === 1 ? 20 : version === 2 ? 22 : 10
			for (let i = 0; i < sub; i++) {
				const ind = p.floor(p.random(rects.length * p.random(1)))
				const r = rects[ind]
				if (r.w < 4 || r.h < 4) continue
				rects.push({
					x: r.x - r.w * 0.25,
					y: r.y - r.h * 0.25,
					w: r.w * 0.5,
					h: r.h * 0.5,
				})
				rects.push({
					x: r.x + r.w * 0.25,
					y: r.y - r.h * 0.25,
					w: r.w * 0.5,
					h: r.h * 0.5,
				})
				rects.push({
					x: r.x + r.w * 0.25,
					y: r.y + r.h * 0.25,
					w: r.w * 0.5,
					h: r.h * 0.5,
				})
				rects.push({
					x: r.x - r.w * 0.25,
					y: r.y + r.h * 0.25,
					w: r.w * 0.5,
					h: r.h * 0.5,
				})
				rects.splice(ind, 1)
			}

			steps = []
			if (version === 1) {
				for (const r of rects) {
					steps.push(function* (): Generator<void> {
						tile(r)
						yield* face(r)
					})
				}
			} else {
				if (back) {
					for (const r of rects) {
						steps.push(function* (): Generator<void> {
							tile(r)
							yield
						})
					}
				}
				for (const r of rects) steps.push(() => face(r))
			}
			cursor = 0
			running = null
			transform = null
			ctx.canvas.dataset.done = "false"
			p.loop()
		}

		// Background tile: framed square, grain, checkerboard and dots
		const tile = (r: Rect): void => {
			p.stroke(0, 4)
			rcol()
			fill(getColor(), 250)
			p.rect(r.x, r.y, r.w - 1, r.h - 1)
			p.noStroke()
			p.fill(0, 20)
			p.rect(r.x, r.y, r.w * 0.912, r.h * 0.912)
			p.stroke(0, 4)
			fill(getColor(), 250)
			p.rect(r.x, r.y, r.w * 0.9, r.h * 0.9)

			if (grain) {
				for (let j = 0; j < r.w * r.h * 0.2; j++) {
					const x = p.random(r.w * 0.9)
					const y = p.random(p.random(r.h * 0.9), r.h * 0.9)
					dot(
						r.x + x - r.w * 0.45,
						r.y + y - r.h * 0.45,
						[255, 255, 255],
						p.random(50),
					)
				}
				endPixels()
			}
			p.noStroke()

			const rnd = p.floor(p.random(2) * p.random(1))
			if (rnd === 0) {
				let cw = p.floor(p.random(p.random(2, 10), 21))
				const ch0 = p.floor(p.random(p.random(2, 10), 21))
				cw = Math.min(cw, ch0)
				const ch = cw
				const sw = (r.w * 0.9) / cw
				const sh = (r.h * 0.9) / ch
				const col1 = rcol()
				const col2 = rcol()
				const col3 = version === 1 ? rcol() : col2
				const alt = p.random(1) < 0.5
				for (let yy = 0; yy < ch; yy++) {
					for (let xx = 0; xx < cw; xx++) {
						if ((xx + yy) % 2 === 0) continue
						const x = r.x - sw * (xx - cw * 0.5 + 0.5)
						const y = r.y - sh * (yy - ch * 0.5 + 0.5)
						fill((xx + yy) % 4 === 0 && alt ? col3 : col1)
						p.rect(x, y, sw, sh)
					}
				}
			}
			if (p.random(1) < 0.5) {
				const ss = p.min(r.w, r.h) * p.random(0.9)
				fill(rcol())
				p.ellipse(r.x, r.y, ss, ss)
			}

			const spots = (count: number, size: number): void => {
				for (let j = 0; j < count; j++) {
					const s = p.min(r.w, r.h) * p.random(size) * p.random(1) * p.random(1)
					const x = r.x + p.random(-r.w * 0.45 + s, r.w * 0.45 - s)
					const y = r.y + p.random(-r.w * 0.45 + s, r.w * 0.45 - s)
					fill(rcol())
					p.ellipse(x, y, s, s)
				}
			}
			if (version === 1) {
				spots(5, 0.3)
			} else {
				spots(20, 0.03)
				spots(p.floor(p.random(-2, 4)), 0.3)
			}

			if (grain) {
				const col = getColor()
				for (let j = 0; j < r.w * r.h * 0.4; j++) {
					const x = p.random(r.w * 0.9)
					const y = p.random(r.h * 0.9)
					dot(r.x + x - r.w * 0.45, r.y + y - r.h * 0.45, col, p.random(60))
				}
				endPixels()
			}

			if (version !== 1) {
				// Vertical shade, clear at the top and darker at the bottom
				const top = r.y - r.w * 0.45
				const bottom = r.y + r.w * 0.45
				const gradient = ctx.createLinearGradient(0, top, 0, bottom)
				gradient.addColorStop(0, "rgba(0,0,0,0)")
				gradient.addColorStop(1, `rgba(0,0,0,${30 / 255})`)
				ctx.fillStyle = gradient
				ctx.fillRect(r.x - r.w * 0.45, top, r.w * 0.9, bottom - top)
			}
		}

		// Hair strand: each segment takes its own color
		let hairWeight = 1

		// Fast seeded generator for the hair, the costliest part of the image
		let rngState = 1
		const rand = (): number => {
			rngState = (rngState + 0x6d2b79f5) | 0
			let t = rngState
			t = Math.imul(t ^ (t >>> 15), t | 1)
			t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		}

		const strand = (
			startX: number,
			startY: number,
			length: number,
			ic: number,
			j: number,
			rot: number,
			viento: number,
			modVie: number,
			grav: number,
			limit: number | null,
			offsetX: number,
			offsetY: number,
			angle: number,
		): void => {
			let ang = angle
			let xx = startX
			let yy = startY
			const det = p.random(0.04)
			const sm = p.random(0.4) * p.random(1)
			const alp = p.random(250)
			const ac = p.random(-1.2, 1.2) * p.random(1)
			const n = rgbColors.length
			const halfPi = Math.PI / 2
			for (let k = 0; k < length; k++) {
				const v = Math.abs(ic + p.noise(j * 200 + k * det) * ac) % n
				const c1 = rgbColors[Math.floor(v)]
				const c2 = rgbColors[Math.floor(v + 1) % n]
				const t = v % 1
				dab(
					xx - offsetX,
					yy - offsetY,
					hairWeight,
					c1[0] + (c2[0] - c1[0]) * t,
					c1[1] + (c2[1] - c1[1]) * t,
					c1[2] + (c2[2] - c1[2]) * t,
					alp * (0.5 + rand() * 0.5),
				)
				ang += (rot - ang) * sm * (0.9 + rand() * 0.1)
				ang += (viento - ang) * modVie
				ang += (halfPi - ang) * grav
				xx += Math.cos(ang)
				yy += Math.sin(ang)
				if (limit !== null && yy > limit) break
			}
		}

		const ep = (
			x: number,
			y: number,
			w: number,
			h: number,
			cc: number,
			col: Rgb,
		): void => {
			for (let i = 0; i < cc; i++) {
				const a = p.random(p.TAU)
				const r =
					(1 -
						Math.sqrt(
							p.random(p.random(1)) *
								p.random(1) *
								p.random(1) *
								p.random(1) *
								p.random(0.5, 1),
						)) *
					0.5
				dot(x + p.cos(a) * w * r, y + p.sin(a) * h * r, col, p.random(50))
			}
			endPixels()
		}

		const eye = (
			x: number,
			y: number,
			w: number,
			h: number,
			iris: Rgb,
			rotation: number,
			des: number,
			amp: number,
			hair: Rgb,
			hc: number,
			iris2: number,
			pup: number,
		): void => {
			p.push()
			p.translate(x, y)
			let rot = rotation
			let xr = 1
			if (rot < 0) {
				rot *= -1
				p.scale(-1, 1)
				xr = -1
			}
			p.rotate(rot)
			p.noStroke()
			p.fill(240)
			p.ellipse(0, 0, w, h)
			ep(0, 0, w, h, p.floor(w * h * 4), [0, 0, 0])

			p.noFill()
			p.stroke(hair[0], hair[1], hair[2])
			p.strokeWeight(w * 0.025)
			p.arc(
				0,
				0,
				w * 1.2,
				h * hc,
				p.PI * (1 + des),
				p.PI * (1 + des + amp),
				p.OPEN,
			)
			p.strokeWeight(1)
			p.noStroke()
			fill(iris)
			p.ellipse(0, 0, h * iris2, h * iris2)
			p.fill(0)
			let ss = h * iris2 * pup
			p.ellipse(0, 0, ss, ss)
			ss *= p.random(0.3, 0.5)
			p.fill(255, p.random(120, 220))
			p.ellipse(ss * xr, -ss, ss, ss)
			p.pop()
		}

		// A face anchored at the bottom of its tile, with hair behind and a fringe in front
		const face = function* (r: Rect): Generator<void> {
			const sca = version === 1 ? p.random(0.7, 0.9) : p.random(0.84, 0.92)
			p.translate(r.x, r.y + r.h * 0.45)
			p.scale(sca)
			p.translate(0, -r.h * 0.45)

			const ic = p.random(rgbColors.length)
			const hair = getColor(ic)

			let modVie = p.random(0.6) * p.random(0.5, 1)
			if (version !== 1) modVie *= p.random(0.6, 1)
			let grav = p.random(p.random(0.2), 0.6)
			let modPel = p.random(0.04, 0.1) * p.random(0.2, 0.6)

			const viento = p.random(p.TAU)
			hairWeight = 1
			if (p.random(1) < 0.95) {
				const pelo = p.random(0.66, 0.82) * p.random(0.8, 1.1)
				const pw = r.w * pelo
				const ph = r.h * pelo * p.random(p.random(0.3, 0.6), p.random(0.6, 1.2))
				const cc = p.floor(pw * ph * p.PI * p.random(0.06, 0.4))
				const lar = pw * p.random(0.2, p.random(0.3, p.random(0.5, 0.7)))
				const hp = r.h * p.random(0.1, 0.15)
				for (let j = 0; j < cc; j++) {
					const ang = p.random(p.TAU)
					const rot = p.random(p.TAU)
					const des = Math.sqrt(p.random(1))
					const xx = p.cos(ang) * des * r.w * 0.25
					const yy = p.sin(ang) * des * r.h * 0.25 - hp
					strand(
						xx,
						yy,
						lar * p.random(0.7, 1),
						ic,
						j,
						rot,
						viento,
						modVie,
						grav,
						r.h * 0.45,
						0,
						0,
						ang,
					)
					if (j % 4000 === 3999) {
						endPixels()
						yield
					}
				}
				endPixels()
			}

			p.noStroke()
			fill(getColor())
			p.arc(
				0,
				r.h * 0.455,
				r.w * p.random(0.6, 0.8),
				r.h * p.random(0.4, 0.6),
				p.PI,
				p.TAU,
			)

			p.fill(0, 8)
			p.ellipse(r.w * 0.0125, r.h * 0.0125, r.w * 0.575, r.h * 0.625)
			fill(getColor(), 250)
			let ww = r.w * p.random(p.random(0.4, 0.5), p.random(0.4, 0.58))
			let hh = r.h * 0.6
			if (p.random(1) < 0.99) p.ellipse(0, 0, ww, r.h * 0.6)

			if (grain) {
				ep(0, 0, ww, hh, p.floor(r.w * r.h * 0.8), getColor())
			}

			const ndx = r.w * p.random(0.02, 0.028) * p.random(0.6, 0.8)
			const ndy = r.h * p.random(0.02, 0.036)

			const dx = r.w * p.random(-0.03, 0.03) * p.random(1) * p.random(1)
			const dy = r.h * p.random(-0.0, p.random(0.08))
			p.translate(dx, dy)
			const scl = p.random(0.95, p.random(1, 1.6))
			p.scale(scl)
			if (version !== 1) {
				ww /= scl
				hh /= scl
			}

			p.noStroke()
			p.fill(0, 250)
			const nariz = p.random(0.008, p.random(0.01, 0.014))
			p.ellipse(-ndx, +ndy, r.w * nariz, r.h * nariz)
			p.ellipse(+ndx, +ndy, r.w * nariz, r.h * nariz)

			let ew = p.random(0.16, 0.18) * p.random(0.9, 1)
			if (version === 1) ew *= p.random(0.6, 0.8)
			else if (version === 2) ew *= p.random(0.4, 0.75)
			else ew = p.random(0.2, 0.18) * p.random(0.9, 1) * p.random(0.4, 0.7)
			const eh = ew * p.random(0.8, 1) * p.random(0.7, 0.9) * p.random(0.8, 1)
			const iris = getColor()

			const edx =
				r.w * ew * (version === 1 ? p.random(0.55, 0.9) : p.random(0.6, 0.9))
			const edy = r.h * p.random(-0.04, -0.07)
			let rot = p.random(0.05, 0.2)
			if (version !== 1) rot *= p.random(0.5, 1)

			const des =
				version === 1
					? p.random(p.random(0.14, 0.4), p.random(0.14, 0.4))
					: p.random(p.random(0.16, 0.4), p.random(0.2, 0.4))
			const amp = p.random(0.3, p.random(0.4, 0.54))
			const hc = p.random(1.4, p.random(1.4, 2.4))
			const iris2 = p.random(p.random(0.65, 0.8), p.random(0.8, 1.0))
			const pup = p.random(0.4, 0.7)
			eye(
				-edx,
				+edy,
				r.w * ew,
				r.h * eh,
				iris,
				-rot,
				des,
				amp,
				hair,
				hc,
				iris2,
				pup,
			)
			eye(
				+edx,
				+edy,
				r.w * ew,
				r.h * eh,
				iris,
				+rot,
				des,
				amp,
				hair,
				hc,
				iris2,
				pup,
			)

			// Mouth
			p.fill(255, p.random(120, 240))
			const bw = r.w * p.random(0.1, 0.2) * p.random(0.7, 1) * 0.8
			const bh =
				r.h *
				p.random(0.012, p.random(0.03, 0.04)) *
				p.random(p.random(0.8, 1.3))
			const by = r.h * p.random(0.1, 0.16) * p.random(0.5, 0.65)
			p.arc(0, by, bw, bh * p.random(0.2, p.random(1, 3)), 0, p.PI)
			const ba = bh * p.random(0.1, p.random(1, 1.6))
			p.arc(-bw * 0.25, by, bw * 0.5, ba, p.PI, p.TAU)
			p.arc(+bw * 0.25, by, bw * 0.5, ba, p.PI, p.TAU)

			// Fringe
			hairWeight = 0.8
			if (version === 1) {
				if (p.random(1) < 0.8) {
					modPel = p.random(0.04, 0.1) * p.random(0.2, 0.6)
					modVie = p.random(0.6) * p.random(0.5, 1)
					grav = p.random(p.random(0.4), 0.6)
					const pelo = p.random(0.66, 0.82) * p.random(0.8, 1.1)
					const pw = ww * pelo
					const ph =
						r.h * pelo * p.random(p.random(0.3, 0.6), p.random(0.6, 1.2))
					const cc = p.floor(pw * ph * p.PI * p.random(1.1, 1.4) * 2)
					const lar =
						pw *
						0.5 *
						p.random(0.2, p.random(0.3, p.random(0.5, 0.7))) *
						p.random(0.5, 1) *
						0.6
					const hd = p.random(0.26, 0.32)
					for (let j = 0; j < cc; j++) {
						const ang = p.random(p.TAU)
						const rotH = p.random(p.TAU)
						const d = Math.sqrt(p.random(1))
						const xx = p.cos(ang) * d * r.w * 0.18
						const dyy = p.map(
							Math.abs(p.cos(ang + p.HALF_PI)),
							1,
							0,
							0,
							r.h * modPel,
						)
						const yy = p.sin(ang) * d * r.h * 0.09 - r.h * hd + dyy
						strand(
							xx,
							yy,
							lar * p.random(0.4, 1),
							ic,
							j,
							rotH,
							viento,
							modVie,
							grav,
							r.h * 0.45,
							0,
							0,
							ang,
						)
						if (j % 4000 === 3999) {
							endPixels()
							yield
						}
					}
					endPixels()
				}
			} else if (p.random(1) < 0.92) {
				const pelo = p.random(0.66, 0.82) * p.random(0.8, 1.1)
				const pw = ww * pelo
				const ph = r.h * pelo * p.random(p.random(0.3, 0.6), p.random(0.6, 1.2))
				const cc = p.floor(pw * ph * p.PI * p.random(1.1, 1.4) * 0.5)
				let lar =
					pw *
					0.5 *
					p.random(0.2, p.random(0.3, p.random(0.5, 0.7))) *
					p.random(0.4, 1) *
					p.random(2, 4)
				lar *= p.random(p.random(0.6, 1), 1.4)
				const www = ww * p.random(p.random(0.25, 0.32), 0.36)
				const hhh = www * p.random(0.4, 0.7)
				const dh = hh * p.random(0.38, 0.52)
				modPel = hhh * p.random(0.04, 0.1) * p.random(0.2, 0.6)
				modVie = p.random(0.6) * p.random(0.5, 1) * p.random(0.6, 1)
				grav = p.random(p.random(0.2), 0.4)
				for (let j = 0; j < cc; j++) {
					const ang = p.random(p.TAU)
					const rotH = p.random(p.TAU)
					const d = Math.sqrt(p.random(1))
					const xx = p.cos(ang) * d * www
					const dh2 =
						p.map(Math.abs(p.cos(ang + p.HALF_PI)), 1, 0, 0, modPel) - modPel
					const yy = p.sin(ang) * d * hhh + dh2 - dh
					strand(
						xx,
						yy,
						lar * p.random(0.6, 1),
						ic,
						j,
						rotH,
						viento,
						modVie,
						grav,
						null,
						dx,
						dy,
						ang,
					)
					if (j % 4000 === 3999) {
						endPixels()
						yield
					}
				}
				endPixels()
			}
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName,
		})
	}
