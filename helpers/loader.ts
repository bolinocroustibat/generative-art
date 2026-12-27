import p5 from "p5"

/**
 * Makes p5's loading spinner show while a sketch's setup runs. p5 adds the spinner before setup
 * and removes it after, but a setup that computes for seconds without awaiting anything blocks
 * the page before it is painted: the spinner never shows. This hook runs after p5's own and waits
 * until the browser has painted a frame. A background tab paints nothing and runs no
 * requestAnimationFrame: there the setup starts at once.
 */
export const showLoadingDuringSetup = (): void => {
	p5.registerAddon(
		(
			_p5: typeof p5,
			_fn: unknown,
			lifecycles: Record<string, () => Promise<void>>,
		): void => {
			lifecycles.presetup = () =>
				new Promise((resolve) => {
					if (document.visibilityState === "hidden") {
						resolve()
						return
					}
					// The second callback runs after the frame of the first one has been painted
					requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
				})
		},
	)
}
