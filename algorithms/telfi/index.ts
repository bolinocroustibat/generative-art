import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, fitted to the canvas, seen through a 60 degree
// perspective from in front of its center
const SPACE = 960
const EYE = SPACE / 2 / Math.tan(Math.PI / 6)
// The surface sits this far in front of the picture plane
const LIFT = 200
const KKK = 0.001
const STRIPS_PER_FRAME = 24

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let detDes = 0
	let detDes2 = 0
	let desDes = 0
	let sub = 0
	let ss = 0
	let pass = 0
	let strip = -20

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// Bends the plane in depth with a noise rotation, then shifts it with two noise fields;
	// returns the projected screen position
	const def = (x: number, y: number): [number, number] => {
		const c = 1 + (p.noise(KKK * x, KKK * y) * 2 - 1) * 0.8
		const s = (p.noise(0, KKK * x, KKK * y) * 2 - 1) * 0.2
		let qx = c * x
		let qy = y
		const qz = -s * x
		qx +=
			(p.noise(desDes + detDes * qx, desDes + detDes * qy, 777) * 2 - 1) * 240
		qy +=
			(p.noise(desDes + detDes * qx, desDes + detDes * qy, 333) * 2 - 1) * 240
		qx +=
			(p.noise(desDes + detDes2 * qx, desDes + detDes2 * qy, 999) * 2 - 1) * 60
		qy +=
			(p.noise(desDes + detDes2 * qx, desDes + detDes2 * qy, 111) * 2 - 1) * 60
		const f = EYE / (EYE - (qz + LIFT))
		return [SPACE / 2 + qx * f, SPACE / 2 + qy * f]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		p.background(255)
		detDes = p.random(0.001)
		detDes2 = p.random(0.001)
		desDes = p.random(10000)
		sub = p.floor(p.random(60, 140)) * 2
		ss = (SPACE * 2) / sub
		pass = 0
		strip = -20
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Alternating black and white stripes, vertical then horizontal; the second set is
	// drawn in difference mode so crossings invert
	p.draw = (): void => {
		if (pass > 1) return
		ctx.save()
		const s = p.min(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)
		ctx.globalCompositeOperation = pass === 1 ? "difference" : "source-over"
		const end = Math.min(sub + 20, strip + STRIPS_PER_FRAME)
		for (; strip < end; strip++) {
			const gray = ((strip + 200) % 2) * 255
			const a = (strip - sub * 0.5) * ss
			const left: [number, number][] = []
			const right: [number, number][] = []
			const half = SPACE * 0.5 + 100
			for (let j = -half; j < half; j += 0.5) {
				if (pass === 0) {
					left.push(def(a, j))
					right.push(def(a + ss, j))
				} else {
					left.push(def(j, a))
					right.push(def(j, a + ss))
				}
			}
			ctx.fillStyle = `rgb(${gray},${gray},${gray})`
			ctx.beginPath()
			ctx.moveTo(left[0][0], left[0][1])
			for (const pt of left) ctx.lineTo(pt[0], pt[1])
			for (let k = right.length - 1; k >= 0; k--)
				ctx.lineTo(right[k][0], right[k][1])
			ctx.closePath()
			ctx.fill()
		}
		ctx.restore()
		if (strip >= sub + 20) {
			pass++
			strip = -20
		}
		if (pass > 1) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "telfi",
	})
}

new p5(sketch)
