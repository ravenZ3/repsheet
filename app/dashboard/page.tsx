import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/authOptions"
import { redirect } from "next/navigation"
import DashboardCharts from "@/components/DashboardCharts"
import OnboardingPanel from "@/components/OnboardingPanel"
import FocusChips from "@/components/FocusChips"
import Fireflies from "@/components/Fireflies"
import Foliage from "@/components/Foliage"
import LightningMage from "@/components/LightningMage"
import { resolveFocusChips } from "@/lib/focusChips"
import { buildGlobalQueue, dueCounts } from "@/lib/reviewQueue"
import { getCatalog } from "@/lib/patterns"
import { countReviewedToday } from "@/lib/reviewedToday";
import { dayKeyIn, userDay } from "@/lib/userDay"
import TimezoneSync from "@/components/TimezoneSync"
import MissedProblems from "@/components/MissedProblems"

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ platform?: string }> }) {
	const session = await getServerSession(authOptions)
	if (!session || !session.user?.id) {
		redirect("/login")
	}

	const totalProblemCount = await prisma.problem.count({ where: { userId: session.user.id } })
	if (totalProblemCount === 0) {
		return <OnboardingPanel />
	}

    const resolvedParams = await searchParams;
    const platformFilter = resolvedParams.platform || 'All';

    const baseWhere: Prisma.ProblemWhereInput = { userId: session.user.id };
    if (platformFilter && platformFilter !== 'All') {
        baseWhere.platform = platformFilter;
    }

	const now = new Date();
	// A little more than the calendar's 91 days, whatever the timezone.
	const thresholdTime = now.getTime() - 93 * 24 * 60 * 60 * 1000;
	const thresholdDate = new Date(thresholdTime);

	// Independent reads — fetch in parallel.
	const [user, problems, reviews, patternProgress] = await Promise.all([
		prisma.user.findUnique({
			where: { id: session.user.id },
			select: { dailyReviewLimit: true, focusTags: true, timezone: true, codeforcesHandle: true },
		}),
		prisma.problem.findMany({
			where: baseWhere,
			select: { id: true, name: true, isStuck: true, difficulty: true, dateSolved: true, nextReviewDate: true, lastReview: true, lastRating: true, platform: true, platformRating: true, category: true, fsrsState: true, link: true, isStarred: true },
		}),
		prisma.review.findMany({
			where: {
				userId: session.user.id,
				date: { gte: thresholdDate },
			},
			select: { date: true },
		}),
		prisma.patternProgress.findMany({
			where: { userId: session.user.id },
			select: { patternId: true, nextReviewDate: true, lastRating: true, fsrsState: true },
		}),
	])
	const limit = user?.dailyReviewLimit || 20;
	const today = userDay(now, user?.timezone);
	const dayKey = dayKeyIn(user?.timezone);
	const focusChips = resolveFocusChips(user?.focusTags ?? []);

	// Due counts come from the same queue the review page shows (see
	// lib/reviewQueue.ts), so the dashboard can never disagree with it.
	const totalDue = buildGlobalQueue(getCatalog(), problems, patternProgress, today.dueBy).entries.length;
	const reviewedToday = await countReviewedToday(session.user.id, today.start, today.end);
	let relearningCount = 0;

	for (const pp of patternProgress) {
		if (pp.fsrsState === 3) relearningCount++;
	}
	for (const p of problems) {
		if (p.isStarred && p.fsrsState === 3) relearningCount++;
	}

	const { dueToday, backlog } = dueCounts(totalDue, reviewedToday, limit);
	const daysToClear = limit > 0 && backlog > 0 ? Math.ceil(backlog / limit) : 0;

	const progress = {
		dueToday,
		reviewedToday: reviewedToday,
		backlog,
		daysToClear: daysToClear,
        limit: limit,
        relearningCount
	};

	const countBy = (key: "difficulty") => {
		const result: Record<string, number> = {}
		for (const p of problems) {
			const k = p[key as keyof typeof p] || "Unknown"
			result[k as string] = (result[k as string] || 0) + 1
		}
		return Object.entries(result).map(([name, value]) => ({ name, value }))
	}

	const countElo = () => {
		const result: Record<string, number> = {}
		for (const p of problems) {
			if (p.platformRating != null) {
                const bracket = Math.floor(p.platformRating / 100) * 100;
				result[bracket.toString()] = (result[bracket.toString()] || 0) + 1
			}
		}
		return Object.entries(result).map(([name, value]) => ({ name, value })).sort((a,b) => parseInt(a.name) - parseInt(b.name));
	}

    const computeSkills = () => {
        const skillsMap: Record<string, number> = {};
        for (const p of problems) {
            if (p.category && Array.isArray(p.category)) {
                for (const cat of p.category) {
                    skillsMap[cat] = (skillsMap[cat] || 0) + 1;
                }
            }
        }
        return Object.entries(skillsMap)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
    };

    const stuckCount = problems.filter(p => p.isStuck).length;
    const flowingCount = problems.length - stuckCount;
    const statusData = [
        { name: "Stuck", value: stuckCount },
        { name: "Flowing", value: flowingCount }
    ];

    const reviewsByDay: Record<string, number> = {}
    for (const r of reviews) {
        const key = dayKey(r.date)
        reviewsByDay[key] = (reviewsByDay[key] || 0) + 1
    }

	// The rendered heatmap only spans the last 90 days, so skip older solves up
	// front instead of bucketing all history and discarding it afterwards.
	const heatmap = problems.reduce((acc, p) => {
		if (!p.dateSolved) return acc
        const solvedTime = new Date(p.dateSolved).getTime();
        if (solvedTime < thresholdTime) return acc
		const key = dayKey(solvedTime)
        if (!acc[key]) acc[key] = { count: 0, problems: [] }
		acc[key].count += 1
        acc[key].problems.push({ id: p.id, name: p.name, platform: p.platform, difficulty: p.difficulty, platformRating: p.platformRating, link: p.link })
		return acc
	}, {} as Record<string, { count: number, problems: { id: string, name: string, platform: string | null, difficulty: string, platformRating?: number | null, link: string | null }[] }>)

	const heatmapArray = Object.entries(heatmap)
      .map(([date, data]) => ({
		  date,
		  count: data.count,
          reviewCount: reviewsByDay[date] || 0,
          problems: data.problems
	  }))

    // Add review-only days (days with reviews but no solves)
    for (const [date, reviewCount] of Object.entries(reviewsByDay)) {
        if (!heatmapArray.find(h => h.date === date)) {
            heatmapArray.push({ date, count: 0, reviewCount, problems: [] })
        }
    }

	const data = {
		status: statusData,
		difficulty: countBy("difficulty"),
		heatmap: heatmapArray,
        eloDistribution: countElo(),
        skills: computeSkills()
	}

	return (
		<div className="max-w-7xl mx-auto mt-6 px-4 space-y-6">
			<div className="flex flex-col md:flex-row md:items-baseline md:justify-between px-2">
				<h1 className="flex items-center gap-2 text-3xl sm:text-4xl lg:text-5xl italic font-bold text-gray-900 dark:text-white [font-family:var(--font-merriweather)]">
					Dashboard
					<img src="/textures/critters/cat-hummingbird.gif" alt="" width={48} height={48} className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 lg:w-14 lg:h-14 not-italic" />
				</h1>
				<p className="text-gray-500 dark:text-gray-400 font-medium text-sm sm:text-base lg:text-lg mt-1 md:mt-0 tracking-wide">
					Spaced repetition for competitive programming
				</p>
			</div>
			<TimezoneSync saved={user?.timezone ?? null} />
			{focusChips.length > 0 && (
				<div className="px-2">
					<FocusChips chips={focusChips} />
				</div>
			)}

			{/* Undergrowth the mage wanders through. */}
			<div className="relative pb-2" aria-hidden="true">
				<Foliage />
				<LightningMage />
				<Fireflies />
			</div>

			{user?.codeforcesHandle && <MissedProblems />}

			<DashboardCharts data={data} progress={progress} today={today.key} />
		</div>
	)
}
