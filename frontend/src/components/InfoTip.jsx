import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function InfoTip({ text, wide = false }) {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);

  function calcPos() {
    if (!btnRef.current) return;
    const r     = btnRef.current.getBoundingClientRect();
    const TIP_W = wide ? 288 : 240;
    const MARGIN = 8;
    const left  = Math.min(r.left, window.innerWidth - TIP_W - MARGIN);
    setPos({ top: r.bottom + 4, left: Math.max(MARGIN, left) });
  }

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (btnRef.current && !btnRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [open]);

  // Position on open, then reposition on scroll/resize so it tracks the button
  useEffect(() => {
    if (!open) return;
    calcPos();
    window.addEventListener('scroll', calcPos, true);
    window.addEventListener('resize', calcPos);
    return () => {
      window.removeEventListener('scroll', calcPos, true);
      window.removeEventListener('resize', calcPos);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, wide]);

  return (
    <span className="inline-flex items-center align-middle">
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen((p) => !p); }}
        className="ml-1.5 w-4 h-4 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-400 hover:text-blue-300 text-[11px] font-bold leading-none inline-flex items-center justify-center transition-colors flex-shrink-0"
        aria-label="Info"
      >ℹ</button>
      {open && createPortal(
        <span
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
