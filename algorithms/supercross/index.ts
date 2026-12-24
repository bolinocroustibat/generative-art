import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original drew a 2560 x 1440 image and showed it through a zoomable camera
const GRA_W = 2560
const GRA_H = 1440
const CLUSTERS = 2000
const CROSSES = 300
// Time spent drawing clusters per frame, in milliseconds
const FRAME_BUDGET = 40

// superCross (2015): two thousand round clusters of white crosses with gray outlines,
// fading in size toward their rims, on a large image you can pan and zoom (drag to
// pan, wheel to zoom, left and right arrows step the seed). The photo the original
// meant to color the crosses with was commented out, so the crosses stay white. It
// starts zoomed to fill the canvas rather than at 1:1. Drawn over several frames.
const sketch = (p: p5) => {
	let seed = 0
	let ready = false
	let gra: p5.Graphics
	let ctx: CanvasRenderingContext2D
	let cluster = CLUSTERS
	// Camera: scale = 2^z, then translate(x, y)
	let camX = 0
	let camY = 0
	let camZ = 0
	let camScale = 1
	// The view is redrawn only when the image or the camera changed
	let dirty = true

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		canvas.dataset.done = value
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		gra = p.createGraphics(GRA_W, GRA_H)
		gra.pixelDensity(1)
		ctx = gra.drawingContext as CanvasRenderingContext2D
		camZ = Math.log2(p.max(p.width / GRA_W, p.height / GRA_H))
		camScale = 2 ** camZ
		generate()
		ready = true
	}

	const cross = (
		x: number,
		y: number,
		d: number,
		a: number,
		s: number,
	): void => {
		const r = d * 0.5
		const sep = r * s
		const r2 = Math.hypot(sep, sep)
		const da = Math.PI / 2
		ctx.beginPath()
		for (let i = 0; i < 4; i++) {
			const ang = a + da * i
			const cx = x + Math.cos(ang - Math.PI / 4) * r2
			const cy = y + Math.sin(ang - Math.PI / 4) * r2
			if (i === 0) ctx.moveTo(cx, cy)
			else ctx.lineTo(cx, cy)
			const sx = Math.cos(ang - Math.PI / 2) * sep
			const sy = Math.sin(ang - Math.PI / 2) * sep
			const xx = x + Math.cos(ang) * r
			const yy = y + Math.sin(ang) * r
			ctx.lineTo(xx + sx, yy + sy)
			ctx.lineTo(xx - sx, yy - sy)
		}
		ctx.closePath()
		ctx.fill()
		ctx.stroke()
	}

	const drawCluster = (): void => {
		const x = p.random(GRA_W)
		const y = p.random(GRA_H)
		const md = p.random(10, p.random(100, 240))
		for (let i = 0; i < CROSSES; i++) {
			const a = p.random(p.TWO_PI)
			const d = p.random(md)
			const t = p.map(p.sin(((d / md) * p.PI) / 2), 0, 1, md / 4, 0)
			cross(x + p.cos(a) * d, y + p.sin(a) * d, t, a, p.random(0.01, 0.3))
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		gra.background(255)
		cluster = 0
		setDone("false")
	}

	const zoom = (e: number): void => {
		const previous = camScale
		camZ -= e
		camScale = 2 ** camZ
		camX -= p.map(
			p.mouseX,
			0,
			p.width,
			0,
			p.width / previous - p.width / camScale,
		)
		camY -= p.map(
			p.mouseY,
			0,
			p.height,
			0,
			p.height / previous - p.height / camScale,
		)
	}

	p.mouseWheel = (event?: WheelEvent): boolean => {
		if (event) zoom(Math.sign(event.deltaY))
		return false
	}

	p.mouseDragged = (): void => {
		camX -= (p.pmouseX - p.mouseX) / camScale
		camY -= (p.pmouseY - p.mouseY) / camScale
		dirty = true
	}

	p.draw = (): void => {
		if (!ready) return
		if (cluster < CLUSTERS) {
			const start = performance.now()
			ctx.save()
			ctx.scale(1.2, 1.2)
			ctx.fillStyle = "#ffffff"
			ctx.strokeStyle = "rgba(0, 0, 0, 0.314)"
			ctx.lineWidth = 1
			ctx.lineJoin = "miter"
			while (cluster < CLUSTERS && performance.now() - start < FRAME_BUDGET) {
				drawCluster()
				cluster++
			}
			ctx.restore()
			if (cluster >= CLUSTERS) setDone("true")
			dirty = true
		}
		if (!dirty) return
		dirty = false
		p.background(120)
		p.push()
		p.scale(camScale)
		p.translate(camX, camY)
		p.image(gra, 0, 0)
		p.pop()
	}

	const step = (delta: number): void => {
		seed += delta
		generate()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			arrowleft: () => step(-1),
			arrowright: () => step(1),
		},
		algorithmName: "supercross",
	})
}

new p5(sketch)
