"use client";

import { useEffect, useRef, useState } from "react";

/** 누르면 아래로 항목이 펼쳐지는 칩. 바깥을 누르거나 Esc로 닫는다 */
export default function DropMenu({ label, active, children }: { label: string; active: boolean; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // 지도가 누름을 먼저 가져가도 닫히게 capture로 듣는다
    document.addEventListener("pointerdown", out, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="drop" ref={ref}>
      <button type="button" className={"chip drop-btn" + (active ? " on" : "")} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={open ? "M2 6.5 5 3.5 8 6.5" : "M2 3.5 5 6.5 8 3.5"} />
        </svg>
      </button>
      {open && <div className="drop-menu" role="group" aria-label={label}>{children(() => setOpen(false))}</div>}
    </div>
  );
}
