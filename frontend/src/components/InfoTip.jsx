import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * InfoTip — a small ℹ circle that reveals a non-blocking tooltip on click.
 * Closes on any click outside the tooltip bubble.
 * Renders via a portal + position:fixed so it never overflows any parent container.
 *
 * Props:
 *   text  — the help text to show (string or JSX)
 *   wide  — if true, tooltip is wider (w-72 vs w-60)
 */
export default function InfoTip({ text, wide = false }) {
  const [open, setOpen]  = useState(false);
  const [pos,  setPos]   = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const tipRef = useRef(null);

  // Close on any outside click (capture phase to bypass stopPropagation)
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (
        tipRef.current && !tipRef.current.contains(e.target) &&
        btnRef.current && !btnRef.current.contains(e.target)
      ) setOpen(false);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [open]);

  // Close when user scrolls (tooltip is fixed-position, page moves under it)
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [open]);

  // Compute fixed position from button's screen coords
  useEffect(() => {
    if (!open || !btnRef.current) return;
    const r      = btnRef.current.getBoundingClientRect();
    const TIP_W  = wide ? 288 : 240; // w-72 : w-60
    const MARGIN = 8;
    const left   = Math.min(r.left, window.innerWidth - TIP_W - MARGIN);
    setPos({ top: r.bottom + 4, left: Math.max(MARGIN, left) });
  }, [open, wide]);

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((p) => !p); }}
        className="ml-1.5 w-4 h-4 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-400 hover:text-blue-300 text-[11px] font-bold leading-none inline-flex items-center justify-center transition-colors flex-shrink-0"
        aria-label="Info"
      >ℹ</button>
      {open && createPortal(
        <span
          ref={tipRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: wide ? 288 : 240, zIndex: 9999 }}
          className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-xs text-slate-300 leading-relaxed shadow-2xl"
        >
          {text}
        </span>,
        document.body
      )}
    </span>
  );
}
