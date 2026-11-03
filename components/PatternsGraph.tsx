"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCenter,
  forceCollide,
  type Simulation,
  type SimulationNodeDatum,
} from "d3-force"
import type { PatternView } from "@/lib/patterns/match"
import { CLUSTERS, clusterOf } from "@/lib/patterns/clusters"

interface GraphNode extends SimulationNodeDatum {
  id: string
  kind: "root" | "hub" | "pattern"
  label: string
  radius: number
  pct: number
  due: number
  patternId?: string
}

interface GraphLink {
  source: string
  target: string
}

const ROOT_ID = "__root__"

function colorScaleClass(pct: number): string {
  if (pct <= 0) return "fill-[#1f2937]"
  if (pct < 25) return "fill-[#6ee7b7]"
  if (pct < 50) return "fill-[#34d399]"
  if (pct < 75) return "fill-[#10b981]"
  return "fill-[#047857]"
}

export default function PatternsGraph({
  patterns,
  onSelectPattern,
}: {
  patterns: PatternView[]
  onSelectPattern: (patternId: string) => void
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const nodeElsRef = useRef<Map<string, SVGCircleElement>>(new Map())
  const imageElsRef = useRef<Map<string, SVGImageElement>>(new Map())
  const labelElsRef = useRef<Map<string, SVGTextElement>>(new Map())
  const linkElsRef = useRef<Map<number, SVGLineElement>>(new Map())
  const simRef = useRef<Simulation<GraphNode, undefined> | null>(null)
  const [dims, setDims] = useState({ width: 900, height: 600 })
  const [hovered, setHovered] = useState<GraphNode | null>(null)
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 })
  const panState = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setDims({ width: el.clientWidth, height: Math.max(420, Math.min(680, el.clientWidth * 0.65)) })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const hubs = useMemo(() => {
    const usedClusters = new Set(patterns.map((p) => clusterOf(p.id)))
    return CLUSTERS.filter((c) => usedClusters.has(c.id))
  }, [patterns])

  const nodeList: GraphNode[] = useMemo(
    () => [
      { id: ROOT_ID, kind: "root", label: "DSA", radius: 22, pct: 0, due: 0 },
      ...hubs.map((c) => ({ id: `hub:${c.id}`, kind: "hub" as const, label: c.name, radius: 10, pct: 0, due: 0 })),
      ...patterns.map((p) => {
        const pct = p.total ? Math.round((p.solved / p.total) * 100) : 0
        return {
          id: p.id,
          kind: "pattern" as const,
          label: p.name,
          radius: 6 + Math.sqrt(p.total) * 1.6,
          pct,
          due: p.due,
          patternId: p.id,
        }
      }),
    ],
    [patterns, hubs]
  )

  const linkList: GraphLink[] = useMemo(
    () => [
      ...hubs.map((c) => ({ source: ROOT_ID, target: `hub:${c.id}` })),
      ...patterns.map((p) => ({ source: `hub:${clusterOf(p.id)}`, target: p.id })),
    ],
    [patterns, hubs]
  )

  useEffect(() => {
    const { width, height } = dims
    // d3-force mutates these node/link objects in place (x, y, vx, vy,
    // source/target become object refs) — clone per simulation run so the
    // memoized render arrays stay pristine across effect re-runs.
    const nodes: GraphNode[] = nodeList.map((n) => ({ ...n }))
    const links: GraphLink[] = linkList.map((l) => ({ ...l }))

    const sim = forceSimulation<GraphNode>(nodes)
      .force(
        "link",
        forceLink<GraphNode, GraphLink>(links)
          .id((d) => d.id)
          .distance((l) => {
            const target = l.target as unknown as GraphNode
            return target.kind === "hub" ? 130 : 46
          })
          .strength(0.9)
      )
      .force("charge", forceManyBody().strength(-160))
      .force("center", forceCenter(width / 2, height / 2))
      .force(
        "collide",
        forceCollide<GraphNode>().radius((d) => d.radius + 6)
      )
      .alpha(1)
      .on("tick", () => {
        for (const n of nodes) {
          const circle = nodeElsRef.current.get(n.id)
          if (circle) {
            circle.setAttribute("cx", String(n.x ?? 0))
            circle.setAttribute("cy", String(n.y ?? 0))
          }
          const label = labelElsRef.current.get(n.id)
          if (label) {
            label.setAttribute("x", String(n.x ?? 0))
            label.setAttribute("y", String((n.y ?? 0) + n.radius + 12))
          }
          const image = imageElsRef.current.get(n.id)
          if (image) {
            image.setAttribute("x", String((n.x ?? 0) - n.radius))
            image.setAttribute("y", String((n.y ?? 0) - n.radius))
          }
        }
        links.forEach((l, i) => {
          const line = linkElsRef.current.get(i)
          if (!line) return
          const s = l.source as unknown as GraphNode
          const t = l.target as unknown as GraphNode
          line.setAttribute("x1", String(s.x ?? 0))
          line.setAttribute("y1", String(s.y ?? 0))
          line.setAttribute("x2", String(t.x ?? 0))
          line.setAttribute("y2", String(t.y ?? 0))
        })
      })

    simRef.current = sim

    return () => {
      sim.stop()
    }
  }, [nodeList, linkList, dims])

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const rect = svg.getBoundingClientRect()
    return {
      x: (clientX - rect.left - transform.x) / transform.k,
      y: (clientY - rect.top - transform.y) / transform.k,
    }
  }

  const handleNodePointerDown = (nodeId: string) => (e: React.PointerEvent) => {
    e.stopPropagation()
    const sim = simRef.current
    if (!sim) return
    // Drag must mutate the simulation's own node objects — the ones handed
    // to forceSimulation() — not the memoized render-time copies, since
    // d3-force only reads fx/fy off the instances it's actually ticking.
    const node = sim.nodes().find((n) => n.id === nodeId)
    if (!node) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const move = (ev: PointerEvent) => {
      const p = toSvgPoint(ev.clientX, ev.clientY)
      node.fx = p.x
      node.fy = p.y
      sim.alphaTarget(0.3).restart()
    }
    const up = () => {
      node.fx = null
      node.fy = null
      sim.alphaTarget(0)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
  }

  const handleBackgroundPointerDown = (e: React.PointerEvent) => {
    panState.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
    }
    const move = (ev: PointerEvent) => {
      if (!panState.current.dragging) return
      setTransform((t) => ({
        ...t,
        x: panState.current.origX + (ev.clientX - panState.current.startX),
        y: panState.current.origY + (ev.clientY - panState.current.startY),
      }))
    }
    const up = () => {
      panState.current.dragging = false
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const factor = e.deltaY > 0 ? 0.9 : 1.1
    setTransform((t) => ({ ...t, k: Math.min(3, Math.max(0.35, t.k * factor)) }))
  }

  return (
    <div ref={containerRef} className="relative w-full select-none">
      <img
        src="/textures/critters/bee.gif"
        alt=""
        width={28}
        height={28}
        className="absolute top-4 right-6 z-10 pointer-events-none animate-bee-drift"
        aria-hidden="true"
      />
      <svg
        ref={svgRef}
        width="100%"
        height={dims.height}
        viewBox={`0 0 ${dims.width} ${dims.height}`}
        className="rounded-xl border border-border bg-background touch-none"
        onPointerDown={handleBackgroundPointerDown}
        onWheel={handleWheel}
      >
        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
          {linkList.map((l, i) => (
            <line
              key={i}
              ref={(el) => {
                if (el) linkElsRef.current.set(i, el)
              }}
              stroke="currentColor"
              className="text-border"
              strokeWidth={1}
            />
          ))}
          {nodeList.map((n) => (
            <g key={n.id}>
              <circle
                ref={(el) => {
                  if (el) nodeElsRef.current.set(n.id, el)
                }}
                r={n.radius}
                className={
                  n.kind === "pattern"
                    ? `${colorScaleClass(n.pct)} cursor-pointer ${n.due > 0 ? "" : "stroke-border"}`
                    : n.kind === "hub"
                    ? "fill-muted stroke-border cursor-default"
                    : "fill-primary stroke-border cursor-default"
                }
                strokeWidth={n.due > 0 ? 2 : 1}
                style={n.due > 0 ? { stroke: "#f59e0b" } : undefined}
                onPointerDown={n.kind === "pattern" ? handleNodePointerDown(n.id) : undefined}
                onPointerEnter={() => setHovered(n)}
                onPointerLeave={() => setHovered((h) => (h?.id === n.id ? null : h))}
                onClick={() => {
                  if (n.kind === "pattern" && n.patternId) onSelectPattern(n.patternId)
                }}
              />
              {n.kind === "pattern" && n.pct === 100 && (
                // Fully mastered pattern — cap it with the real CC0 grass-block
                // texture instead of a flat fill, clipped to the node's circle.
                <image
                  ref={(el) => {
                    if (el) imageElsRef.current.set(n.id, el)
                  }}
                  href="/textures/grasstop.png"
                  width={n.radius * 2}
                  height={n.radius * 2}
                  style={{ clipPath: "circle(50%)", imageRendering: "pixelated" }}
                  className="pointer-events-none"
                />
              )}
              {n.kind !== "pattern" && (
                <text
                  ref={(el) => {
                    if (el) labelElsRef.current.set(n.id, el)
                  }}
                  textAnchor="middle"
                  className={n.kind === "root" ? "fill-foreground text-[11px] font-semibold" : "fill-muted-foreground text-[9px]"}
                >
                  {n.label}
                </text>
              )}
            </g>
          ))}
        </g>
      </svg>

      {hovered && hovered.kind === "pattern" && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
          <div className="font-medium">{hovered.label}</div>
          <div className="text-xs text-muted-foreground">
            {hovered.pct}% solved
            {hovered.due > 0 && <span className="ml-2 text-amber-500">· {hovered.due} due</span>}
          </div>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1f2937] border border-border" /> 0%
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#6ee7b7]" /> 1-24%
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" /> 25-49%
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" /> 50-74%
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-[#047857]" /> 75-99%
        </span>
        <span className="flex items-center gap-1">
          <img src="/textures/grasstop.png" width={10} height={10} style={{ imageRendering: "pixelated" }} className="rounded-full" /> 100% mastered
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-amber-500" /> has due reviews
        </span>
        <span className="ml-auto">drag nodes · scroll to zoom · drag background to pan</span>
      </div>
    </div>
  )
}
