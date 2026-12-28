import type p5 from "p5"
import { reloadWithNewSeed } from "./pageSeed"
import {
	isRecordingAnimation,
	recordAnimation,
	stepAnimation,
} from "./recordAnimation"
import { saveImage } from "./saveImage"

// Sets up common keyboard controls for p5 sketches
//
// Default controls:
// - 's': Save canvas as image
// - 'v': Save an 8 second MP4 of the animation
// - ' ' (space): New artwork, for a sketch that can make one (generateFn): writes a new ?seed=
//   in the URL and reloads the page, so that the URL always draws the picture on screen.
//   In the explorer, Space does what its "Paint again" button does (new colors too, unless locked)
export const setupKeyboardControls = (
	p: p5,
	config: {
		generateFn?: () => void
		saveFn?: (p: p5) => void
		customHandlers?: Record<string, () => void>
		algorithmName?: string
	} = {},
): (() => void) => {
	const {
		generateFn,
		algorithmName,
		saveFn = (p) => saveImage(p, algorithmName),
		customHandlers = {},
	} = config

	// For scripts/story.ts, which records a moving version headless, frame by frame
	Reflect.set(
		window,
		"__stepAnimation",
		(onFrame: Parameters<typeof stepAnimation>[1]) => stepAnimation(p, onFrame),
	)

	return (): void => {
		if (isRecordingAnimation()) return

		const key = p.key.toLowerCase()

		// Standard controls
		if (key === "s" && saveFn) {
			saveFn(p)
			return
		}

		if (key === "v") {
			void recordAnimation(p, algorithmName)
			return
		}

		if (key === " " && generateFn) {
			reloadWithNewSeed()
			return
		}

		// Handle any custom key bindings
		if (customHandlers[key]) {
			customHandlers[key]()
		}
	}
}
