"use client"

import { useEffect, useRef } from "react"

// Physics-driven falling sakura petals: real gravity, a slowly shifting
// ambient wind, and occasional random gusts — not a scripted CSS drift.
// Drawn on a canvas, animated with requestAnimationFrame.

const PETAL_COUNT = 22
const GRAVITY = 0.014
const MAX_FALL_SPEED = 0.85
const BASE_SWAY_SPEED = 0.015
const GUST_CHANCE_PER_FRAME = 0.003 // ~once every ~5-6s at 60fps
const GUST_DECAY = 0.965

interface Petal {
	x: number
	y: number
	vy: number
	size: number
	rotation: number
	rotationSpeed: number
	swayPhase: number
	swaySpeed: number
	swayAmp: number
}

// The sakura tree (img in page.tsx) sits behind the hero+pills block,
// centered at 58% of the container width (a slight right offset) at every
// screen size — this is the canopy region petals should originate from.
function canopyBounds(width: number) {
	const treeWidth = Math.min(384, width * 0.35) * 0.7 // canopy, not the full trunk/ground width
	const center = width * 0.58
	return { xMin: center - treeWidth / 2, xMax: center + treeWidth / 2 }
}

function spawnPetal(width: number, initialY: number): Petal {
	const { xMin, xMax } = canopyBounds(width)
	return {
		x: xMin + Math.random() * (xMax - xMin),
		y: initialY,
		vy: 0.15 + Math.random() * 0.2,
		size: 14 + Math.random() * 12,
		rotation: Math.random() * Math.PI * 2,
		rotationSpeed: (Math.random() - 0.5) * 0.03,
		swayPhase: Math.random() * Math.PI * 2,
		swaySpeed: BASE_SWAY_SPEED * (0.6 + Math.random() * 0.8),
		swayAmp: 0.4 + Math.random() * 0.6,
	}
}

export default function SakuraPetals() {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		if (!canvas) return
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
		const maybeCtx = canvas.getContext("2d")
		if (!maybeCtx) return
		// Typed as non-null so the hoisted draw helpers below keep the narrowing.
		const ctx: CanvasRenderingContext2D = maybeCtx

		const dpr = window.devicePixelRatio || 1
		// Spans the full height of the positioned parent (the page's content
		// wrapper, not the whole document — that would include the navbar
		// above it) and is absolute, not fixed, so petals scroll with content
		// instead of staying pinned to the screen.
		const parent = canvas.offsetParent as HTMLElement | null
		let width = parent?.clientWidth ?? window.innerWidth
		let height = parent?.scrollHeight ?? window.innerHeight

		const resize = () => {
			width = parent?.clientWidth ?? window.innerWidth
			height = parent?.scrollHeight ?? window.innerHeight
			canvas.width = width * dpr
			canvas.height = height * dpr
			canvas.style.width = `${width}px`
			canvas.style.height = `${height}px`
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
		}
		resize()
		window.addEventListener("resize", resize)
		// Content (accordions, data loading) can change page height without a
		// window resize event, so also watch the content wrapper directly.
		const resizeObserver = new ResizeObserver(resize)
		if (parent) resizeObserver.observe(parent)

		const img = new Image()
		img.src = "/textures/sakura-petals.png"

		// Spread initial petals across the whole page height so the page
		// reads as "already raining" instead of starting empty below the fold.
		const petals: Petal[] = Array.from({ length: PETAL_COUNT }, () => spawnPetal(width, Math.random() * height))

		// Ambient wind: a slow sine drift plus an occasional decaying gust
		// layered on top, so the horizontal push never looks mechanical.
		let time = 0
		let gust = 0
		let cancelled = false
		let raf = 0

		function step() {
			time += 1
			if (Math.random() < GUST_CHANCE_PER_FRAME) {
				gust += (0.6 + Math.random() * 0.8) * (Math.random() < 0.5 ? -1 : 1)
			}
			gust *= GUST_DECAY
			const ambientWind = Math.sin(time * 0.0025) * 0.25

			ctx.clearRect(0, 0, width, height)
			for (const p of petals) {
				p.vy = Math.min(p.vy + GRAVITY, MAX_FALL_SPEED)
				p.swayPhase += p.swaySpeed
				const sway = Math.sin(p.swayPhase) * p.swayAmp
				p.x += ambientWind + gust * 0.4 + sway
				p.y += p.vy
				p.rotation += p.rotationSpeed + gust * 0.01

				if (p.y > height + 20 || p.x < -40 || p.x > width + 40) {
					const fresh = spawnPetal(width, -20)
					p.x = fresh.x
					p.y = fresh.y
					p.vy = fresh.vy
					p.size = fresh.size
					p.swayPhase = fresh.swayPhase
					p.swaySpeed = fresh.swaySpeed
					p.swayAmp = fresh.swayAmp
					continue
				}

				if (img.complete) {
					ctx.save()
					ctx.translate(p.x, p.y)
					ctx.rotate(p.rotation)
					ctx.globalAlpha = 0.85
					ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size)
					ctx.restore()
				}
			}

			if (!cancelled) raf = requestAnimationFrame(step)
		}
		raf = requestAnimationFrame(step)

		return () => {
			cancelled = true
			cancelAnimationFrame(raf)
			window.removeEventListener("resize", resize)
			resizeObserver.disconnect()
		}
	}, [])

	return (
		<canvas
			ref={canvasRef}
			className="absolute inset-x-0 top-0 pointer-events-none z-[4]"
			aria-hidden="true"
		/>
	)
}
