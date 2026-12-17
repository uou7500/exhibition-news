"use client";

import { useState } from "react";
import { deleteMyData } from "@/lib/my-data";

export default function DeleteMyData() {
  const [state, setState] = useState<"idle" | "confirm" | "busy" | "done" | "error" | "lost">("idle");
  const run = async () => {
    setState("busy");
    try {
      await deleteMyData();
      setState("done");
    } catch (e) {
      setState(String(e).includes("session lost") ? "lost" : "error");
    }
  };
  if (state === "done") return <p role="status"><b>모두 지웠어요.</b></p>;
  if (state === "idle") return <button type="button" className="btn ghost" onClick={() => setState("confirm")}>내 기록 모두 지우기</button>;
  if (state === "lost") return <p className="rv-error" role="alert">이 기기의 익명 번호가 만료되어 예전 글을 자동으로 지울 수 없어요. 아래 문의처로 알려 주시면 지워 드릴게요.</p>;
  return (
    <div className="legal-confirm">
      <p>이 기기로 쓴 방명록과 보낸 전시 등록 요청(지도에 올라간 것 포함), ♥ 저장한 전시가 모두 지워져요. <b>되돌릴 수 없어요.</b></p>
      <button type="button" className="btn" disabled={state === "busy"} onClick={run}>{state === "busy" ? "지우는 중…" : "네, 지울게요"}</button>
      <button type="button" className="btn ghost" disabled={state === "busy"} onClick={() => setState("idle")}>취소</button>
      {state === "error" && <p className="rv-error" role="alert">지우지 못했어요. 잠시 후 다시 누르거나 아래 문의처로 알려 주세요.</p>}
    </div>
  );
}
