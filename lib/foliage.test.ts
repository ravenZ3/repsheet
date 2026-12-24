import { describe, expect, it } from "vitest"
import { drawFoliage, FOLIAGE_ROWS } from "./foliage"

describe("foliage", () => {
	it("draws the same plants every time, rooted along the whole row", () => {
		const a = drawFoliage(600)
		expect(a).toEqual(drawFoliage(600))
		const rooted = a.subarray((FOLIAGE_ROWS - 1) * 600).filter(Boolean).length
		expect(rooted).toBeGreaterThan(500)
	})

	it("keeps the top edge free, so no plant is cut off", () => {
		expect(drawFoliage(1200).subarray(0, 1200).some(Boolean)).toBe(false)
	})
})
