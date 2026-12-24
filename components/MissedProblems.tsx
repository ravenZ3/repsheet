"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Link as LinkIcon } from "pixelarticons/react"
import { toast } from "sonner"
import { BTN_TEXT, CARD_TITLE, MC_BTN_DARK } from "@/lib/ui"
import type { MissedProblem } from "@/lib/missedProblems"

const SHOWN = 3

function whatHappened({ tries, contestDate }: MissedProblem) {
	const when = contestDate ? new Date(contestDate).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : null
	const what = tries > 0 ? `${tries} ${tries === 1 ? "try" : "tries"} in the contest` : "Didn't get to it"
	return when ? `${what}, ${when}` : what
}

/** No topics here on purpose: spotting the idea is part of the exercise. */
export function MissedList({ missed, checking, onCheck }: { missed: MissedProblem[]; checking: boolean; onCheck: () => void }) {
	const [all, setAll] = useState(false)
	const shown = all ? missed : missed.slice(0, SHOWN)
	return (
		<section className="bg-white dark:bg-[#111] p-3 sm:p-4 rounded-[16px] shadow-xl border border-gray-200 dark:border-white/[0.08]">
			<div className="flex items-start justify-between gap-3 mb-2">
				<div>
					<h2 className={CARD_TITLE}>Missed in contests</h2>
					<p className="text-[13px] text-gray-500 dark:text-[#999] mt-0.5">Close to your level. Try one for 40 minutes before reading the editorial.</p>
				</div>
				<button type="button" onClick={onCheck} disabled={checking} className={`${MC_BTN_DARK} ${BTN_TEXT} px-3 py-1.5 shrink-0`}>
					{checking ? "Checking..." : "I solved one"}
				</button>
			</div>
			<ul className={`divide-y divide-gray-100 dark:divide-white/[0.05] ${all ? "max-h-[320px] overflow-y-auto" : ""}`}>
				{shown.map((m) => (
					<li key={m.url} className="flex items-center justify-between gap-3 py-2">
						<div className="min-w-0">
							<a href={m.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[14px] font-medium text-gray-900 dark:text-[rgba(255,255,255,0.9)] hover:underline">
								<span className="truncate">{m.name}</span>
								<LinkIcon className="w-3 h-3 shrink-0 opacity-60" />
							</a>
							<p className="text-[12px] text-gray-500 dark:text-[#888]">{whatHappened(m)}</p>
						</div>
						<span className="text-[13px] tabular-nums text-gray-600 dark:text-[#aaa] shrink-0">{m.rating ?? "New"}</span>
					</li>
				))}
			</ul>
			{missed.length > SHOWN && (
				<button type="button" onClick={() => setAll(!all)} className="mt-1 text-[13px] text-gray-500 dark:text-[#999] hover:text-gray-900 dark:hover:text-white">
					{all ? "Show fewer" : `Show all ${missed.length}`}
				</button>
			)}
		</section>
	)
}

async function load(fresh: boolean): Promise<MissedProblem[]> {
	const res = await fetch(`/api/missed${fresh ? "?fresh=1" : ""}`)
	const body = await res.json().catch(() => null)
	if (!res.ok || !Array.isArray(body?.missed)) throw new Error(body?.error || "Could not load your contest problems")
	return body.missed
}

async function savedId(name: string): Promise<string | null> {
	const all = await fetch("/api/problem/all").then((r) => r.json()).catch(() => null)
	if (!Array.isArray(all)) return null
	return all.find((p: { id: string; name: string; platform: string | null }) => p.name === name && p.platform === "Codeforces")?.id ?? null
}

export default function MissedProblems() {
	const router = useRouter()
	const [missed, setMissed] = useState<MissedProblem[]>([])
	const [checking, setChecking] = useState(false)

	useEffect(() => {
		let gone = false
		// An extra on the dashboard: if Codeforces is down, leave it out.
		load(false).then((m) => { if (!gone) setMissed(m) }).catch(() => {})
		return () => { gone = true }
	}, [])

	// Import the new solve first, so it is there to rate and review.
	const check = useCallback(async () => {
		setChecking(true)
		try {
			const res = await fetch("/api/sync/codeforces", { method: "POST" })
			const body = await res.json().catch(() => null)
			if (!res.ok) throw new Error(body?.error || "Codeforces sync failed")
			const next = await load(true)
			const left = new Set(next.map((m) => m.name))
			const done = missed.filter((m) => !left.has(m.name))
			setMissed(next)
			if (done.length === 0) {
				toast("No new solves on Codeforces yet")
			} else {
				// Rate it while it is fresh: in the queue it would wait behind older reviews.
				const id = await savedId(done[0].name)
				toast.success(`Solved: ${done.map((m) => m.name).join(", ")}`, {
					duration: 15000,
					...(id && { action: { label: "Rate it now", onClick: () => router.push(`/problems?selected=${id}`) } }),
				})
			}
			router.refresh()
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Could not check Codeforces")
		} finally {
			setChecking(false)
		}
	}, [missed, router])

	if (missed.length === 0) return null
	return <MissedList missed={missed} checking={checking} onCheck={check} />
}
