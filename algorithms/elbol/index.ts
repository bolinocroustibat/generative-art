import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// A tapered quad from (x1, y1) to (x2, y2), half-widths str1 and str2
	const lineStr = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		str1: number,
		str2: number,
	): void => {
		const ang = Math.atan2(y1 - y2, x1 - x2) + Math.PI / 2
		ctx.beginPath()
		ctx.moveTo(x1 + Math.cos(ang) * str1, y1 + Math.sin(ang) * str1)
		ctx.lineTo(
			x1 + Math.cos(ang + Math.PI) * str1,
			y1 + Math.sin(ang + Math.PI) * str1,
		)
		ctx.lineTo(
			x2 + Math.cos(ang + Math.PI) * str2,
			y2 + Math.sin(ang + Math.PI) * str2,
		)
		ctx.lineTo(x2 + Math.cos(ang) * str2, y2 + Math.sin(ang) * str2)
		ctx.closePath()
		ctx.fill()
	}

	// A tree: a rectangle split recursively, each cell linked to its nearest neighbor above
	const arbol = (x: number, y: number, w: number, h: number): void => {
		const rects: Rect[] = [{ x: x - w * 0.5, y: y - h * 0.5, w, h }]
		for (let k = 0; k < 30; k++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const sub = p.floor(p.random(2, p.random(2, 6)))
			const ww = r.w / sub
			const hh = r.h / sub
			if (ww < w * 0.05 || hh < h * 0.05) continue
			for (let j = 0; j < sub; j++) {
				for (let i = 0; i < sub; i++) {
					rects.push({ x: r.x + ww * i, y: r.y + hh * j, w: ww, h: hh })
				}
			}
			rects.splice(ind, 1)
		}
		rects.push({ x: x - w * 0.5, y, w, h })
		rects.push({ x: x - w * 0.5, y: y + h * 0.25, w, h })

		const bas = p.color(rcol())
		bas.setAlpha(220)
		ctx.fillStyle = bas.toString()
		for (let i = 0; i < rects.length; i++) {
			const x1 = rects[i].x + rects[i].w * 0.5
			const y1 = rects[i].y + rects[i].h * 0.5
			let x2 = x1
			let y2 = y1
			let dis = SPACE
			for (let j = 0; j < rects.length; j++) {
				if (i === j) continue
				const nx2 = rects[j].x + rects[j].w * 0.5
				const ny2 = rects[j].y + rects[j].h * 0.5
				const ang = Math.atan2(y1 - ny2, x1 - nx2)
				if (nx2 < x && ang > Math.PI) continue
				if (ang < 0) {
					const ndis = Math.hypot(x1 - nx2, y1 - ny2)
					if (dis > ndis) {
						x2 = nx2
						y2 = ny2
						dis = ndis
					}
				}
			}
			lineStr(x1, y1, x2, y2, w * 0.001, h * 0.0014)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		const scale = Math.min(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		ctx.scale(scale, scale)
		for (let i = 0; i < 240; i++) {
			let xx = p.random(SPACE)
			xx -= xx % 30
			let yy = p.random(SPACE)
			yy -= yy % 30
			arbol(
				xx,
				yy,
				SPACE * p.random(0.6) * 0.4,
				SPACE * p.random(1) * p.random(0.6, 1) * 0.4,
			)
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "elbol",
	})
}

new p5(sketch)
