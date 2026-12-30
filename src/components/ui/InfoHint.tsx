"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

const TOOLTIP_WIDTH = 220;
const VIEWPORT_GAP = 8;
const TOOLTIP_GAP = 8;

export function InfoHint({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const pinnedRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  function placeTooltip() {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const tooltipHeight = tooltipRef.current?.offsetHeight ?? 88;
    const left = Math.min(
      Math.max(VIEWPORT_GAP, rect.left + rect.width / 2 - TOOLTIP_WIDTH / 2),
      window.innerWidth - TOOLTIP_WIDTH - VIEWPORT_GAP,
    );
    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_GAP;
    const spaceAbove = rect.top - VIEWPORT_GAP;
    const placeAbove =
      spaceBelow < tooltipHeight + TOOLTIP_GAP && spaceAbove > spaceBelow;
    const top = placeAbove
      ? Math.max(VIEWPORT_GAP, rect.top - TOOLTIP_GAP - tooltipHeight)
      : rect.bottom + TOOLTIP_GAP;
    setCoords({ top, left });
  }

  function show() {
    placeTooltip();
    setOpen(true);
  }

  function hide() {
    pinnedRef.current = false;
    setOpen(false);
  }

  useLayoutEffect(() => {
    if (!open) return;
    placeTooltip();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleReposition() {
      placeTooltip();
    }
    function handlePointerDown(event: PointerEvent) {
      if (triggerRef.current?.contains(event.target as Node)) return;
      hide();
    }
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") show();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !pinnedRef.current) hide();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        onFocus={show}
        onBlur={() => {
          if (!pinnedRef.current) hide();
        }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") return;
          event.preventDefault();
          event.stopPropagation();
          if (pinnedRef.current && open) {
            hide();
            return;
          }
          pinnedRef.current = true;
          show();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        className="focus-ring flex size-5 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <Info className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <span
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              style={{
                top: coords.top,
                left: coords.left,
                width: TOOLTIP_WIDTH,
              }}
              className="pointer-events-none fixed z-50 rounded-lg border border-line bg-surface px-2.5 py-2 text-left text-[11px] leading-relaxed text-ink-soft shadow-xl"
            >
              {children}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
