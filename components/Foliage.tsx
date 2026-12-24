"use client"

import { useEffect, useRef } from "react"
import { drawFoliage, FOLIAGE_ROWS } from "@/lib/foliage"
import { windAt } from "@/lib/wind"

const PIXEL = 2 // CSS px per pixel
const FRAME_MS = 110

// A strip of undergrowth as wide as its parent, swaying in the wind.
export default function Foliage({ className = "" }: { className?: string }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
		let plants: Uint32Array = new Uint32Array(0)
		let image: ImageData | null = null

		const paint = (t: number) => {
			if (!image) return
			const w = image.width
			const out = new Uint32Array(image.data.buffer)
			for (let x = 0; x < w; x++) {
				const push = still ? 0 : windAt(x * PIXEL, t) * 2.2 + Math.sin(t * 2.1 + x / 9) * 0.45
				for (let y = 0; y < FOLIAGE_ROWS; y++) {
					const up = 1 - y / (FOLIAGE_ROWS - 1) // the tips move, the roots don't
					const from = x - Math.round(push * up * Math.sqrt(up) * 2)
					const c = from >= 0 && from < w ? plants[y * w + from] : 0
					out[y * w + x] = ((c & 0xff00ff00) | ((c >> 16) & 255) | ((c & 255) << 16)) >>> 0
				}
			}
			ctx.putImageData(image, 0, 0)
		}
		const build = () => {
			const w = Math.ceil(canvas.getBoundingClientRect().width / PIXEL)
			if (!w || w === image?.width) return
			canvas.width = w
			canvas.height = FOLIAGE_ROWS
			plants = drawFoliage(w)
			image = ctx.createImageData(w, FOLIAGE_ROWS)
			paint(0)
		}
		build()
		const sizes = new ResizeObserver(build)
		sizes.observe(canvas)

		let raf = 0
		let last = 0
		const step = (now: number) => {
			raf = requestAnimationFrame(step)
			if (now - last < FRAME_MS) return
			last = now
			paint(now / 1000)
		}
		const seen = new IntersectionObserver(([entry]) => {
			cancelAnimationFrame(raf)
			if (entry.isIntersecting && !still) raf = requestAnimationFrame(step)
		})
		seen.observe(canvas)
		return () => {
			seen.disconnect()
			sizes.disconnect()
			cancelAnimationFrame(raf)
		}
	}, [])

	return <canvas ref={canvasRef} className={`block w-full ${className}`} style={{ height: FOLIAGE_ROWS * PIXEL, imageRendering: "pixelated" }} aria-hidden="true" />
}
