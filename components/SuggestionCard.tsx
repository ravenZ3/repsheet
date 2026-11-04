"use client"

import { Link as LinkIcon } from "pixelarticons/react"

// Same Minecraft item-rarity colors as PatternsClient.tsx's DIFF_COLOR, so a
// suggestion reads the same whether it's seen there or in the review queue.
const DIFF_COLOR: Record<string, string> = {
	Easy: "text-[#55ff55]",
	Medium: "text-[#5555ff] dark:text-[#8888ff]",
	Hard: "text-[#aa00aa] dark:text-[#dd66dd]",
}

/**
 * A not-yet-solved catalog suggestion, styled to match the nested problem
 * rows inside a pattern's AccordionContent on the Patterns page — a flat
 * divided row (status dot + name + difficulty), not a standalone card.
 */
export default function SuggestionCard({
	name,
	url,
	difficulty,
}: {
	name: string
	url: string
	difficulty: string
}) {
	return (
		<li className="flex items-center justify-between gap-3 py-2">
			<div className="flex items-center gap-2 min-w-0">
				<span className="h-1.5 w-1.5 rounded-full shrink-0 bg-gray-300 dark:bg-white/[0.15]" title="Not solved" />
				<a
					href={url}
					target="_blank"
					rel="noopener noreferrer"
					className="text-[13px] text-gray-500 dark:text-[#888] hover:text-gray-900 dark:hover:text-white flex items-center gap-1 truncate"
				>
					{name}
					<LinkIcon className="w-3 h-3 shrink-0" />
				</a>
			</div>
			<span className={`text-[11px] font-medium shrink-0 ${DIFF_COLOR[difficulty] ?? ""}`}>{difficulty}</span>
		</li>
	)
}
