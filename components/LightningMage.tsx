"use client"

import { useEffect, useRef, useState } from "react"

// CraftPix "Lightning Mage" free sprite pack — sheets are horizontal strips
// of 128x128 frames, all facing right by default.
const SHEETS: Record<string, { src: string; frames: number; fps: number }> = {
	idle: { src: "/textures/lightning-mage/Idle.png", frames: 7, fps: 5 },
	walk: { src: "/textures/lightning-mage/Walk.png", frames: 7, fps: 6 },
	run: { src: "/textures/lightning-mage/Run.png", frames: 8, fps: 8 },
	jump: { src: "/textures/lightning-mage/Jump.png", frames: 8, fps: 7 },
	light_ball: { src: "/textures/lightning-mage/Light_ball.png", frames: 7, fps: 6 },
	attack_1: { src: "/textures/lightning-mage/Attack_1.png", frames: 10, fps: 2.5 },
	attack_2: { src: "/textures/lightning-mage/Attack_2.png", frames: 4, fps: 1.8 },
}

const FRAME_SIZE = 128
const DISPLAY_SIZE = 96
// Each 128px sprite frame has the character's head starting around y=65
// (the rest is empty headroom for attack/jump swings), so the speech
// bubble anchors near the head instead of the full frame's top.
const HEAD_TOP_PX = 65
const QUOTE_BOTTOM = DISPLAY_SIZE - HEAD_TOP_PX * (DISPLAY_SIZE / FRAME_SIZE) + 4

const QUOTES = [
	"we will not accept defeat.",
	"believe in hard work.",
	"discipline beats motivation.",
	"every rep counts.",
	"stay consistent.",
	"small gains, every day.",
	"focus. execute. repeat.",
]

type Action = keyof typeof SHEETS

// Finite-state loop: idle briefly, then randomly walk/run to a new spot,
// jump, or cast light_ball in place, so the sequence doesn't read as a
// fixed script.
export default function LightningMage() {
	const wrapRef = useRef<HTMLDivElement>(null)
	const facingRef = useRef<HTMLDivElement>(null)
	const [action, setAction] = useState<Action>("idle")
	const [frame, setFrame] = useState(0)
	const [quote, setQuote] = useState<string | null>(null)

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
		const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

		const moveTo = (target: number, speedPctPerSec: number) =>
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
					if (t < 1) raf = requestAnimationFrame(tick)
					else resolve()
				}
				raf = requestAnimationFrame(tick)
			})

		setLeft(pos)

		async function playAction(a: Action, durationMs: number) {
			setAction(a)
			const { frames, fps } = SHEETS[a]
			const start = performance.now()
			while (!cancelled && performance.now() - start < durationMs) {
				const elapsed = performance.now() - start
				setFrame(Math.floor(elapsed / (1000 / fps)) % frames)
				await wait(1000 / fps)
			}
			setFrame(0)
		}

		// Each movement action's wait loop runs indefinitely (99999ms cap);
		// Promise.race lets moveTo's actual arrival end it early.
		async function loop() {
			while (!cancelled) {
				await playAction("idle", 900 + Math.random() * 1400)
				if (cancelled) break

				if (Math.random() < 0.3) {
					setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)])
					await playAction("idle", 2400 + Math.random() * 1200)
					setQuote(null)
					if (cancelled) break
				}

				const roll = Math.random()
				if (roll < 0.35) {
					const target = 2 + Math.random() * 90
					setFacing(target > pos ? 1 : -1)
					await Promise.race([playAction("walk", 99999), moveTo(target, 5 + Math.random() * 3)])
				} else if (roll < 0.55) {
					const target = 2 + Math.random() * 90
					setFacing(target > pos ? 1 : -1)
					await Promise.race([playAction("run", 99999), moveTo(target, 10 + Math.random() * 5)])
				} else if (roll < 0.68) {
					await playAction("jump", 1150)
				} else if (roll < 0.81) {
					await playAction("light_ball", 1800)
				} else if (roll < 0.91) {
					await playAction("attack_1", 4000)
				} else {
					await playAction("attack_2", 2250)
				}
			}
		}

		loop()

		return () => {
			cancelled = true
			cancelAnimationFrame(raf)
		}
	}, [])

	const sheet = SHEETS[action]
	const scale = DISPLAY_SIZE / FRAME_SIZE

	return (
		<div ref={wrapRef} className="absolute bottom-2 z-10 pointer-events-none" style={{ left: "10%" }}>
			{quote && (
				<div
					className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-none border-2 border-black bg-white px-2 py-1 text-[9px] text-black shadow-[2px_2px_0_0_#000]"
					style={{ bottom: QUOTE_BOTTOM }}
				>
					{quote}
					<div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-r-2 border-b-2 border-black rotate-45 -mt-1" />
				</div>
			)}
			<div ref={facingRef} style={{ transformOrigin: "50% 100%" }}>
				<div
					style={{
						width: DISPLAY_SIZE,
						height: DISPLAY_SIZE,
						overflow: "hidden",
						imageRendering: "pixelated",
					}}
				>
					<div
						style={{
							width: FRAME_SIZE,
							height: FRAME_SIZE,
							backgroundImage: `url(${sheet.src})`,
							backgroundPosition: `-${frame * FRAME_SIZE}px 0`,
							transform: `scale(${scale})`,
							transformOrigin: "top left",
							imageRendering: "pixelated",
						}}
					/>
				</div>
			</div>
		</div>
	)
}
