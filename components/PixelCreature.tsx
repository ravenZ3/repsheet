"use client"

import { useEffect, useRef, useState } from "react"

// Original pixel-art slime critter — not based on any existing game's
// character design. Each row is a string of palette keys; "." is
// transparent. Grid is intentionally hand-drawn, not sourced.
const PALETTE: Record<string, string> = {
	".": "transparent",
	b: "#9f7aea", // body
	h: "#c4b5fd", // highlight
	s: "#6b46c1", // shade
	e: "#1a1333", // eye
}

const GRID = [
	"..hhbbbb..",
	".hbbbbbbs.",
	"bbbbbbbbbs",
	"bbebbbbebs",
	"bbbbbbbbbs",
	"bbbbbbbbbs",
	"bbbbbbbbbs",
	".sbbbbbbs.",
	"..ssssss..",
]

const PIXEL = 4

const QUOTES = [
	"wu wei.",
	"relax. just focus.",
	"it always works out.",
	"breathe. then solve.",
	"small steps, big progress.",
	"trust the process.",
	"one problem at a time.",
]

// Simple finite-state machine: REST (brief pause) -> either WALK (to a new
// spot) or THINK -> SPEAK (pause with a quote) -> WALK. Each transition
// picks its own randomized duration/target, so the critter reads as making
// independent decisions rather than looping a fixed script.
type State = "rest" | "walk" | "think" | "speak"

export default function PixelCreature() {
	const wrapRef = useRef<HTMLDivElement>(null)
	const facingRef = useRef<HTMLDivElement>(null)
	const svgRef = useRef<SVGSVGElement>(null)
	const [quote, setQuote] = useState<string | null>(null)
	const [thinking, setThinking] = useState(false)
	const rows = GRID.length
	const cols = GRID[0].length

	useEffect(() => {
		let cancelled = false
		let raf = 0
		let pos = 10 + Math.random() * 15

		const setLeft = (p: number) => {
			if (wrapRef.current) wrapRef.current.style.left = `${p}%`
		}
		const setFacing = (dir: 1 | -1) => {
			if (facingRef.current) facingRef.current.style.transform = `scaleX(${dir})`
		}
		const setHopping = (on: boolean) => {
			svgRef.current?.classList.toggle("animate-pixel-hop", on)
		}
		const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
		const walkTo = (target: number, speedPctPerSec: number) =>
			new Promise<void>((resolve) => {
				const start = performance.now()
				const startPos = pos
				const distance = target - startPos
				const durationMs = (Math.abs(distance) / speedPctPerSec) * 1000
				const tick = (now: number) => {
					if (cancelled) return resolve()
					const t = durationMs === 0 ? 1 : Math.min(1, (now - start) / durationMs)
					pos = startPos + distance * t
					setLeft(pos)
					if (t < 1) {
						raf = requestAnimationFrame(tick)
					} else {
						resolve()
					}
				}
				raf = requestAnimationFrame(tick)
			})

		setLeft(pos)

		async function runState(state: State): Promise<State> {
			switch (state) {
				case "walk": {
					const target = 2 + Math.random() * 90
					setFacing(target > pos ? 1 : -1)
					setHopping(true)
					await walkTo(target, 3 + Math.random() * 6)
					setHopping(false)
					// After arriving: mostly rest, sometimes stop to think.
					return Math.random() < 0.55 ? "think" : "rest"
				}
				case "rest":
					await wait(500 + Math.random() * 1200)
					return "walk"
				case "think":
					setThinking(true)
					await wait(500 + Math.random() * 700)
					setThinking(false)
					return "speak"
				case "speak":
					setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)])
					await wait(2800 + Math.random() * 1600)
					setQuote(null)
					await wait(300)
					return "walk"
			}
		}

		async function loop() {
			let state: State = "walk"
			while (!cancelled) {
				state = await runState(state)
			}
		}
		loop()

		return () => {
			cancelled = true
			cancelAnimationFrame(raf)
		}
	}, [])

	return (
		<div ref={wrapRef} className="absolute bottom-2 z-10 pointer-events-none" style={{ left: "10%" }}>
			{(quote || thinking) && (
				<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 whitespace-nowrap rounded-none border-2 border-black bg-white px-2 py-1 text-[9px] text-black shadow-[2px_2px_0_0_#000]">
					{thinking ? "···" : quote}
					<div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-r-2 border-b-2 border-black rotate-45 -mt-1" />
				</div>
			)}
			<div ref={facingRef} style={{ transformOrigin: "50% 100%" }}>
				<svg
					ref={svgRef}
					width={cols * PIXEL}
					height={rows * PIXEL}
					viewBox={`0 0 ${cols * PIXEL} ${rows * PIXEL}`}
					style={{ imageRendering: "pixelated", transformOrigin: "50% 100%" }}
				>
					{GRID.flatMap((row, y) =>
						row.split("").map((cell, x) =>
							cell === "." ? null : (
								<rect
									key={`${x}-${y}`}
									x={x * PIXEL}
									y={y * PIXEL}
									width={PIXEL}
									height={PIXEL}
									fill={PALETTE[cell]}
								/>
							)
						)
					)}
				</svg>
			</div>
		</div>
	)
}
