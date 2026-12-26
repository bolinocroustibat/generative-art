import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A panel of the subdivision: a leaf is drawn, a split panel holds four children
type Fold = {
	parent?: Fold
	// Which quarter of its parent: 0 top left, 1 top right, 2 bottom right, 3 bottom left
	quarter: number
	// Where a split panel is cut, as a fraction of its width and height
	ratioX: number
	ratioY: number
	// How far and when the cut slides (set once the still's random calls are done)
	swingX: number
	swingY: number
	phase: number
	color: p5.Color
	// The dot, as a fraction of the panel
	dotU: number
	dotV: number
	x: number
	y: number
	w: number
	h: number
}

type LineMark = {
	x1: number
	y1: number
	x2: number
	y2: number
}

// Moving version of pliegues: the same folds, whose cuts slide back and forth so the panels
// grow and shrink against each other. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let ink: p5.Color
	let unit = 1
	let gap = 10
	let lines: LineMark[] = []
	let root: Fold
	let leaves: Fold[] = []
	let splits: Fold[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		ink = p.color(255)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		build()
	}

	const newFold = (parent: Fold | undefined, quarter: number): Fold => ({
		parent,
		quarter,
		ratioX: 0.5,
		ratioY: 0.5,
		swingX: 0,
		swingY: 0,
		phase: 0,
		color: p.color(0),
		dotU: 0,
		dotV: 0,
		x: 0,
		y: 0,
		w: 0,
		h: 0,
	})

	// The same random calls, in the same order, as the still
	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / 960
		gap = p.random(10, 24) * unit
		ink = p.lerpColor(p.color(255), p.color("#B2B2B2"), p.random(0.4, 0.6))
		lines = []
		for (let i = -gap * 0.5; i < p.width + gap; i += gap) {
			const jx = p.random(-1, 1) * unit
			const jy = p.random(-1, 1) * unit
			lines.push({
				x1: i + jx,
				y1: 0,
				x2: i + p.random(-1, 1) * unit,
				y2: p.height,
			})
			lines.push({
				x1: 0,
				y1: i + jy,
				x2: p.width,
				y2: i + p.random(-1, 1) * unit,
			})
		}

		root = newFold(undefined, 0)
		leaves = [root]
		splits = []
		const count = p.int(p.random(4, 37))
		for (let i = 0; i < count; i++) {
			const index = p.int(p.random(leaves.length))
			const fold = leaves[index]
			if (!fold) continue
			fold.ratioX = p.random(0.35, 0.65)
			fold.ratioY = p.random(0.35, 0.65)
			splits.push(fold)
			leaves.push(
				newFold(fold, 0),
				newFold(fold, 1),
				newFold(fold, 2),
				newFold(fold, 3),
			)
			leaves.splice(index, 1)
		}

		for (const leaf of leaves) {
			leaf.color = rcol()
			// The still draws the dot at x + random(w), y + random(h)
			leaf.dotU = p.random(1)
			leaf.dotV = p.random(1)
		}

		for (const fold of splits) {
			fold.swingX = p.random(0.06, 0.14) * (p.random(1) < 0.5 ? -1 : 1)
			fold.swingY = p.random(0.06, 0.14) * (p.random(1) < 0.5 ? -1 : 1)
			fold.phase = p.random(p.TWO_PI)
		}
		ready = true
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	// Zero at time 0, and back to zero at the end of each loop
	const slide = (loop: number, phase: number): number =>
		Math.sin(loop + phase) - Math.sin(phase)

	// Places every fold from the root down, parents before children
	const layout = (fold: Fold, loop: number): void => {
		const parent = fold.parent
		if (!parent) {
			fold.x = gap
			fold.y = gap
			fold.w = p.width - gap * 2
			fold.h = p.height - gap * 2
		} else {
			const s = slide(loop, parent.phase)
			const rx = p.constrain(parent.ratioX + parent.swingX * s, 0.12, 0.88)
			const ry = p.constrain(parent.ratioY + parent.swingY * s, 0.12, 0.88)
			const nw = parent.w * rx
			const nh = parent.h * ry
			const right = fold.quarter === 1 || fold.quarter === 2
			const bottom = fold.quarter === 2 || fold.quarter === 3
			fold.x = right ? parent.x + nw : parent.x
			fold.y = bottom ? parent.y + nh : parent.y
			fold.w = right ? parent.w - nw : nw
			fold.h = bottom ? parent.h - nh : nh
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const loop = loopPhase(p)
		p.background("#B2B2B2")
		p.stroke(ink)
		p.strokeWeight(1.2 * unit)
		for (const line of lines) p.line(line.x1, line.y1, line.x2, line.y2)

		// A split comes before its children in `splits`, and leaves only need their parent
		layout(root, loop)
		for (const fold of splits) {
			if (fold !== root) layout(fold, loop)
		}
		for (const leaf of leaves) {
			if (leaf !== root) layout(leaf, loop)
		}

		p.noStroke()
		const dot = 4 * unit
		for (const leaf of leaves) {
			p.fill(leaf.color)
			p.rect(leaf.x + unit, leaf.y + unit, leaf.w - unit * 2, leaf.h - unit * 2)
			p.fill(255)
			p.ellipse(
				leaf.x + leaf.dotU * leaf.w,
				leaf.y + leaf.dotV * leaf.h,
				dot,
				dot,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "pliegues/pliegues_motion",
	})
}

new p5(sketch)
