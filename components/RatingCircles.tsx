"use client"

import { pixelFont } from "@/lib/ui"

// One circle per FSRS rating with its name underneath. The hints describe what
// happened, not how it felt, because FSRS is only as good as the ratings. Dark-to-light tracks
// felt difficulty (Again worst, Easy best); circle 1 is light enough, with a
// faint border, to stay visible on the dark card.
export const RATING_OPTIONS = [
	{ value: 1, label: "Again", hint: "Couldn't solve it", bg: "#4a4a4a", text: "#ffffff" },
	{ value: 2, label: "Hard", hint: "Needed a hint or a long struggle", bg: "#737373", text: "#ffffff" },
	{ value: 3, label: "Good", hint: "Solved it alone", bg: "#d4d4d4", text: "#1a1a1a" },
	{ value: 4, label: "Easy", hint: "Saw it at once", bg: "#ffffff", text: "#1a1a1a" },
] as const

export default function RatingCircles({
	value,
	onChange,
	disabled,
	className = "",
}: {
	value: number | null
	onChange: (rating: number) => void
	disabled?: boolean
	className?: string
}) {
	return (
		<div role="radiogroup" aria-label="How hard was it?" className={`flex items-start gap-1.5 sm:gap-2 ${className}`}>
			{RATING_OPTIONS.map((opt) => (
				<div key={opt.value} className="flex flex-col items-center gap-1">
					<button
						type="button"
						disabled={disabled}
						onClick={(e) => { e.stopPropagation(); onChange(opt.value) }}
						role="radio"
						aria-checked={value === opt.value}
						aria-label={`${opt.value}: ${opt.label}, ${opt.hint}`}
						title={opt.hint}
						style={{ backgroundColor: opt.bg, color: opt.text }}
						className={`${pixelFont.className} w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[13px] shrink-0 border transition-transform active:scale-90 disabled:opacity-50 disabled:cursor-not-allowed ${value === opt.value ? "border-blue-500 ring-2 ring-blue-500/50 scale-110" : "border-white/25"}`}
					>
						{opt.value}
					</button>
					<span aria-hidden="true" className={`text-[10px] leading-none ${value === opt.value ? "text-white" : "text-[#888]"}`}>
						{opt.label}
					</span>
				</div>
			))}
		</div>
	)
}
