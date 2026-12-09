"use client"

import { useState, useMemo, useEffect } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Trophy } from "pixelarticons/react"
import { useRouter, useSearchParams } from "next/navigation"
import { Silkscreen } from "next/font/google"
import {
	BarChart,
	Bar,
	XAxis,
	YAxis,
	Tooltip,
	ResponsiveContainer,
	AreaChart,
	Area,
} from "recharts"

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-pixel" })

// Renders each difficulty bar as a stacked block column: a grass cap on top
// with a dirt body underneath, like digging a tower in Minecraft terrain.
// Recharts hands custom shapes an untyped props object, so read the geometry
// defensively: anything that is not a number falls back to 0.
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0)

function SandTowerBar(props: unknown) {
	const p = (typeof props === "object" && props !== null ? props : {}) as Record<string, unknown>
	const x = num(p.x), y = num(p.y), width = num(p.width), height = num(p.height)
	const capHeight = Math.min(8, height)
	const bodyHeight = height - capHeight
	return (
		<g>
			{bodyHeight > 0 && (
				<rect x={x} y={y + capHeight} width={width} height={bodyHeight} fill="url(#blockDirt)" stroke="#000" strokeWidth={2} />
			)}
			<rect x={x} y={y} width={width} height={capHeight} fill="url(#blockGrass)" stroke="#000" strokeWidth={2} />
		</g>
	)
}

// Minecraft GUI stone-panel bevel: light inset highlight top/left, dark
// inset shadow bottom/right. "Recessed" variant (used for HUD-style readouts)
// swaps which edges are light/dark so it reads as sunken rather than raised.
const MC_PANEL = "rounded-none bg-[#8b8b8b] shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000]"
const MC_PANEL_RECESSED = "rounded-none bg-[#3a3a3a] shadow-[inset_-2px_-2px_0_0_#ffffff33,inset_2px_2px_0_0_#00000080,2px_2px_0_0_#000]"

type ChartData = { name: string; value: number }[]
type HeatmapData = { date: string; count: number; reviewCount?: number; problems?: { id: string; name: string; difficulty: string; platform?: string | null; platformRating?: number | null; link?: string | null }[] }[]
export type DashboardData = {
	status: ChartData
	difficulty: ChartData
	heatmap: HeatmapData
    eloDistribution?: ChartData
    skills?: ChartData
}

export type ProgressData = {
	dueToday: number
	reviewedToday: number
	backlog: number
	daysToClear: number
    limit: number
    relearningCount: number
}

interface TooltipPayload {
	name: string
	value: number | string
	payload: {
		solved?: number
		reviewed?: number
	}
}

interface TooltipProps {
	active?: boolean
	payload?: TooltipPayload[]
	label?: string
}

interface Contest {
    id: number | string;
    name: string;
    startTimeSeconds: number;
    platform: "codeforces" | "leetcode";
    url: string;
}

const CONTEST_PLATFORM_STYLES = {
    codeforces: { color: "#1F8ACB", label: "CF", title: "Codeforces" },
    leetcode: { color: "#FFA116", label: "LC", title: "LeetCode" },
} as const;

function UpcomingContests() {
    const [contests, setContests] = useState<Contest[]>([])
    const [loading, setLoading] = useState(true)
    const [now, setNow] = useState(0)

    useEffect(() => {
        fetch("/api/contests")
            .then(res => res.json())
            .then(data => {
                if(data.status === "OK") {
                    setContests(data.result)
                    setNow(Date.now())
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false))
    }, [])

    if (loading || contests.length === 0) return null;

    const getRelativeTime = (secondsInFuture: number) => {
        const ms = secondsInFuture * 1000 - now;
        const days = Math.floor(ms / (1000 * 60 * 60 * 24));
        if (days > 0) return `in ${days} day${days > 1 ? 's' : ''}`;
        const hours = Math.floor(ms / (1000 * 60 * 60));
        return `in ${hours} hr${hours > 1 ? 's' : ''}`;
    }

    return (
        <div className="bg-white dark:bg-[#111] p-3 sm:p-4 rounded-[16px] shadow-xl border border-gray-200 dark:border-white/[0.08] backdrop-blur-3xl flex-shrink-0">
            <h2 className={`${pixelFont.className} text-[13px] tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] mb-2 sm:mb-3 flex items-center`}>
                <Trophy className="w-4 h-4 mr-2 text-amber-500" /> Upcoming Contests
            </h2>
            <div className="space-y-1.5 sm:space-y-2 max-h-[220px] sm:max-h-none overflow-y-auto">
                {contests.map((c) => {
                    const style = CONTEST_PLATFORM_STYLES[c.platform];
                    return (
                        <div key={`${c.platform}-${c.id}`} className="flex items-center justify-between gap-2 p-2 sm:p-3 bg-gray-50/50 dark:bg-white/[0.02] border border-transparent dark:border-white/[0.04] rounded-[10px] group hover:dark:bg-white/[0.04] transition-colors">
                            <div className="min-w-0 flex-1">
                                <span className="block text-[12px] sm:text-[13px] font-medium text-gray-900 dark:text-[rgba(255,255,255,0.9)] line-clamp-1 leading-tight">{c.name}</span>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: style.color, boxShadow: `0 0 8px ${style.color}99` }} title={style.title} />
                                    <span className="text-[11px] sm:text-[13px] font-medium text-gray-500 dark:text-[rgba(255,255,255,0.5)]">
                                        {getRelativeTime(c.startTimeSeconds)}
                                    </span>
                                </div>
                            </div>
                            <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ backgroundColor: `${style.color}1A`, color: style.color }} className="text-[10px] font-semibold hover:opacity-80 px-2 py-0.5 rounded-[4px] tracking-wide flex-shrink-0 flex items-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all uppercase">
                                Join <span className="ml-1">→</span>
                            </a>
                        </div>
                    );
                })}
            </div>
        </div>
    )
}

function SkillsMastery({ skills }: { skills?: ChartData }) {
    const [expanded, setExpanded] = useState(false);
    const router = useRouter();

    // Advanced heuristics (very naive mapping, but works for CP aesthetics)
    // In a real app we'd map via dictionary or static sets.
    const getSkillTier = (name: string) => {
        const lower = name.toLowerCase();
        if (lower.includes("dynamic programming") || lower.includes("tree") || lower.includes("graph") || lower.includes("trie") || lower.includes("segment") || lower.includes("math")) return "Advanced";
        if (lower.includes("binary search") || lower.includes("hash") || lower.includes("two pointer") || lower.includes("stack") || lower.includes("queue")) return "Intermediate";
        return "Fundamental";
    };

    const groupedSkills = useMemo(() => {
        const groups: Record<string, ChartData> = { Advanced: [], Intermediate: [], Fundamental: [] };
        if (!skills) return groups;
        skills.forEach(s => {
            groups[getSkillTier(s.name)].push(s);
        });
        return groups;
    }, [skills]);

    if (!skills || skills.length === 0) return null;

    const renderGroup = (title: string, groupSkills: ChartData, maxDisplay: number, colorClass: string) => {
        if (groupSkills.length === 0) return null;
        
        const displaySkills = expanded ? groupSkills : groupSkills.slice(0, maxDisplay);
        const hasMore = !expanded && groupSkills.length > maxDisplay;

        return (
            <div className="mb-2.5 sm:mb-4 last:mb-0">
                <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${colorClass}`} />
                    <span className="text-[13px] sm:text-[14px] font-medium text-gray-900 dark:text-gray-100">{title}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {displaySkills.map((s, i) => (
                        <button key={i} onClick={() => router.push(`/review?topic=${encodeURIComponent(s.name)}`)} className="flex items-center gap-1.5 bg-gray-100/50 dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.06] hover:dark:bg-white/[0.08] transition-colors rounded-[20px] px-2.5 py-0.5 sm:px-3 sm:py-1 cursor-pointer">
                            <span className="text-[12px] sm:text-[13px] text-gray-700 dark:text-[rgba(255,255,255,0.8)]">{s.name}</span>
                            <span className="text-[10px] sm:text-[11px] text-gray-500 dark:text-[#888]">x{s.value}</span>
                        </button>
                    ))}
                </div>
                {hasMore && (
                    <button onClick={() => setExpanded(true)} className="mt-2 text-[12px] text-gray-500 hover:text-gray-900 dark:text-[#666] dark:hover:text-[#999] transition-colors font-medium">
                        Show more
                    </button>
                )}
            </div>
        );
    };

    return (
        <div className="bg-white dark:bg-[#111] p-3 sm:p-5 rounded-[16px] shadow-xl border border-gray-200 dark:border-white/[0.08] backdrop-blur-3xl flex-shrink-0">
            <h2 className={`${pixelFont.className} text-[13px] tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] mb-2.5 sm:mb-4 flex items-center`}>
                Skills
            </h2>
            <div className="space-y-1">
                {renderGroup("Advanced", groupedSkills.Advanced, 3, "bg-rose-500")}
                {renderGroup("Intermediate", groupedSkills.Intermediate, 3, "bg-amber-500")}
                {renderGroup("Fundamental", groupedSkills.Fundamental, 3, "bg-emerald-500")}
            </div>
        </div>
    )
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
	if (active && payload && payload.length) {
		const tooltipData = payload[0].payload
		if (tooltipData.solved !== undefined) {
			return (
				<div className="bg-white dark:bg-[#111] p-4 border border-gray-200 dark:border-white/[0.08] rounded-[10px] shadow-2xl backdrop-blur-3xl">
					<p className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">
						{label}
					</p>
					<p className="text-sm" style={{ color: "#818cf8" }}>
						Solved: <span className="font-bold">{tooltipData.solved}</span>
					</p>
					{tooltipData.reviewed !== undefined && (
						<p className="text-sm" style={{ color: "#a855f7" }}>
							Reviewed: <span className="font-bold">{tooltipData.reviewed}</span>
						</p>
					)}
				</div>
			)
		}
		return (
			<div className="bg-white dark:bg-[#111] p-4 border border-gray-200 dark:border-white/[0.08] rounded-[10px] shadow-2xl backdrop-blur-3xl">
				<p className="text-sm font-medium text-gray-900 dark:text-gray-100">
					{label || payload[0].name}:{" "}
					<span className="font-bold text-gray-900 dark:text-white">
						{payload[0].value}
					</span>
				</p>
			</div>
		)
	}
	return null
}

export default function DashboardCharts({ data, progress }: { data: DashboardData; progress: ProgressData }) {
	const ACTIVITY_ITEMS_PER_PAGE = 8
	const [activityPage, setActivityPage] = useState(1)
	const [expandedDay, setExpandedDay] = useState<string | null>(null)
    const router = useRouter()
    const searchParams = useSearchParams()
    const currentPlatform = searchParams.get("platform") || "All"

	const processedActivity = useMemo(() => {
		if (!data.heatmap) return []
		const todayStr = new Date().toISOString().split("T")[0]
		const todayTime = new Date(todayStr + "T00:00:00").getTime()

		return data.heatmap
			.filter((day) => day.count > 0)
			.map((activity) => {
				const activityTime = new Date(activity.date + "T00:00:00").getTime()
				const diffDays = Math.floor((todayTime - activityTime) / (1000 * 60 * 60 * 24))
				const daysAgoText = diffDays === 0 ? "Today" : `${diffDays} days ago`
				return { ...activity, daysAgoText, timestamp: activityTime }
			})
			.sort((a, b) => b.timestamp - a.timestamp)
	}, [data.heatmap])

	const totalActivityPages = Math.max(1, Math.ceil(processedActivity.length / ACTIVITY_ITEMS_PER_PAGE))
	const currentActivityWindow = processedActivity.slice(
		(activityPage - 1) * ACTIVITY_ITEMS_PER_PAGE,
		activityPage * ACTIVITY_ITEMS_PER_PAGE
	)

	const getDayPlatformDotColor = (problems?: { id: string; name: string; difficulty: string; platform?: string | null }[]) => {
		if (!problems || problems.length === 0) return "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)] group-hover:shadow-[0_0_12px_rgba(16,185,129,0.7)]"
		const platforms = new Set(problems.map(p => p.platform))
		if (platforms.size === 1) {
			if (platforms.has('leetcode')) return "bg-[#FFA116] shadow-[0_0_8px_rgba(255,161,22,0.4)] group-hover:shadow-[0_0_12px_rgba(255,161,22,0.7)]"
			if (platforms.has('codeforces')) return "bg-[#1F8ACB] shadow-[0_0_8px_rgba(31,138,203,0.4)] group-hover:shadow-[0_0_12px_rgba(31,138,203,0.7)]"
		}
		return "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)] group-hover:shadow-[0_0_12px_rgba(16,185,129,0.7)]"
	}

	const formatDate = (date: Date) => {
		return date.toLocaleDateString("en-US", {
			year: "numeric",
			month: "short",
			day: "numeric",
		})
	}

	const getDateDaysAgo = (days: number) => {
		const date = new Date()
		date.setDate(date.getDate() - days)
		return date
	}

	const generateHeatmapGrid = () => {
		const endDate = new Date()
		const days = 91
		const startDate = getDateDaysAgo(days - 1)
		const dayArray = []
		for (
			let d = new Date(startDate);
			d <= endDate;
			d.setDate(d.getDate() + 1)
		) {
			const dateStr = d.toISOString().split("T")[0]
			const heatmapData = data.heatmap.find(
				(item) => item.date === dateStr
			)
			dayArray.push({
				date: new Date(d),
				count: heatmapData?.count || 0,
				reviewCount: heatmapData?.reviewCount || 0,
			})
		}
		return dayArray
	}

	const getHeatmapColor = (count: number) => {
		if (count === 0) return "rgba(255,255,255,0.02)"
		if (count <= 1) return "#0e4429"
		if (count <= 3) return "#006d32"
		if (count <= 6) return "#26a641"
		return "#39d353"
	}

	const getReviewColor = (count: number) => {
		if (count === 0) return "rgba(255,255,255,0.02)"
		if (count <= 1) return "#2d1b69"
		if (count <= 3) return "#4c1d95"
		if (count <= 6) return "#6d28d9"
		return "#7c3aed"
	}

	const generateTrendData = () => {
		if (!data.heatmap || data.heatmap.length === 0) return []
		const trendMap = new Map<string, number>()
		const reviewMap = new Map<string, number>()
		data.heatmap.forEach((item) => {
			trendMap.set(item.date, item.count)
			reviewMap.set(item.date, item.reviewCount || 0)
		})
		const trendResult = []
		for (let i = 29; i >= 0; i--) {
			const date = getDateDaysAgo(i)
			const dateStr = date.toISOString().split("T")[0]
			trendResult.push({
				date: date.toLocaleDateString("en-US", {
					month: "short",
					day: "numeric",
				}),
				solved: trendMap.get(dateStr) || 0,
				reviewed: reviewMap.get(dateStr) || 0,
			})
		}
		return trendResult
	}

	const trendData = generateTrendData()

	const handlePlatformChange = (platform: string) => {
		const params = new URLSearchParams(searchParams.toString())
		params.set("platform", platform)
		router.push(`?${params.toString()}`)
	}

	return (
		<div className="flex flex-col space-y-4">
			{/* Global Platform Toggles */}
			<div className={`${pixelFont.variable} flex justify-start`}>
				<div className="inline-flex gap-1 p-1">
					{['All', 'LeetCode', 'Codeforces'].map((plat) => (
						<button
							key={plat}
							onClick={() => handlePlatformChange(plat)}
							className={`px-2.5 sm:px-4 py-1.5 text-[10px] [font-family:var(--font-pixel)] tracking-wide transition-all duration-150 ${
								currentPlatform === plat
									? `${MC_PANEL_RECESSED} text-white`
									: `${MC_PANEL} text-white hover:bg-[#9d9d9d]`
							}`}
						>
							{plat === 'All' ? 'All Platforms' : plat}
						</button>
					))}
				</div>
			</div>

			{/* One unified grid: sidebar (contests + skills) at 3/10, main
			    content (progress pills + charts + activity) at 7/10. */}
			<div className="grid grid-cols-1 lg:grid-cols-10 gap-3 sm:gap-5 items-start">
				{/* On phones the review stats and charts lead; contests and skills follow. */}
				<div className="order-2 lg:order-none lg:col-span-3 space-y-3 sm:space-y-5">
					<UpcomingContests />
					<div className="sticky top-24">
						<SkillsMastery skills={data.skills} />
					</div>
				</div>

				<div className="order-1 lg:order-none lg:col-span-7 space-y-3 sm:space-y-5">
				<div className={`${pixelFont.variable} grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4`}>
					<div className={`${MC_PANEL_RECESSED} flex flex-col items-center justify-center py-2.5 px-2 gap-0.5 sm:py-5 sm:px-4 sm:gap-1.5`}>
						<span className="text-[8px] sm:text-[10px] lg:text-xs [font-family:var(--font-pixel)] text-[#aaa] uppercase tracking-wide">Due today</span>
						<span className="text-[28px] sm:text-[36px] lg:text-[44px] leading-none [font-family:var(--font-pixel)] text-white">{progress.dueToday}</span>
					</div>
					<div className={`${MC_PANEL_RECESSED} flex flex-col items-center justify-center py-2.5 px-2 gap-0.5 sm:py-5 sm:px-4 sm:gap-1.5`}>
						<span className="text-[8px] sm:text-[10px] lg:text-xs [font-family:var(--font-pixel)] text-[#aaa] uppercase tracking-wide">Reviewed</span>
						<span className="text-[28px] sm:text-[36px] lg:text-[44px] leading-none [font-family:var(--font-pixel)] text-[#55ff55]">{progress.reviewedToday}</span>
					</div>
					<div className={`${MC_PANEL_RECESSED} flex flex-col items-center justify-center py-2.5 px-2 gap-0.5 sm:py-5 sm:px-4 sm:gap-1.5`}>
						<span className="text-[8px] sm:text-[10px] lg:text-xs [font-family:var(--font-pixel)] text-[#aaa] uppercase tracking-wide">{progress.backlog > 0 ? `~${progress.daysToClear}d to clear` : "Backlog"}</span>
						<span className={`text-[28px] sm:text-[36px] lg:text-[44px] leading-none [font-family:var(--font-pixel)] ${progress.backlog > 0 ? "text-[#ff5555]" : "text-white"}`}>+{progress.backlog}</span>
					</div>
				</div>

			<div className="grid grid-cols-1 xl:grid-cols-4 gap-5 items-start">
				<div className="xl:col-span-3 space-y-4">
			<div className="flex flex-col gap-5">
                {/* Full Width Trend Chart */}
				<div className="w-full flex flex-col bg-white dark:bg-[#111] p-4 pt-5 shadow-xl rounded-[16px] border border-gray-200 dark:border-white/[0.08]">
					<div className="h-[160px]">
						<ResponsiveContainer width="100%" height="100%">
							<AreaChart
								data={trendData}
								margin={{ top: 5, right: 20, left: 10, bottom: 0 }}
							>
								<defs>
									<linearGradient id="colorSolved" x1="0" y1="0" x2="0" y2="1">
										<stop offset="5%" stopColor="#818cf8" stopOpacity={0.4} />
										<stop offset="95%" stopColor="#818cf8" stopOpacity={0.0} />
									</linearGradient>
									<linearGradient id="colorReviewed" x1="0" y1="0" x2="0" y2="1">
										<stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
										<stop offset="95%" stopColor="#a855f7" stopOpacity={0.0} />
									</linearGradient>
									</defs>
								<XAxis
									dataKey="date"
									tick={{ fill: "#64748b", fontSize: 12 }}
									axisLine={{ stroke: "#e2e8f0" }}
									tickLine={false}
								/>
								<YAxis
									tick={{ fill: "#64748b", fontSize: 12 }}
									axisLine={{ stroke: "#e2e8f0" }}
									tickLine={false}
									label={{ value: 'Problems', angle: -90, position: 'insideLeft', style: { fill: '#64748b', fontSize: 13, fontWeight: 500 } }}
								/>
								<Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255, 255, 255, 0.1)', strokeWidth: 1, strokeDasharray: '4 4' }} />
								<Area type="monotone" dataKey="reviewed" name="Reviewed" stroke="#a855f7" fill="url(#colorReviewed)" strokeWidth={2} />
								<Area type="monotone" dataKey="solved" name="Solved" stroke="#818cf8" fill="url(#colorSolved)" strokeWidth={2} />
							</AreaChart>
						</ResponsiveContainer>
					</div>
				</div>

				{/* Conditionally Render Difficulty Chart if not strict Codeforces mode */}
				{currentPlatform !== 'Codeforces' && (
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
					<div className="flex flex-col bg-white dark:bg-[#111] p-4 pt-5 shadow-xl rounded-[16px] border border-gray-200 dark:border-white/[0.08] h-[260px]">
                        <div className="flex justify-between items-center mb-1">
                            <h3 className={`${pixelFont.className} text-[11px] tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] flex items-center`}>
                                {currentPlatform === 'Codeforces' ? 'Rating Distribution' : 'Problem Difficulty'}
                            </h3>
                        </div>
						<div className="flex-1 min-h-0">
							<ResponsiveContainer width="100%" height="100%">
								<BarChart
									data={data.difficulty}
									margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
								>
									<defs>
										{/* Real CC0 pixel-art grass-top texture (SpringySpringo, OpenGameArt),
										    tiled at native 16x16 resolution with crisp pixel scaling. */}
										<pattern id="blockGrass" width="16" height="16" patternUnits="userSpaceOnUse">
											<image href="/textures/grasstop.png" x="0" y="0" width="16" height="16" style={{ imageRendering: "pixelated" }} />
										</pattern>
										{/* Real CC0 pixel-art dirt texture (SpringySpringo, OpenGameArt). */}
										<pattern id="blockDirt" width="16" height="16" patternUnits="userSpaceOnUse">
											<image href="/textures/dirt.png" x="0" y="0" width="16" height="16" style={{ imageRendering: "pixelated" }} />
										</pattern>
									</defs>
									<XAxis
										dataKey="name"
										tick={{ fill: "#94a3b8", fontSize: 12 }}
										axisLine={{ stroke: "#e2e8f0" }}
                                        tickLine={false}
									/>
									<YAxis
										tick={{ fill: "#94a3b8", fontSize: 12 }}
										axisLine={{ stroke: "#e2e8f0" }}
                                        tickLine={false}
									/>
									<Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.03)' }} />
									<Bar dataKey="value" maxBarSize={60} shape={SandTowerBar} />
								</BarChart>
							</ResponsiveContainer>
						</div>
					</div>

					<div className="flex flex-col items-center justify-between bg-white dark:bg-[#111] p-3 shadow-xl rounded-[16px] border border-gray-200 dark:border-white/[0.08]">
						<div className="overflow-x-auto w-full flex justify-center items-center flex-1">
							<div className="grid grid-rows-7 grid-flow-col gap-[3px]">
								{generateHeatmapGrid().map((day, index) => {
									const hasSolves = day.count > 0
									const hasReviews = day.reviewCount > 0
									const bgColor = hasSolves ? getHeatmapColor(day.count) : hasReviews ? getReviewColor(day.reviewCount) : "rgba(255,255,255,0.02)"
									const borderColor = hasSolves && hasReviews ? "#7c3aed" : "transparent"
									const titleParts = []
									if (day.count > 0) titleParts.push(`${day.count} solved`)
									if (day.reviewCount > 0) titleParts.push(`${day.reviewCount} reviewed`)
									const title = `${formatDate(day.date)}${titleParts.length > 0 ? " — " + titleParts.join(", ") : ""}`
									return (
										<div
											key={index}
											className="w-4 h-4 rounded-[2px] cursor-pointer"
											style={{ backgroundColor: bgColor, border: `2px solid ${borderColor}` }}
											title={title}
										/>
									)
								})}
							</div>
						</div>
						<div className="flex flex-col items-center gap-2 mt-3">
							<div className="flex items-center gap-x-3 text-sm text-gray-500 dark:text-[#888]">
								<span className="font-medium text-[11px] uppercase tracking-wider">Solved</span>
								<div className="flex items-center space-x-1.5">
									{[0, 1, 3, 6, 10].map((count, i) => (
										<div
											key={i}
											className="w-3 h-3 rounded-[2px]"
											style={{ backgroundColor: getHeatmapColor(count), border: "2px solid transparent" }}
										/>
									))}
								</div>
							</div>
							<div className="flex items-center gap-x-3 text-sm text-gray-500 dark:text-[#888]">
								<span className="font-medium text-[11px] uppercase tracking-wider">Reviewed</span>
								<div className="flex items-center space-x-1.5">
									{[0, 1, 3, 6, 10].map((count, i) => (
										<div
											key={i}
											className="w-3 h-3 rounded-[2px]"
											style={{ backgroundColor: getReviewColor(count), border: "2px solid transparent" }}
										/>
									))}
								</div>
							</div>
						</div>
					</div>
				</div>
                )}

				{/* Full Width Elo Histogram (Dynamic based on data) */}
                {data.eloDistribution && data.eloDistribution.length > 0 && (
				<div className="w-full h-[240px] flex flex-col bg-white dark:bg-[#111] p-4 pt-5 shadow-xl rounded-[16px] border border-gray-200 dark:border-white/[0.08]">
                    <div className="flex justify-between items-center mb-3">
                        <h3 className={`${pixelFont.className} text-[12px] tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] flex items-center`}>
                            Elo Rating Distribution
                        </h3>
                    </div>
					<div className="flex-1 min-h-0">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart
								data={data.eloDistribution}
								margin={{ top: 20, right: 16, left: 0, bottom: 5 }}
							>
								<XAxis
									dataKey="name"
									tick={{ fill: "#94a3b8", fontSize: 12 }}
									axisLine={{ stroke: "#e2e8f0" }}
                                    tickLine={false}
                                    interval="preserveStartEnd"
								/>
								<YAxis
									tick={{ fill: "#94a3b8", fontSize: 12 }}
									axisLine={{ stroke: "#e2e8f0" }}
                                    tickLine={false}
								/>
								<Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.03)' }} />
								<Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={60} fill="#1F8ACB">
								</Bar>
							</BarChart>
						</ResponsiveContainer>
					</div>
				</div>
                )}
			</div>
            </div>

			{processedActivity.length > 0 && (
                <div className="xl:col-span-1 relative">
                <div className="sticky top-24 flex flex-col max-h-[calc(100vh-120px)] overflow-y-auto pb-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
				<div className="bg-white dark:bg-[#111] p-4 rounded-[16px] shadow-xl border border-gray-200 dark:border-white/[0.08] relative overflow-hidden backdrop-blur-3xl flex-shrink-0 h-[500px] flex flex-col min-h-0">
					<div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent mix-blend-overlay pointer-events-none" />
					<div className="flex items-center justify-between mb-4 flex-shrink-0">
						<h2 className={`${pixelFont.className} text-[11px] tracking-tight text-gray-900 dark:text-[rgba(255,255,255,0.95)] whitespace-nowrap`}>
							Recent Activity
						</h2>
						<div className="flex items-center gap-1.5">
							<button
								onClick={() => setActivityPage(p => Math.max(1, p - 1))}
								disabled={activityPage === 1}
								className="w-6 h-6 rounded-md bg-gray-100 dark:bg-white/[0.04] flex items-center justify-center text-gray-600 dark:text-[#888] hover:dark:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none transition-all active:scale-95"
							>
								<ChevronLeft className="w-3.5 h-3.5" />
							</button>
							<span className="text-[11px] font-medium text-gray-400 dark:text-[#555] tabular-nums">
								{activityPage}/{totalActivityPages}
							</span>
							<button
								onClick={() => setActivityPage(p => Math.min(totalActivityPages, p + 1))}
								disabled={activityPage === totalActivityPages}
								className="w-6 h-6 rounded-md bg-gray-100 dark:bg-white/[0.04] flex items-center justify-center text-gray-600 dark:text-[#888] hover:dark:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none transition-all active:scale-95"
							>
								<ChevronRight className="w-3.5 h-3.5" />
							</button>
						</div>
					</div>
					<div className="space-y-2 overflow-y-auto flex-1 pr-2 mt-2 custom-scrollbar">
						{currentActivityWindow.map((activity, index) => (
                            <div key={`${activity.date}-${index}`} className="flex flex-col gap-2">
							<div
                                onClick={() => setExpandedDay(expandedDay === activity.date ? null : activity.date)}
								className="flex flex-col gap-1.5 p-3 bg-gray-50/50 dark:bg-white/[0.02] border border-transparent dark:border-white/[0.04] rounded-[10px] cursor-pointer group hover:dark:bg-white/[0.04] hover:dark:border-white/[0.08] transition-colors"
							>
								<div className="flex items-center gap-2">
									<div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getDayPlatformDotColor(activity.problems)}`} />
									<p className="font-medium text-[13px] text-gray-900 dark:text-[rgba(255,255,255,0.9)] group-hover:text-white transition-colors">
										{activity.count} problem{activity.count > 1 ? "s" : ""} solved
									</p>
								</div>
								<div className="flex items-center justify-between bg-gray-100/60 dark:bg-white/[0.03] rounded-[6px] px-2 py-1">
									<span className="text-[11px] text-gray-500 dark:text-[#888]">
										{new Date(activity.date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
									</span>
									<span className="text-[11px] font-medium text-gray-500 dark:text-[#666]">
										{activity.daysAgoText}
									</span>
								</div>
							</div>
                            {expandedDay === activity.date && activity.problems && activity.problems.length > 0 && (
                                <div className="ml-3 pl-3 border-l-[1.5px] border-gray-200 dark:border-white/[0.06] flex flex-col gap-2 pb-2 mt-1">
                                    {activity.problems.map((p) => (
                                        <div key={p.id} className="text-[13px] flex items-center justify-between text-gray-700 dark:text-[rgba(255,255,255,0.7)] hover:dark:text-white transition-colors py-1">
                                            <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                                                {p.platform === 'leetcode' && <div className="w-1.5 h-1.5 rounded-full bg-[#FFA116] shadow-[0_0_8px_rgba(255,161,22,0.4)]" title="LeetCode" />}
                                                {p.platform === 'codeforces' && <div className="w-1.5 h-1.5 rounded-full bg-[#1F8ACB] shadow-[0_0_8px_rgba(31,138,203,0.4)]" title="Codeforces" />}
                                                {!p.platform && <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]" title="Manual" />}
                                                {p.link ? (
                                                    <a href={p.link} target="_blank" rel="noopener noreferrer" className="truncate hover:text-white transition-colors hover:underline underline-offset-2">{p.name}</a>
                                                ) : (
                                                    <span className="truncate">{p.name}</span>
                                                )}
                                            </div>
                                            <span className={`text-[9px] px-1.5 py-0.5 rounded-[4px] font-bold uppercase tracking-wider flex-shrink-0 ${
                                                p.platform === 'Codeforces' || p.platform === 'codeforces' ? 'bg-[#1F8ACB]/10 text-[#1F8ACB]' :
                                                p.difficulty === 'Easy' ? 'bg-emerald-500/10 text-emerald-500' :
                                                p.difficulty === 'Medium' ? 'bg-indigo-500/10 text-indigo-400' :
                                                'bg-purple-500/10 text-purple-400'
                                            }`}>
                                                {p.platformRating ? `Rating ${p.platformRating}` : p.difficulty}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            </div>
						))}
					</div>
				</div>
                </div>
                </div>
			)}
        </div>
				</div>
			</div>
		</div>
	)
}
