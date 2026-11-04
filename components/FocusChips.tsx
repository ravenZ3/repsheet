'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { Silkscreen } from 'next/font/google';
import type { FocusChip } from '@/lib/focusChips';

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-pixel" });

// Matches the "Minecraft panel" look used for the platform toggles and
// stat tiles elsewhere on the dashboard (DashboardCharts.tsx MC_PANEL).
const MC_PANEL = "rounded-none bg-[#8b8b8b] shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000]";

// Drags past this many pixels count as a scroll gesture, not a click — lets
// mouse users drag the row without accidentally following a chip's link.
const DRAG_CLICK_THRESHOLD = 5;

/**
 * Renders saved focus tags as one-tap launch chips. Used on both the dashboard
 * and the review page. Renders nothing when there are no chips.
 */
export default function FocusChips({ chips }: { chips: FocusChip[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ pointerId: number; startX: number; startScrollLeft: number; moved: boolean; captured: boolean } | null>(null);

  if (!chips || chips.length === 0) return null;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    // Mouse wheels only report vertical delta; redirect it to horizontal
    // scroll so the row responds to a plain scroll wheel, not just a
    // horizontal trackpad gesture.
    el.scrollLeft += e.deltaY;
    e.preventDefault();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    // Don't capture the pointer yet — capturing immediately on every
    // pointerdown (even a plain click) steals event targeting from the
    // chip <Link>s underneath and breaks navigation. Only capture once
    // movement past the threshold confirms this is actually a drag.
    dragState.current = { pointerId: e.pointerId, startX: e.clientX, startScrollLeft: el.scrollLeft, moved: false, captured: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    const drag = dragState.current;
    if (!el || !drag) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > DRAG_CLICK_THRESHOLD) {
      drag.moved = true;
      if (!drag.captured) {
        el.setPointerCapture(drag.pointerId);
        drag.captured = true;
      }
    }
    if (drag.captured) {
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current?.captured) {
      scrollerRef.current?.releasePointerCapture(e.pointerId);
    }
    dragState.current = null;
  };

  const handleChipClickCapture = (e: React.MouseEvent) => {
    if (dragState.current?.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div className={`${pixelFont.variable} flex items-center gap-2 min-w-0`}>
      <span className="inline-flex items-center gap-1.5 text-[10px] [font-family:var(--font-pixel)] uppercase tracking-wide text-gray-400 dark:text-[#888] flex-shrink-0">
        <span className="relative inline-flex items-center justify-center w-2.5 h-2.5 border-2 border-current flex-shrink-0">
          <span className="w-1 h-1 bg-current" />
        </span>
        Focus
      </span>
      <div
        ref={scrollerRef}
        className="no-scrollbar flex items-center gap-2 overflow-x-auto cursor-grab active:cursor-grabbing"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClickCapture={handleChipClickCapture}
      >
        {chips.map((chip) => (
          <Link
            key={`${chip.kind}:${chip.label}`}
            href={chip.href}
            draggable={false}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] [font-family:var(--font-pixel)] tracking-wide text-white transition-colors whitespace-nowrap flex-shrink-0 select-none ${MC_PANEL} hover:bg-[#9d9d9d]`}
          >
            <span
              className={`w-1.5 h-1.5 flex-shrink-0 ${chip.kind === 'pattern' ? 'bg-[#1F8ACB]' : 'bg-[#FFA116]'}`}
            />
            {chip.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
