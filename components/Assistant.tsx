"use client";

import { useEffect, useRef, useState } from "react";
import type { Exhibition } from "@/lib/types";
import { formatDate, statusOf } from "@/lib/status";
import { SUGGESTIONS, askAssistant, assistantLive, type AssistantReply } from "@/lib/assistant";
import Poster from "./Poster";
import type { PopularityData } from "@/lib/picks";

type Msg = { id: number; from: "me" | "ai"; text: string } & Partial<Omit<AssistantReply, "text">>;

const HELLO: Msg = {
  id: 0,
  from: "ai",
  text: "안녕하세요, 전시 도우미예요. 동네, 날짜, 장르를 말씀해 주시면 앙데팡당 지도에 있는 전시 중에서 찾아 드릴게요.",
};

/**
 * 전시 도우미 대화창. open=false면 숨기기만 한다 (대화 내용은 앱을 닫기 전까지 남는다).
 * minimized: 휴대폰에서 전시 카드를 눌렀을 때 — 창이 아래로 내려가 윗부분(띠)만 남고, 띠를 누르면 다시 올라온다.
 */
export default function Assistant({
  open,
  minimized = false,
  selectedId = null,
  exhibitions,
  popularity,
  onClose,
  onRestore,
  onOpenExhibition,
  onShowRoute,
  routeIds = null,
  onShowOnMap,
  pickKey = null,
}: {
  open: boolean;
  minimized?: boolean;
  /** 지금 상세 창에 열린 전시 (카드에 표시) */
  selectedId?: string | null;
  exhibitions: Exhibition[];
  /** 인기(최근 블로그 언급 수) — 시작 화면 '대중을 위한' 탭과 같은 자료 */
  popularity?: PopularityData;
  onClose: () => void;
  onRestore: () => void;
  onOpenExhibition: (id: string) => void;
  /** 동선을 지도에 그려 달라는 요청 (순서대로 전시 id) */
  onShowRoute: (ids: string[]) => void;
  /** 지금 지도에 그려져 있는 동선 */
  routeIds?: string[] | null;
  /** 답에서 찾은 전시를 모두 지도에 보여 달라는 요청 */
  onShowOnMap: (ids: string[], label: string) => void;
  /** 지금 지도에 보이는 '찾은 전시' 묶음 (같은 답인지 비교용) */
  pickKey?: string | null;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const byId = new Map(exhibitions.map((x) => [x.id, x]));

  // 새 말이 오면 맨 아래로
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  // Esc로 닫기
  useEffect(() => {
    if (!open || minimized) return; // 내려가 있을 땐 Esc가 전시 상세를 닫게 둔다
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, minimized, onClose]);

  // 입력칸 높이를 글 길이에 맞춘다 (최대 4줄 정도)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [text]);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    setMsgs((m) => [...m, { id: seq.current++, from: "me", text: question }]);
    setBusy(true);
    let reply: AssistantReply;
    try {
      reply = await askAssistant(question, exhibitions, popularity);
    } catch {
      reply = { text: "지금은 답을 가져오지 못했어요. 잠시 후 다시 물어봐 주세요.", ids: [], total: 0 };
    }
    setMsgs((m) => [...m, { ...reply, id: seq.current++, from: "ai" }]);
    setBusy(false);
  };

  const reset = () => {
    setMsgs([HELLO]);
    setText("");
  };

  const onlyHello = msgs.length === 1;

  /** 전시 카드. step이 있으면 동선 순서 번호를 붙인다 */
  const card = (id: string, note?: string, step?: number) => {
    const x = byId.get(id);
    if (!x) return null;
    const st = statusOf(x);
    const sel = id === selectedId;
    return (
      <button type="button" className={"ai-card" + (sel ? " sel" : "")} aria-current={sel ? "true" : undefined} onClick={() => onOpenExhibition(id)}>
        <span className="ai-thumb-wrap">
          <Poster exhibition={x} className="ai-thumb" />
          {step !== undefined && <span className="ai-step" aria-label={`${step}번째`}>{step}</span>}
        </span>
        <span className="ai-card-t">
          <b>{x.title}</b>
          <small>{x.venue} · {x.city}</small>
          <small>
            {st.kind === "ending" ? <span className="tag end">{st.label}</span> : st.kind === "upcoming" ? <span className="tag up">{st.label}</span> : null}
            {formatDate(x.startDate)} – {formatDate(x.endDate)}
            {x.price === 0 && <span className="ai-free"> · 무료</span>}
          </small>
          {note && <small className="ai-note">{note}</small>}
        </span>
        {sel ? <span className="ai-now">보는 중</span> : <span className="ai-go" aria-hidden="true">›</span>}
      </button>
    );
  };

  return (
    <>
      <div className={"ai-backdrop" + (open && !minimized ? " show" : "")} onClick={onClose} aria-hidden="true" />
      <section
        className={"ai-sheet" + (open ? " show" : "") + (minimized ? " min" : "")}
        role="dialog"
        aria-modal={!minimized}
        aria-label="전시 도우미"
        aria-hidden={!open}
      >
        <header className="ai-head">
          {minimized && <span className="ai-grab" aria-hidden="true" />}
          <button type="button" className="ai-title" onClick={minimized ? onRestore : undefined} tabIndex={minimized ? 0 : -1} aria-label={minimized ? "대화창 다시 올리기" : undefined}>
            <span className="ai-avatar" aria-hidden="true">✦</span>
            <span className="ai-title-t">
              <span className="ai-name">전시 도우미</span>
              <span className="ai-sub">{minimized ? "눌러서 대화 이어 가기 ▴" : assistantLive ? "앙데팡당 전시 목록에서 찾아 드려요" : "미리보기 · 아직 AI가 연결되지 않았어요"}</span>
            </span>
          </button>
          {!onlyHello && !minimized && (
            <button type="button" className="ai-reset" onClick={reset}>
              새 대화
            </button>
          )}
          <button type="button" className="sf-close" aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="ai-scroll" ref={scrollRef} inert={minimized}>
          {msgs.map((m) => (
            <div key={m.id} className={"ai-msg " + m.from}>
              <p className="ai-bubble">{m.text}</p>
              {m.ids && m.ids.length > 0 && (
                <ul className={"ai-cards" + (m.route ? " route" : "")}>
                  {m.ids.map((id, i) => (
                    <li key={id}>{card(id, m.notes?.[id], m.route ? i + 1 : undefined)}</li>
                  ))}
                </ul>
              )}
              {m.route && m.ids && m.ids.length > 1 && (
                <button
                  type="button"
                  className={"ai-route-btn" + (routeIds?.join() === m.ids.join() ? " on" : "")}
                  onClick={() => onShowRoute(m.ids!)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="5" cy="18" r="2.5" />
                    <circle cx="19" cy="6" r="2.5" />
                    <path d="M7.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7.5" />
                  </svg>
                  {routeIds?.join() === m.ids.join() ? "지도에 동선이 그려져 있어요" : "지도에서 동선 보기"}
                </button>
              )}
              {!m.route && m.allIds && m.allIds.length > 0 && (
                <button
                  type="button"
                  className={"ai-route-btn ai-map-btn" + (pickKey === m.allIds.join() ? " on" : "")}
                  onClick={() => onShowOnMap(m.allIds!, m.label ?? "찾은 전시")}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
                    <circle cx="12" cy="10" r="2.3" />
                  </svg>
                  {pickKey === m.allIds.join() ? `지도에 ${m.allIds.length}곳이 보여요` : `지도에서 ${m.allIds.length}곳 모두 보기`}
                </button>
              )}
              {m.extra && byId.has(m.extra.id) && (
                <div className="ai-extra">
                  <p className="ai-extra-h">✦ {m.extra.note}</p>
                  {card(m.extra.id)}
                </div>
              )}
            </div>
          ))}
          {busy && (
            <div className="ai-msg ai" aria-live="polite">
              <p className="ai-bubble ai-typing" aria-label="찾는 중">
                <i />
                <i />
                <i />
              </p>
            </div>
          )}
          {onlyHello && !busy && (
            <div className="ai-suggest" aria-label="이렇게 물어보세요">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          inert={minimized}
          className="ai-compose"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <div className="ai-input">
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={300}
              placeholder="예: 이번 주말 성수 무료 전시"
              aria-label="도우미에게 물어보기"
              enterKeyHint="send"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // 컴퓨터: Enter = 보내기, Shift+Enter = 줄바꿈. 한글 조합 중에는 보내지 않는다.
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(text);
                }
              }}
            />
            <button type="submit" className="ai-send" aria-label="보내기" disabled={!text.trim() || busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
          <p className="ai-fine">순위는 매기지 않아요 · 내 위치는 보내지 않아요 · 가기 전에 전시 안내를 확인하세요</p>
        </form>
      </section>
    </>
  );
}

/** 지도 위 '물어보기' 버튼 */
export function AssistantButton({ onClick, style }: { onClick: () => void; style?: React.CSSProperties }) {
  return (
    <button type="button" className="ai-fab" style={style} onClick={onClick} aria-label="전시 도우미에게 물어보기">
      <span aria-hidden="true">✦</span> 물어보기
    </button>
  );
}
