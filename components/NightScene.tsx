"use client"

import { useEffect, useRef } from "react"
import { aurora, drawMirror, drawNight, inside, ripple, WATER_ROWS, waterline, WINDOW, type Scene } from "@/lib/nightScene"
import { bayer, drawTree, hash, TREE_SIZE } from "@/lib/sakuraTree"

const PIXEL = 2 // CSS px per pixel, as for the tree and petals
const HEIGHT = 810
const TEXT_WIDTH = 768 // the column of cards
const FRAME_MS = 130
const GLOW = 30 // reach of a lantern's light

// Stars, moon, hills, lanterns and a lake around the tree, across the whole window.
export default function NightScene({ className = "" }: { className?: string }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches

		let scene: Scene | null = null
		let night: Uint32Array = new Uint32Array(0)

		let mirror: Uint32Array = new Uint32Array(0)
		let water: ImageData | null = null
		let sky: ImageData | null = null
		let ticks = 0
		let glow: Uint32Array = new Uint32Array(0)
		const treePixels = drawTree()

		const lights = (t: number) => {
			if (!scene) return
			if (sky && ticks++ % 3 === 0) { // the northern lights move slowly
				aurora(scene, t, glow)
				const out = new Uint32Array(sky.data.buffer)
				for (let i = 0; i < out.length; i++) { // the lights show only through empty sky
					if (night[i]) glow[i] = 0
					const c = night[i] || (glow[i] ? 0xff000000 | glow[i] : 0)
					out[i] = ((c & 0xff00ff00) | ((c >> 16) & 255) | ((c & 255) << 16)) >>> 0
				}
			}
			if (sky) ctx.putImageData(sky, 0, 0)
			for (const [n, { x, y }] of scene.lanterns.entries()) {
				const flame = 0.8 + 0.12 * Math.sin(t * 7.3 + n * 2) + 0.08 * Math.sin(t * 17.1 + n)
				const cx = x, cy = y + WINDOW.y + 2, size = GLOW * 2 + 1
				const patch = ctx.createImageData(size, size)
				const out = new Uint32Array(patch.data.buffer)
				for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
					const X = cx - GLOW + i, Y = cy - GLOW + j
					if (X < 0 || X >= scene.w || Y < 0 || Y >= scene.h) continue
					const c = night[Y * scene.w + X]
					const d = Math.hypot(i - GLOW, j - GLOW) / GLOW
					const lit = X >= x + WINDOW.x && X < x + WINDOW.x + WINDOW.w && Y >= y + WINDOW.y && Y < y + WINDOW.y + WINDOW.h
					let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, a = c >>> 24
					if (lit) [r, g, b, a] = [255, Math.round(150 + 70 * flame), Math.round(70 + 50 * flame), 255]
					else {
						const warm = Math.pow(Math.max(0, 1 - d), 2) * flame
						if (warm * 1.3 > bayer(X, Y)) { r = Math.min(255, r + 92); g = Math.min(255, g + 42); b = Math.min(255, b + 18); a = 255 }
					}
					out[j * size + i] = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
				}
				ctx.putImageData(patch, cx - GLOW, cy - GLOW)
			}
			if (water) { // after the lanterns, whose light must not spill over the lake
				ripple(scene, mirror, glow, t, new Uint32Array(water.data.buffer))
				ctx.putImageData(water, 0, waterline(scene))
			}
			for (let i = 0; i < 26; i++) { // a few stars twinkle
				const x = Math.floor(hash(i, 91) * scene.w), y = Math.floor(hash(i, 92) * scene.horizon * 0.62)
				if (night[y * scene.w + x] || inside(scene.clear, x, y)) continue
				const v = 0.5 + 0.5 * Math.sin(t * (0.8 + hash(i, 93)) + i * 2.4)
				ctx.fillStyle = v > 0.6 ? "#efe6f2" : v > 0.25 ? "#8d839c" : "#3a3548"
				ctx.fillRect(x, y, 1, 1)
				if (v > 0.9 && i % 4 === 0) {
					ctx.fillStyle = "#5d566c"
					for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillRect(x + dx, y + dy, 1, 1)
				}
			}
		}

		const build = () => {
			const box = canvas.getBoundingClientRect()
			const tree = document.querySelector("[data-sakura-tree]")?.getBoundingClientRect()
			if (!tree || !box.width) return
			const w = Math.ceil(box.width / PIXEL), h = Math.ceil(HEIGHT / PIXEL)
			const at = (x: number, y: number) => ({ x: Math.round((tree.left - box.left + x * tree.width) / PIXEL), y: Math.round((tree.top - box.top + y * tree.width) / PIXEL) })
			const roomy = box.width >= 1024 // else the tree is only a faint backdrop
			const margin = (box.width - TEXT_WIDTH) / 2 / PIXEL
			const horizon = at(0, 0.93).y
			const gate = roomy && margin > 85 ? { x: Math.round(margin * 0.5) } : null
			canvas.width = w
			canvas.height = h
			// Behind the crown, or in the corner where the text needs the middle.
			const moon = roomy ? { x: Math.min(at(0.8, 0).x, w - 40), y: at(0, 0.13).y, r: 34 } : { x: w - 28, y: 27, r: 15 }
			const text = canvas.parentElement!.querySelector("h1")!.parentElement!.getBoundingClientRect()
			const clear = { x: Math.round(w / 2 - 112), y: Math.round((text.top - box.top) / PIXEL) - 2, w: 224, h: Math.round(text.height / PIXEL) + 14 }
			scene = { w, h, horizon, clear, gate, woods: roomy ? Math.round(margin - 4) : 0, moon, bank: { x: at(0.08, 0).x, w: Math.round((tree.width * 0.86) / PIXEL) }, lanterns: roomy ? [at(0.8, 0.9)] : [] }
			night = drawNight(scene)
			mirror = drawMirror(scene, night, { px: treePixels, size: TREE_SIZE, ...at(0, 0), scale: tree.width / TREE_SIZE / PIXEL })
			water = ctx.createImageData(w, WATER_ROWS)
			sky = ctx.createImageData(w, horizon)
			glow = new Uint32Array(w * horizon)
			ticks = 0
			const image = ctx.createImageData(w, h)
			const out = new Uint32Array(image.data.buffer)
			night.forEach((c, i) => { out[i] = ((c & 0xff00ff00) | ((c >> 16) & 255) | ((c & 255) << 16)) >>> 0 })
			ctx.putImageData(image, 0, 0)
			lights(0)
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
			lights(now / 1000)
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

	return (
		<canvas
			ref={canvasRef}
			className={`absolute left-1/2 w-screen -translate-x-1/2 pointer-events-none select-none ${className}`}
			style={{ height: HEIGHT, imageRendering: "pixelated" }}
			aria-hidden="true"
		/>
	)
}
