import React, { useState, useEffect, useRef } from 'react';

/**
 * InfoTip — a small ℹ circle that reveals a non-blocking tooltip on click.
 * Closes on any click outside the tooltip bubble.
 * Auto-adjusts horizontal position so it never overflows the viewport edge.
 *
 * Props:
 *   text  — the help text to show (string or JSX)
 *   wide  — if true, tooltip is wider (w-72 vs w-60)
 */
export default function InfoTip({ text, wide = false }) {
  const [open, setOpen] = useState(false);
  const ref    = useRef(null);   // wrapping span
  const tipRef = useRef(null);   // tooltip bubble

  // Close on any outside click (capture phase to bypass stopPropagation)
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [open]);

  // Clamp tooltip so it never overflows the right or left edge of the viewport
  useEffect(() => {
    if (!open || !tipRef.current) return;
    const el   = tipRef.current;
    const rect = el.getBoundingClientRect();
    const vw   = window.innerWidth;
    const MARGIN = 8; // px buffer from screen edge

    // Reset any previous nudge so we measure from natural position
    el.style.transform = '';
    const fresh = el.getBoundingClientRect();

    let shift = 0;
    if (fresh.right > vw - MARGIN) {
      shift = -(fresh.right - (vw - MARGIN));
    } else if (fresh.left < MARGIN) {
      shift = MARGIN - fresh.left;
    }

    if (shift !== 0) el.style.transform = `translateX(${shift}px)`;
  }, [open]);

  return (
    <span ref={ref} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((p) => !p); }}
        className="ml-1.5 w-4 h-4 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-400 hover:text-blue-300 text-[11px] font-bold leading-none inline-flex items-center justify-center transition-colors flex-shrink-0"
        aria-label="Info"
      >ℹ</button>
      {open && (
        <span
          ref={tipRef}
          className={`absolute top-5 left-0 z-50 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-xs text-slate-300 leading-relaxed shadow-2xl ${wide ? 'w-72' : 'w-60'}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
