"use client"
import React, { useState, useCallback, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Check, Loader, Calendar, Repeat, Link as LinkIcon, Chart, Star } from "pixelarticons/react"
import { toast } from "sonner"
import type { Problem } from "@prisma/client"
import { Difficulty } from "@prisma/client"
import { describeNextReview } from "@/lib/nextReview"
import RatingCircles from "@/components/RatingCircles"



interface ProblemReviewCardProps {
	problem: Problem
	onUpdate?: (id: string, updates: Partial<Problem> | null, isReview?: boolean) => void
    isSelected?: boolean
    isCompressed?: boolean
    onSelect?: () => void
    queueLabel?: string
    /** Hidden with the topics until the user asks: spotting the pattern is half the skill. */
    patternName?: string
    topicsShown?: boolean
    /** Topics or notes were opened before rating, so "hard" is suggested. */
    hinted?: boolean
    onShowTopics?: () => void
}

export default React.memo(function ProblemReviewCard({ problem, onUpdate, isSelected, isCompressed, onSelect, queueLabel, patternName, topicsShown, hinted, onShowTopics }: ProblemReviewCardProps) {
	const [optionsOpen, setShowOptions] = useState(false)
	const [pickedRating, setSelectedRating] = useState<number | null>(null)
	const showOptions = optionsOpen || Boolean(hinted)
	const selectedRating = pickedRating ?? (hinted ? 2 : null)
	const topics = [...new Set([...(patternName ? [patternName] : []), ...problem.category])]
	const [submitting, setSubmitting] = useState(false)
	const [isVisible, setIsVisible] = useState(true)
	const [isStarred, setIsStarred] = useState(problem.isStarred)

	// Same Minecraft item-rarity colors used on the Patterns/Dashboard pages
	// (DIFF_COLOR), so difficulty reads the same pixel-game palette everywhere.
	const diffPixelColor =
		problem.difficulty === Difficulty.Easy
			? "text-[#55ff55]"
			: problem.difficulty === Difficulty.Medium
			? "text-[#5555ff] dark:text-[#8888ff]"
			: "text-[#aa00aa] dark:text-[#dd66dd]"

	const handleReview = useCallback(async () => {
		if (!selectedRating) return
		setSubmitting(true)
		try {
			const response = await fetch("/review/mark", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ id: problem.id, rating: selectedRating }),
			})
			if (!response.ok) throw new Error("Failed to mark review.")
			const updatedProblem = await response.json()
			toast.success(`"${problem.name}" reviewed`, {
				// Now that they have tried it, name the pattern.
				description: [patternName ?? problem.category.slice(0, 3).join(", "), describeNextReview(updatedProblem?.nextReviewDate)].filter(Boolean).join(". ") || undefined,
			})
			setIsVisible(false)
			onUpdate?.(problem.id, updatedProblem, true)
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "An unknown error occurred.")
		} finally {
			setSubmitting(false)
		}
	}, [problem.id, problem.name, problem.category, patternName, selectedRating, onUpdate])

	const retrievability = useMemo(() => {
		if (!problem.lastReview || !problem.stability) return null
		const msPerDay = 1000 * 60 * 60 * 24
		const elapsedDays = (new Date().getTime() - new Date(problem.lastReview).getTime()) / msPerDay
		const r = Math.pow(1 + elapsedDays / (9 * problem.stability), -1)
		return Math.round(r * 100)
	}, [problem.lastReview, problem.stability])

	const formatDate = (date: Date | null) => {
		if (!date) return "N/A"
		return new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
	}

	const handleStarToggle = useCallback(async (e: React.MouseEvent) => {
		e.stopPropagation()
		const newVal = !isStarred
		setIsStarred(newVal)
		try {
			const res = await fetch(`/api/problem/${problem.id}`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ isStarred: newVal }),
			})
			if (!res.ok) throw new Error(await res.text())
			onUpdate?.(problem.id, await res.json(), false)
		} catch {
			setIsStarred(!newVal)
			toast.error("Failed to update star")
		}
	}, [isStarred, problem.id, onUpdate])

    const handleCardClick = (e: React.MouseEvent) => {
        // Prevent expanding panel if clicking on an interactive element
        const target = e.target as HTMLElement;
        if (target.closest('button') || target.closest('a') || target.closest('[role="combobox"]')) return;
        onSelect?.();
    }

	return (
		<AnimatePresence>
			{isVisible && (
				<motion.li
					initial={{ opacity: 0, y: 30, scale: 0.98 }}
					animate={{ opacity: 1, y: 0, scale: 1 }}
					exit={{ opacity: 0, x: -50, height: 0, marginBottom: 0 }}
					transition={{ duration: 0.3, ease: "easeOut" }}
					className="list-none"
				>
					{queueLabel && (
						<p className="text-[11px] font-semibold tracking-wider uppercase text-gray-400 dark:text-[#888] mb-1.5 px-1">{queueLabel}</p>
					)}
					<div
                        onClick={handleCardClick}
                        className={`rounded-[14px] transition-all duration-300 p-3 sm:p-3.5 flex flex-col justify-between gap-1.5 sm:gap-2.5 cursor-pointer relative overflow-hidden backdrop-blur-xl ${!isCompressed ? 'md:flex-row md:items-center md:gap-4' : ''} ${isSelected ? 'bg-white dark:bg-white/[0.08] border-gray-300 dark:border-white/[0.15] shadow-md border-l-[3px] border-l-red-500/50 ring-1 ring-red-500/10' : 'bg-white dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.06] shadow-sm hover:shadow-md hover:border-gray-300 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08] border-l-[1px]'}`}
                    >
						{isSelected && <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.15] to-transparent mix-blend-overlay pointer-events-none" />}
						
						{/* Left Side: Detail stack */}
						<div className="flex-1 min-w-0 flex flex-col gap-1 sm:gap-1.5">
							{/* Top row: Title and Badges */}
							<div className="flex items-center justify-between gap-3">
								<a
									href={problem.link || "#"}
									target="_blank"
									rel="noopener noreferrer"
									className={`min-w-0 font-medium tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] hover:text-black dark:hover:text-white transition-colors inline-flex items-center gap-2 truncate ${isCompressed ? 'text-[13px]' : 'text-[14px]'}`}
								>
									<span className="truncate">{problem.name}</span>
									{problem.link && <LinkIcon className="w-3.5 h-3.5 text-gray-400 dark:text-[#888] shrink-0" />}
								</a>
								<span className={`text-[12px] font-semibold shrink-0 ${diffPixelColor}`}>
									{problem.difficulty}
								</span>
							</div>

                            {topicsShown && topics.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {topics.map((cat) => (
                                        <span key={cat} className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-gray-200 dark:border-white/[0.08] text-gray-500 dark:text-[#888] bg-gray-50 dark:bg-white/[0.03] whitespace-nowrap">
                                            {cat}
                                        </span>
                                    ))}
                                </div>
                            )}

							{/* Separator Line */}
							<div className="w-full h-px bg-gray-100 dark:bg-white/[0.06]" />

							<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-medium text-gray-500 dark:text-[#888]">
								<div className="flex items-center gap-1.5" title="Next Review Date">
									<Calendar className="w-3.5 h-3.5 opacity-70" />
									<span>{formatDate(problem.nextReviewDate)}</span>
								</div>
								<div className="flex items-center gap-1.5" title="Total Reviews Done">
									<Repeat className="w-3.5 h-3.5 opacity-70" />
									<span>{problem.reviewCount ?? 0} Reviews</span>
								</div>
                                {retrievability !== null && (
                                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400/90 font-bold" title="Memory Retrievability">
                                        <Chart className="w-3.5 h-3.5" />
                                        <span>{retrievability}% Mem</span>
                                    </div>
                                )}

								{!topicsShown && topics.length > 0 && (
									<button type="button" onClick={onShowTopics} title="Shows the topics and suggests rating it hard" className="underline underline-offset-2 decoration-dotted hover:text-gray-900 dark:hover:text-white transition-colors">
										Hint
									</button>
								)}

								{/* Left side aligned Badges for mobile, or if compressed */}
								<div className={`${!isCompressed ? 'md:hidden' : ''} flex items-center gap-2`}>
									{problem.isStuck && (
										<div className="px-2.5 py-0.5 border rounded-full text-[11px] font-medium tracking-wide bg-red-50 dark:bg-rose-500/[0.04] border-red-200 dark:border-rose-500/20 text-red-600 dark:text-rose-400">
											Stuck
										</div>
									)}
									{problem.platformRating && (
										<div className="px-2 py-0.5 rounded-[6px] text-[10px] font-bold border border-[#2B73FF]/30 bg-[#2B73FF]/10 text-[#2B73FF] dark:border-[#2B73FF]/40 dark:bg-[#2B73FF]/20 dark:text-[#5F9CFF] font-mono tracking-wide">
											{problem.platformRating}
										</div>
									)}
								</div>
							</div>
						</div>

						{/* Right Side: Status Badges and Actions */}
						<div className={`flex flex-col items-end justify-between gap-2 self-stretch ${!isCompressed ? 'md:w-auto' : 'w-full'}`}>

							{/* Badges on Desktop */}
                            {!isCompressed && (problem.isStuck || problem.platformRating) && (
							    <div className="hidden md:flex items-center gap-2.5">
								    {problem.isStuck && (
									    <div className="px-2.5 py-0.5 border rounded-full text-[11px] font-medium tracking-wide bg-red-50 dark:bg-rose-500/[0.04] border-red-200 dark:border-rose-500/20 text-red-600 dark:text-rose-400">
										    Stuck
									    </div>
								    )}
									{problem.platformRating && (
										<div className="px-2 py-0.5 rounded-[6px] text-[10px] font-bold border border-[#2B73FF]/30 bg-[#2B73FF]/10 text-[#2B73FF] dark:border-[#2B73FF]/40 dark:bg-[#2B73FF]/20 dark:text-[#5F9CFF] font-mono tracking-wide">
											{problem.platformRating}
										</div>
									)}
							    </div>
                            )}

							{/* Action Control */}
							{/* On wide cards the circles show right away; on phones and the narrow
							    card a "How hard?" button opens them first. Wherever the circles
							    show, top-align so the star and check line up with the circles
							    rather than circles plus their labels. */}
							<div className={`flex ${showOptions ? 'items-start' : isCompressed ? 'items-center' : 'items-center md:items-start'} gap-2 w-full mt-auto ${!isCompressed ? 'md:w-auto' : ''}`}>
								<button
									onClick={handleStarToggle}
									className={`p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/[0.08] transition-colors shrink-0 ${showOptions ? "mt-0.5 sm:mt-1" : isCompressed ? "" : "md:mt-1"}`}
									title={isStarred ? "Unstar" : "Star"}
								>
									<Star className={`w-4 h-4 transition-colors ${isStarred ? "fill-yellow-400 text-yellow-400" : "text-gray-400 dark:text-[#555]"}`} />
								</button>

								{!showOptions && (
									<button
										type="button"
										onClick={(e) => { e.stopPropagation(); setShowOptions(true) }}
										className={`bg-white dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.08] shadow-sm text-[13px] font-medium text-gray-700 dark:text-[rgba(255,255,255,0.9)] rounded-md flex-1 h-8 hover:border-gray-300 dark:hover:border-white/[0.15] transition-colors ${isCompressed ? '' : 'md:hidden'}`}
									>
										How hard?
									</button>
								)}
								<div className={`flex-1 justify-end ${showOptions ? 'flex' : isCompressed ? 'hidden' : 'hidden md:flex'}`}>
									<RatingCircles value={selectedRating} onChange={setSelectedRating} disabled={submitting} className="justify-end" />
								</div>

								<button
									onClick={handleReview}
									disabled={submitting || !selectedRating}
									aria-label="Submit rating"
									title={selectedRating ? "Submit rating" : "Pick how hard it was first"}
									className={`p-0 flex items-center justify-center bg-gray-900 text-white hover:bg-black dark:bg-white dark:text-black dark:hover:bg-white/90 shadow-sm transition-all active:scale-95 shrink-0 hover:shadow-md rounded-md h-8 w-8 disabled:opacity-40 disabled:pointer-events-none ${showOptions ? 'sm:h-9 sm:w-9' : isCompressed ? '' : 'md:h-9 md:w-9'}`}
								>
									{submitting ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-4 h-4" />}
								</button>
							</div>
						</div>

					</div>
				</motion.li>
			)}
		</AnimatePresence>
	)
})
