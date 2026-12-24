import eyeUrl from "../data/images/eye2020/eye1.png?url"

// White almond-shaped stain (400 x 300) shared by the stain sketches
export const loadEye2020 = async (): Promise<HTMLImageElement> => {
	const img = new Image()
	img.src = eyeUrl
	await img.decode()
	return img
}
