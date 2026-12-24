// app/components/ReviewPageContent.tsx

"use client"
import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import type { Problem } from "@prisma/client"
import { Silkscreen } from "next/font/google"
import ProblemReviewCard from "./ProblemReviewCard"
import ProblemDetailPanel from "./ProblemDetailPanel"
import SuggestionCard from "./SuggestionCard"
import { AnimatePresence, motion } from "framer-motion"
import { useCallback } from "react"

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"] })

// Minecraft GUI stone-panel bevel — same treatment used on the dashboard
// and patterns page (recessed = sunken HUD-readout look).
const MC_PANEL_RECESSED = "rounded-none bg-[#3a3a3a] shadow-[inset_-2px_-2px_0_0_#ffffff33,inset_2px_2px_0_0_#00000080,2px_2px_0_0_#000]"

export interface PracticeSuggestion {
	name: string
	url: string
	difficulty: string
}

// Labels which lane a queue item came from — a pattern's representative
// problem vs. an individually-tracked starred problem. Keyed by problem id;
// a plain record (not a Map) since this crosses the server/client boundary.
export interface QueueMeta {
	kind: "pattern" | "starred"
	patternName?: string
}

interface ReviewPageContentProps {
	problems: Problem[]
	reviewedToday: number
    backlog: number
	error: string | null
    topicFocus?: string
    focusTitle?: string
    suggestions?: PracticeSuggestion[]
    queueMeta?: Record<string, QueueMeta>
}

export default function ReviewPageContent({
	problems: initialProblems,
	reviewedToday: initialReviewedToday,
    backlog,
	error,
    topicFocus,
    focusTitle,
    suggestions,
    queueMeta,
}: ReviewPageContentProps) {
	// 2. Instantiate the router
	const router = useRouter()
	const [problems, setProblems] = useState<Problem[]>(initialProblems)
	const [reviewedCount, setReviewedCount] = useState<number>(initialReviewedToday)
    const [selectedId, setSelectedId] = useState<string | null>(null)
	// What each problem has given away so far.
	const [hints, setHints] = useState<Record<string, { topics?: boolean; notes?: boolean }>>({})
	const reveal = useCallback((id: string, what: "topics" | "notes") => {
		setHints((h) => ({ ...h, [id]: { ...h[id], [what]: true } }))
	}, [])

    const selectedProblem = useMemo(() => problems.find(p => p.id === selectedId) || null, [problems, selectedId]);

	const handleProblemUpdate = useCallback((
		updatedProblemId: string,
		updates: Partial<Problem> | null,
		isReview: boolean = true
	) => {
		if (isReview) {
			// Instant client-side feedback for a great UX when marking complete
			setReviewedCount((currentCount) => currentCount + 1)
			setProblems((currentProblems) =>
				currentProblems.filter((p) => p.id !== updatedProblemId)
			)
            if (selectedId === updatedProblemId) setSelectedId(null);
		} else if (updates) {
			// If it's just a metadata update (like saving notes), keep it in the queue but update the text visually
			setProblems((currentProblems) =>
				currentProblems.map((p) => p.id === updatedProblemId ? { ...p, ...updates } as Problem : p)
			)
		}

		// 3. Trigger a server data refresh
		// This will re-run the `app/review/page.tsx` data fetching
		// and update any part of the UI that depends on it,
		// including layouts, without a full page reload.
		router.refresh()
	}, [router, selectedId])

	// Stable identity so ProblemDetailPanel's autosave effects (which key off
	// this callback's identity via `saveNotes`/`debouncedSave`) don't get torn
	// down and rebuilt on every render.
	const handleNotesUpdate = useCallback((id: string, updates: Partial<Problem>) => {
		handleProblemUpdate(id, updates, false)
	}, [handleProblemUpdate])

	if (error) {
		return <p className="text-center text-red-500 py-8">Error: {error}</p>
	}

	return (
		<div className="container mx-auto p-4 md:p-6 max-w-6xl relative z-0">
			{(focusTitle || topicFocus) && (
				<div className="flex items-center justify-center gap-3 mb-4">
					<span className="text-[13px] text-gray-500 dark:text-[#888]">
						Focused on <span className="font-semibold text-gray-900 dark:text-white">{focusTitle ?? topicFocus}</span>
					</span>
					<button
						onClick={() => router.push("/review")}
						className="text-[12px] font-medium px-2.5 py-1 rounded-[6px] border border-gray-200 dark:border-white/[0.1] text-gray-600 dark:text-[#aaa] hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors"
					>
						Clear focus
					</button>
				</div>
			)}

			<div className={`${pixelFont.className} grid grid-cols-3 gap-2 sm:gap-3 mb-5 max-w-sm mx-auto`}>
				{[
					{ value: problems.length, label: (topicFocus || focusTitle) ? "In queue" : "Due today", color: "text-white" },
					{ value: reviewedCount, label: "Reviewed", color: "text-[#55ff55]" },
					{ value: `+${backlog}`, label: "Backlog", color: backlog > 0 ? "text-[#ff5555]" : "text-white" },
				].map(({ value, label, color }) => (
					<div key={label} className={`${MC_PANEL_RECESSED} flex flex-col items-center justify-center min-h-[48px] sm:min-h-[54px] gap-0.5 px-2 py-1.5`}>
						<p className={`text-[18px] sm:text-[22px] leading-none ${color}`}>{value}</p>
						<p className="font-sans text-[11px] sm:text-[12px] font-medium text-[#bbb]">{label}</p>
					</div>
				))}
			</div>

			<div className="flex flex-col md:flex-row gap-6 relative items-start">
				<div 
                   className={`transition-[width] ease-[cubic-bezier(0.16,1,0.3,1)] w-full ${selectedId ? "duration-500 md:w-[40%]" : "duration-0 transition-none md:w-full"}`}
                   style={{ willChange: "width" }}
                >
					<ul className="space-y-4">
						{problems.length > 0 ? (
							problems.map((problem) => {
								const meta = queueMeta?.[problem.id]
								const hint = hints[problem.id]
								return (
									<ProblemReviewCard
										key={problem.id}
										problem={problem}
										isSelected={selectedId === problem.id}
										isCompressed={!!selectedId}
										onSelect={() => setSelectedId(selectedId === problem.id ? null : problem.id)}
										onUpdate={handleProblemUpdate}
										queueLabel={meta?.kind === "starred" ? "Starred" : undefined}
										patternName={meta?.patternName}
										topicsShown={hint?.topics}
										hinted={Boolean(hint)}
										onShowTopics={() => reveal(problem.id, "topics")}
									/>
								)
							})
						) : (
							<div className="text-center py-16">
								<img
									src="/textures/critters/cat-hummingbird.gif"
									alt=""
									width={110}
									height={110}
									className="mx-auto mb-4"
									aria-hidden="true"
								/>
								<h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 [font-family:var(--font-merriweather)]">
									All Done for Today!
								</h2>
								<p className="text-gray-600 dark:text-gray-400 mt-2">
									You&apos;ve reviewed {reviewedCount} {reviewedCount === 1 ? "problem" : "problems"}{" "}
									today. Come back tomorrow for more!
								</p>
							</div>
						)}
					</ul>
				</div>
                
				{/* Desktop Detail Panel (Side-by-Side Slide in) */}
				<AnimatePresence>
					{selectedProblem && (
						<motion.div
							initial={{ opacity: 0, x: 20 }}
							animate={{ opacity: 1, x: 0 }}
							exit={{ opacity: 0, transition: { duration: 0 } }}
							transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
							className="hidden md:block sticky top-24 h-[calc(100vh-120px)] flex-1 min-w-0 overflow-hidden rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.05] backdrop-blur-3xl shadow-2xl relative"
							style={{ willChange: "transform, opacity", boxShadow: "0 0 0 1px rgba(255,255,255,0.03), 0 24px 48px -12px rgba(0,0,0,0.5)" }}
						>
							<div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent mix-blend-overlay z-20 pointer-events-none" />
                            <div className="w-full h-full overflow-y-auto overflow-x-auto">
							    <ProblemDetailPanel
								    problem={selectedProblem}
								    onClose={() => setSelectedId(null)}
								    onUpdate={(id, updates) => handleProblemUpdate(id, updates, false)}
								    notesHidden={!hints[selectedProblem.id]?.notes}
								    onShowNotes={() => reveal(selectedProblem.id, "notes")}
							    />
                            </div>
						</motion.div>
					)}
				</AnimatePresence>

				{/* Mobile Bottom Sheet Overlay */}
				<AnimatePresence>
					{selectedProblem && (
						<>
							{/* Backdrop */}
							<motion.div
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0, transition: { duration: 0 } }}
								onClick={() => setSelectedId(null)}
								className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
							/>
							{/* Bottom Sheet Modal */}
							<motion.div
								initial={{ y: "100%" }}
								animate={{ y: 0 }}
								exit={{ y: "100%", transition: { duration: 0 } }}
								transition={{ type: "spring", damping: 26, stiffness: 300 }}
								className="fixed bottom-0 left-0 right-0 z-50 h-[92vh] bg-white dark:bg-white/[0.04] border-t border-gray-200 dark:border-white/[0.08] rounded-t-[32px] shadow-2xl md:hidden overflow-hidden flex flex-col pt-3 backdrop-blur-2xl"
                                style={{ willChange: "transform" }}
							>
								<div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.1] to-transparent mix-blend-overlay z-20 pointer-events-none" />
								{/* Pull Handle Indicator */}
								<div className="w-full flex justify-center pb-2 flex-shrink-0 cursor-grab active:cursor-grabbing">
									<div className="w-12 h-1.5 bg-gray-300 dark:bg-gray-700/80 rounded-full" />
								</div>
								
								<div className="w-full flex-1 overflow-y-auto">
									<ProblemDetailPanel
										problem={selectedProblem}
										onClose={() => setSelectedId(null)}
										onUpdate={handleNotesUpdate}
										notesHidden={!hints[selectedProblem.id]?.notes}
										onShowNotes={() => reveal(selectedProblem.id, "notes")}
									/>
								</div>
							</motion.div>
						</>
					)}
				</AnimatePresence>
			</div>

			{suggestions && suggestions.length > 0 && (
				<div className="mt-8">
					<h3 className="text-[13px] font-semibold uppercase tracking-wide text-gray-400 dark:text-[#666] mb-3">
						Not yet solved · {suggestions.length}
					</h3>
					<div className="no-scrollbar max-h-[50vh] overflow-y-auto pr-1 border border-gray-200 dark:border-white/[0.08] rounded-[12px] px-4 bg-white dark:bg-white/[0.03]">
						<ul className="divide-y divide-gray-100 dark:divide-white/[0.05]">
							{suggestions.map((s) => (
								<SuggestionCard key={s.url} name={s.name} url={s.url} difficulty={s.difficulty} />
							))}
						</ul>
					</div>
				</div>
			)}
		</div>
	)
}
