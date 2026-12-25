import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import { css, type WordScene, wordSketch } from "./wordField.ts"

// An invented word (see wordField.ts) as a halftone: a square or hexagonal grid of marks whose
// size follows a wave of the distance to the letters, so rings of large and small marks ripple
// out from the word. The marks are dots, squares, crosses, or dashes laid along the rings or
// across them, and each ring takes the next palette color.

type Mark = "dot" | "square" | "cross" | "along" | "across"

const MARKS: Mark[] = ["dot", "dot", "square", "cross", "along", "across"]

const draw = ({
	p,
	context,
	w,
	h,
	field,
	size,
	inks,
}: WordScene): undefined => {
	context.fillStyle = css(inks[0])
	context.fillRect(0, 0, w, h)
	const mark = MARKS[p.floor(p.random(MARKS.length))]
	const step = p.random(7, 20)
	const period = size * p.random(0.08, 0.4)
	const angle = p.random(1) < 0.5 ? 0 : p.random([p.QUARTER_PI, p.PI / 6])
	const hex = p.random(1) < 0.5
	// How much the noise shifts the wave's phase
	const drift = p.random(0, 3)
	const ox = p.random(1000)
	// Inside the letters: full marks, or the wave carries on
	const fullLetters = p.random(1) < 0.6
	const weight = step * p.random(0.12, 0.3)
	const cos = Math.cos(angle)
	const sin = Math.sin(angle)
	const reach = Math.hypot(w, h) / step
	context.lineCap = "round"
	context.lineWidth = weight
	const at = (x: number, y: number): number => {
		const ix = Math.min(w - 1, Math.max(0, Math.round(x)))
		const iy = Math.min(h - 1, Math.max(0, Math.round(y)))
		return field[iy * w + ix]
	}
	for (let row = -reach; row < reach; row++) {
		for (let col = -reach; col < reach; col++) {
			const u = (col + (hex && row % 2 !== 0 ? 0.5 : 0)) * step
			const v = row * step * (hex ? 0.866 : 1)
			const x = w / 2 + u * cos - v * sin
			const y = h / 2 + u * sin + v * cos
			if (x < -step || y < -step || x > w + step || y > h + step) continue
			const d = at(x, y)
			const inside = d < 0 && fullLetters
			const n = drift * simplexNoise(ox + x * 0.003, y * 0.003)
			const wave = inside
				? 1
				: 0.5 + 0.5 * Math.cos((d / period) * p.TWO_PI + n)
			const r = step * 0.55 * wave
			if (r < 0.5) continue
			const ring = Math.floor(Math.abs(d) / period)
			const ink = inside ? 1 : 2 + (ring % (inks.length - 2))
			const color = css(inks[Math.min(ink, inks.length - 1)])
			context.fillStyle = color
			context.strokeStyle = color
			context.beginPath()
			if (mark === "dot") {
				context.arc(x, y, r, 0, p.TWO_PI)
				context.fill()
			} else if (mark === "square") {
				context.save()
				context.translate(x, y)
				context.rotate(angle)
				context.fillRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8)
				context.restore()
			} else if (mark === "cross") {
				context.moveTo(x - r, y)
				context.lineTo(x + r, y)
				context.moveTo(x, y - r)
				context.lineTo(x, y + r)
				context.stroke()
			} else {
				// The field's gradient points away from the letters: "across" follows it,
				// "along" turns a quarter to follow the rings
				const gx = at(x + 2, y) - at(x - 2, y)
				const gy = at(x, y + 2) - at(x, y - 2)
				const g = Math.hypot(gx, gy) || 1
				let dx = gx / g
				let dy = gy / g
				if (mark === "along") [dx, dy] = [-dy, dx]
				const half = step * 0.5 * (0.3 + 0.7 * wave)
				context.lineWidth = weight * (0.4 + wave)
				context.moveTo(x - dx * half, y - dy * half)
				context.lineTo(x + dx * half, y + dy * half)
				context.stroke()
			}
		}
	}
}

const sketch = wordSketch("nu_word/halftone", draw)

new p5(sketch)
