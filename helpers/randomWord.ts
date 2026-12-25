/// <reference types="vite/client" />

// Words that do not exist, from the word generator's API. It only answers the origins it allows
// (CORS): the dev server proxies it under /word-generator, and a built site needs its origin in
// the API's ALLOW_ORIGINS. A sketch still needs a fallback for when this returns null.

export type WordLanguage = "en" | "fr"

const API_URL = import.meta.env.DEV
	? "/word-generator/api"
	: "https://word-generator.adriencarpentier.com/api"
const TIMEOUT_MS = 3000

const isWordResponse = (value: unknown): value is { string: string } =>
	typeof value === "object" &&
	value !== null &&
	"string" in value &&
	typeof value.string === "string" &&
	value.string.length > 0

/**
 * Fetches a random invented word in the given language.
 * @returns the word, or null when the API cannot be reached, refuses the origin, or times out
 */
export const getRandomWord = async (
	language: WordLanguage = "en",
): Promise<string | null> => {
	try {
		const response = await fetch(
			`${API_URL}/${language}/word/get?defined=false`,
			{ signal: AbortSignal.timeout(TIMEOUT_MS) },
		)
		if (!response.ok) return null
		const data: unknown = await response.json()
		return isWordResponse(data) ? data.string : null
	} catch {
		return null
	}
}
