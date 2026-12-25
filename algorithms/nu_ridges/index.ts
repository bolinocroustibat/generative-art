import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	drawBirds,
	drawTree,
	fadeBand,
	PointPacker,
	type TreeStyle,
} from "../../helpers/montaScape.ts"
import {
	mixRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Mountain ranges in layers, from the far ones lost in the sky's color to the near ones in
// full color. Each ridgeline is ridged fractal noise; each range darkens toward its foot and
// a band of mist rises from behind the next one. The nearest ranges carry packed round
// trees, a sun hangs in a two-color sky and gulls fly where a noise field is high.
// Drawn in a space 960 units high.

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

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.height / 960
		const w = p.width / unit
		const h = 960
		const rgb = toRgb(p, colors).sort((a, b) => luminance(b) - luminance(a))
		const skyTop = rgb[Math.min(1, rgb.length - 1)]
		const skyLow = rgb[0]
		const dark = rgb[rgb.length - 1]
		const hills = p.shuffle(rgb.slice(1))
		if (hills.length === 0) hills.push(dark)

		context.save()
		context.scale(unit, unit)

		// Sky and sun
		const sky = context.createLinearGradient(0, 0, 0, h * 0.75)
		sky.addColorStop(0, rgbaString(mixRgb(skyTop, skyLow, 0.3)))
		sky.addColorStop(1, rgbaString(skyLow))
		context.fillStyle = sky
		context.fillRect(0, 0, w, h)
		const sunX = p.random(0.15, 0.85) * w
		const sunY = p.random(0.12, 0.4) * h
		const sunR = p.random(40, 90)
		const sun = p.random(hills)
		const halo = context.createRadialGradient(
			sunX,
			sunY,
			sunR,
			sunX,
			sunY,
			sunR * 4,
		)
		halo.addColorStop(0, rgbaString(sun, 90))
		halo.addColorStop(1, rgbaString(sun, 0))
		context.fillStyle = halo
		context.fillRect(0, 0, w, h)
		context.fillStyle = rgbaString(mixRgb(sun, skyLow, 0.25))
		context.beginPath()
		context.arc(sunX, sunY, sunR, 0, p.TWO_PI)
		context.fill()
		drawBirds(p, context, w)

		// Ranges from back to front
		const layers = p.floor(p.random(6, 11))
		const ox = p.random(1000)
		const stepX = 3
		const treeLayers = p.floor(p.random(1, 4))
		for (let l = 0; l < layers; l++) {
			const t = l / (layers - 1)
			const base = p.lerp(h * 0.38, h * 0.95, t ** 0.9)
			const amp = p.lerp(140, 70, t) * p.random(0.7, 1.3)
			const det = p.lerp(0.0025, 0.006, t) * p.random(0.7, 1.3)
			const own = hills[l % hills.length]
			// Far ranges melt into the low sky
			const color = mixRgb(skyLow, mixRgb(own, dark, t * 0.35), 0.25 + t * 0.75)
			const ridge = (x: number): number => {
				let v = 0
				let a = 1
				let f = det
				for (let o = 0; o < 5; o++) {
					v += (1 - Math.abs(simplexNoise(ox + x * f, l * 13.7, o))) * a
					a *= 0.5
					f *= 2.1
				}
				return base - (v / 1.9) * amp
			}
			const top: number[] = []
			context.beginPath()
			context.moveTo(-10, h + 10)
			for (let x = -10; x <= w + 10; x += stepX) {
				const y = ridge(x)
				top.push(y)
				context.lineTo(x, y)
			}
			context.lineTo(w + 10, h + 10)
			context.closePath()
			const minY = Math.min(...top)
			const fill = context.createLinearGradient(0, minY, 0, h)
			fill.addColorStop(0, rgbaString(color))
			fill.addColorStop(1, rgbaString(mixRgb(color, dark, 0.35)))
			context.fillStyle = fill
			context.fill()

			// Trees on the nearest ranges, packed and drawn back to front
			if (l >= layers - treeLayers) {
				const packer = new PointPacker(0.42)
				const size = p.lerp(14, 34, t) * p.random(0.8, 1.2)
				const tries = Math.floor(w * p.random(1, 3))
				for (let k = 0; k < tries; k++) {
					const x = p.random(w)
					const i = Math.min(
						top.length - 1,
						Math.max(0, Math.round((x + 10) / stepX)),
					)
					const y = top[i] + p.random(0, p.random(10, 160))
					if (simplexNoise(x * 0.004, y * 0.004, l) < -0.2) continue
					packer.tryAdd(x, y, size * p.random(0.7, 1.3))
				}
				const crown = mixRgb(own, dark, 0.25)
				const style: TreeStyle = {
					crown: (val) => [mixRgb(crown, dark, val * 0.4), 255],
					speck: (_val, va) => [
						va < 0.5 ? mixRgb(crown, dark, 0.5) : mixRgb(crown, skyLow, 0.5),
						p.random(60, 160),
					],
					spread: 0.4,
					light: () => mixRgb(crown, skyLow, 0.4),
				}
				for (const tree of packer.sorted()) {
					drawTree(
						p,
						context,
						tree.x,
						tree.y - tree.s * 0.6,
						tree.s,
						tree.s * p.random(1.1, 1.5),
						p.random(1),
						style,
					)
				}
			}

			// Mist rising behind the next range
			if (l < layers - 1) {
				const next = p.lerp(h * 0.38, h * 0.95, ((l + 1) / (layers - 1)) ** 0.9)
				fadeBand(context, w, next - 160, next, skyLow, 0, p.random(40, 110))
			}
		}
		context.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_ridges",
	})
}

new p5(sketch)
