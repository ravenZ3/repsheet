"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import SearchBar from "@/components/SearchBar"
import ProblemCard from "@/components/ProblemCard"
import ProblemDetail from "@/components/ProblemDetail"
import { Button } from "@/components/ui/button"
import type { Problem } from "@prisma/client"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

interface ProblemsClientProps {
    initialPaginatedProblems: Problem[]
    totalProblems: number
    currentPage: number
    pageSize: number
}

export default function ProblemsClient({
    initialPaginatedProblems,
    totalProblems,
    currentPage,
    pageSize,
}: ProblemsClientProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const selectedId = searchParams.get("selected")

    const [displayProblems, setDisplayProblems] = useState<Problem[]>(initialPaginatedProblems)
    const [allProblemsCache, setAllProblemsCache] = useState<Problem[]>(initialPaginatedProblems)
    const [isCacheLoaded, setIsCacheLoaded] = useState(false)
    const [isSearchActive, setIsSearchActive] = useState(false)
    const [showFilters, setShowFilters] = useState(false)
    const [filterContainer, setFilterContainer] = useState<HTMLElement | null>(null)

    useEffect(() => {
        fetch("/api/problem/all")
            .then((res) => res.json())
            .then((data) => {
                if (Array.isArray(data)) {
                    setAllProblemsCache(data)
                    setIsCacheLoaded(true)
                }
            })
            .catch((err) => console.error("Failed to cache problems:", err))
    }, [])

    // When the server sends a new page, show it unless a search is active.
    // Adjusting state during render (not in an effect) avoids an extra render pass.
    // Edits made on this page (saved notes, stars, deletions), keyed by id.
    // The server's page list does not know about them until the next
    // navigation, so they are reapplied whenever the list is reset to it.
    // Without this, clearing the search reset the open problem to its old
    // notes, and the detail panel's autosave fired again every few seconds.
    const [edits, setEdits] = useState<Record<string, Partial<Problem> | null>>({})
    const withEdits = useCallback(
        (list: Problem[]) =>
            list.filter((p) => edits[p.id] !== null).map((p) => (edits[p.id] ? { ...p, ...edits[p.id] } : p)),
        [edits]
    )

    const [prevInitial, setPrevInitial] = useState(initialPaginatedProblems)
    if (initialPaginatedProblems !== prevInitial) {
        setPrevInitial(initialPaginatedProblems)
        if (!isSearchActive) setDisplayProblems(withEdits(initialPaginatedProblems))
    }

    const handleSearchResults = useCallback(
        (filtered: Problem[], activeFilters: boolean) => {
            setIsSearchActive(activeFilters)
            if (activeFilters) {
                setDisplayProblems(filtered)
            } else {
                setDisplayProblems(withEdits(initialPaginatedProblems))
            }
        },
        [initialPaginatedProblems, withEdits]
    )

    const handleProblemUpdate = useCallback(
        (id: string, updates: Partial<Problem> | null) => {
            setEdits((prev) => ({ ...prev, [id]: updates === null ? null : { ...(prev[id] ?? {}), ...updates } }))
            const updateFn = (prev: Problem[]) => {
                if (updates === null) return prev.filter((p) => p.id !== id)
                return prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
            }
            setDisplayProblems(updateFn)
            setAllProblemsCache(updateFn)
        },
        []
    )

    // Opening or closing a problem only changes ?selected=. Every problem shown
    // is already in the browser, so update the URL with the history API, which
    // Next feeds into useSearchParams without asking the server to re-render the
    // page (router.push re-ran the session check and every query on each click).
    const handleSelect = useCallback((id: string) => {
        setShowFilters(false)
        const params = new URLSearchParams(window.location.search)
        if (params.get("selected") === id) {
            params.delete("selected")
        } else {
            params.set("selected", id)
        }
        window.history.pushState(null, "", `?${params.toString()}`)
    }, [])

    const handleClose = useCallback(() => {
        const params = new URLSearchParams(window.location.search)
        params.delete("selected")
        window.history.pushState(null, "", `?${params.toString()}`)
    }, [])

    // Find selected problem — check display list first, then full cache
    const selectedProblem =
        displayProblems.find((p) => p.id === selectedId) ||
        allProblemsCache.find((p) => p.id === selectedId) ||
        null

    const totalPages = Math.max(1, Math.ceil(totalProblems / pageSize))

    return (
        <div className="lg:h-[calc(100dvh-5.5rem)] lg:overflow-hidden -my-8">
            <div className="lg:h-full max-w-6xl mx-auto px-4 py-4 flex flex-col gap-4 lg:gap-0">
                <div className={`grid gap-4 lg:h-full lg:min-h-0 ${selectedProblem || showFilters ? "grid-cols-1 lg:grid-cols-[400px_1fr]" : "grid-cols-1 lg:grid-cols-[400px]"}`}>
                    {/* Left: problem list */}
                    <div className="flex flex-col bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.08] backdrop-blur-3xl rounded-[16px] shadow-2xl relative overflow-hidden lg:h-full lg:min-h-0">
                        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent mix-blend-overlay pointer-events-none" />
                        <div className="shrink-0 px-6 pt-6">
                            <h1 className="text-2xl italic mb-4 text-gray-900 dark:text-white [font-family:var(--font-merriweather)]">
                                Problems
                            </h1>
                            <SearchBar
                                problems={isCacheLoaded ? allProblemsCache : initialPaginatedProblems}
                                onResults={handleSearchResults}
                                showFilters={showFilters}
                                onShowFilters={setShowFilters}
                                filterPanelContainer={filterContainer}
                            />
                        </div>

                        <div className="lg:flex-1 lg:overflow-y-auto lg:min-h-0 px-3 pb-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                            {displayProblems.map((problem) => (
                                <ProblemCard
                                    key={problem.id}
                                    problem={problem}
                                    isSelected={problem.id === selectedId}
                                    onSelect={handleSelect}
                                    onUpdate={handleProblemUpdate}
                                />
                            ))}
                            {displayProblems.length === 0 && (
                                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                                    <p>No problems found matching your criteria.</p>
                                </div>
                            )}
                            {!isSearchActive && totalPages > 1 && (
                                <div className="flex items-center justify-between gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-white/[0.06] px-1">
                                    <Button
                                        variant="outline"
                                        disabled={currentPage <= 1}
                                        onClick={() => {
                                            const params = new URLSearchParams(searchParams.toString())
                                            params.set("page", String(currentPage - 1))
                                            router.push(`?${params.toString()}`)
                                        }}
                                        className="border-gray-200 bg-transparent dark:border-white/[0.08] dark:text-[#888] hover:bg-gray-100 dark:hover:bg-white/[0.05] h-7 text-[11px] px-3"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                                        Prev
                                    </Button>
                                    <span className="text-[11px] font-medium text-gray-500 dark:text-[#666]">
                                        {currentPage} / {totalPages}
                                    </span>
                                    <Button
                                        variant="outline"
                                        disabled={currentPage >= totalPages}
                                        onClick={() => {
                                            const params = new URLSearchParams(searchParams.toString())
                                            params.set("page", String(currentPage + 1))
                                            router.push(`?${params.toString()}`)
                                        }}
                                        className="border-gray-200 bg-transparent dark:border-white/[0.08] dark:text-[#888] hover:bg-gray-100 dark:hover:bg-white/[0.05] h-7 text-[11px] px-3"
                                    >
                                        Next
                                        <ChevronRight className="w-3.5 h-3.5 ml-1" />
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: filters, detail panel, or placeholder */}
                    {showFilters ? (
                        <div className="h-full min-h-0 flex flex-col bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.08] backdrop-blur-3xl rounded-[16px] shadow-2xl overflow-hidden relative">
                            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent mix-blend-overlay pointer-events-none" />
                            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-white/[0.06] shrink-0">
                                <span className="text-[13px] font-semibold text-gray-700 dark:text-[rgba(255,255,255,0.8)]">Filters &amp; Sort</span>
                                <button
                                    onClick={() => setShowFilters(false)}
                                    className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors"
                                >
                                    <X className="w-3.5 h-3.5 text-gray-400 dark:text-[#666]" />
                                </button>
                            </div>
                            <div
                                ref={(el) => setFilterContainer(el)}
                                className="flex-1 overflow-y-auto p-4"
                            />
                        </div>
                    ) : selectedProblem ? (
                        <div
                            className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/40 backdrop-blur-sm lg:relative lg:inset-auto lg:z-auto lg:flex lg:items-stretch lg:justify-stretch lg:p-0 lg:bg-transparent lg:backdrop-blur-none lg:h-full lg:min-h-0"
                            onClick={handleClose}
                        >
                            <div
                                className="w-full max-h-[90vh] overflow-y-auto lg:max-h-none lg:overflow-visible lg:h-full"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <ProblemDetail
                                    problem={selectedProblem}
                                    onUpdate={handleProblemUpdate}
                                    onClose={handleClose}
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="hidden lg:flex items-center justify-center text-gray-400 dark:text-[#555] text-[13px] font-medium opacity-40">
                            Select a problem to view details
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
