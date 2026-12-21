"use client";

import { useEffect, useRef, useState } from "react";

/** 누르면 아래로 항목이 펼쳐지는 칩. 바깥을 누르거나 Esc로 닫는다 */
/**
 * fixed: 가로로 넘기는 칩 줄 안에 둘 때 쓴다. 칩 줄이 넘치는 부분을 잘라 내서
 * 목록이 안 보이므로, 펼친 목록을 화면 기준 위치(버튼 바로 아래)에 띄운다.
 */
export default function DropMenu({ label, active, children, fixed = false, className = "" }: { label: string; active: boolean; children: (close: () => void) => React.ReactNode; fixed?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const toggle = () => {
    if (!open && fixed && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 190)), maxHeight: Math.max(160, window.innerHeight - r.bottom - 18) });
    }
    setOpen((v) => !v);
  };
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // 지도가 누름을 먼저 가져가도 닫히게 capture로 듣는다
    document.addEventListener("pointerdown", out, true);
    document.addEventListener("keydown", esc);
    // 떠 있는 목록은 칩 줄을 넘기거나 화면이 바뀌면 자리가 어긋나니 닫는다
    const shut = (e: Event) => {
      if (fixed && !(e.target instanceof Node && ref.current?.contains(e.target))) setOpen(false);
    };
    if (fixed) {
      document.addEventListener("scroll", shut, true);
      window.addEventListener("resize", shut);
    }
    return () => {
      document.removeEventListener("scroll", shut, true);
      window.removeEventListener("resize", shut);
      document.removeEventListener("pointerdown", out, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open, fixed]);
  return (
    <div className={"drop" + (className ? " " + className : "")} ref={ref}>
      <button type="button" className={"chip drop-btn" + (active ? " on" : "")} aria-expanded={open} onClick={toggle}>
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={open ? "M2 6.5 5 3.5 8 6.5" : "M2 3.5 5 6.5 8 3.5"} />
        </svg>
      </button>
      {open && <div className={"drop-menu" + (fixed ? " fixed" : "")} style={fixed && pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : undefined} role="group" aria-label={label}>{children(() => setOpen(false))}</div>}
    </div>
  );
}
