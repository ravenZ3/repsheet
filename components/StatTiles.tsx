import { cn } from "@/lib/utils"

export interface Stat {
	label: string
	value: string | number
	tone?: "good" | "bad"
}

/** A row of three numbers on glass: big on the dashboard, `compact` above the review queue. */
export default function StatTiles({ stats, compact = false, className }: { stats: Stat[]; compact?: boolean; className?: string }) {
	return (
		<div className={cn("grid grid-cols-3 gap-2 sm:gap-3", !compact && "lg:gap-4", className)}>
			{stats.map(({ label, value, tone }, i) => (
				<div key={i} className={cn("glass-panel flex flex-col items-center justify-center gap-1 px-2", compact ? "py-2.5" : "py-3 sm:gap-2 sm:py-5")}>
					<span
						className={cn(
							"font-semibold leading-none tracking-tight tabular-nums",
							compact ? "text-[20px] sm:text-[24px]" : "text-[28px] sm:text-[36px] lg:text-[42px]",
							tone === "good" ? "text-emerald-400" : tone === "bad" ? "text-rose-400" : "text-white"
						)}
					>
						{value}
					</span>
					<span className={cn("font-medium text-gray-400", compact ? "text-[11px] sm:text-[12px]" : "text-[11px] sm:text-[12px] lg:text-[13px]")}>{label}</span>
				</div>
			))}
		</div>
	)
}
